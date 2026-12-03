import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  EmotionPreset,
  HumanSoundEffect,
  StudioSettings,
  TTSParams,
  VoiceActor,
} from '../../types/studio';
import { DEFAULT_TTS_PARAMS } from '../../data/studioDefaults';
import {
  encodeWavBlob,
  speakWithBrowserVoice,
  STUDIO_SAMPLE_RATE,
  synthesizeOfflineSpeechSegment,
  synthesizeSoundEffectSamples,
} from '../../utils/audioEngine';
import { callLocalBackendTTS, triggerLocalOpenFolder } from '../../utils/localBackend';
import { ActorPortrait } from '../BrandVisuals';

interface TTSTabProps {
  actors: VoiceActor[];
  soundEffects: HumanSoundEffect[];
  onUpdateSoundEffects: (next: HumanSoundEffect[]) => void;
  emotions: EmotionPreset[];
  params: TTSParams;
  onChangeParams: (next: TTSParams) => void;
  settings: StudioSettings;
  backendConnected: boolean;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}

const INITIAL_SCRIPT = `[speaker:Actor01]
سلام، حالت چطوره؟ به استودیو هوشمند دوبله خوش آمدی.
[speaker:Actor02]
[laugh] خوبم، ممنون! [pause:0.5] کیفیت صدای فارسی واقعاً طبیعی است.
[speaker:Actor01]
خیلی خوشحالم که می‌بینمت. بیایید سکانس بعدی را با هم تمرین کنیم.`;

export const TTSTab: React.FC<TTSTabProps> = ({
  actors,
  soundEffects,
  onUpdateSoundEffects,
  emotions,
  params,
  onChangeParams,
  settings,
  backendConnected,
  onLog,
}) => {
  const [script, setScript] = useState<string>(INITIAL_SCRIPT);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [speakerSearch, setSpeakerSearch] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('neutral');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSfxManager, setShowSfxManager] = useState(false);
  const [customPauseSec, setCustomPauseSec] = useState('1.5');
  const [newSfxTag, setNewSfxTag] = useState('');
  const [newSfxLabel, setNewSfxLabel] = useState('');
  const [outputFormat, setOutputFormat] = useState<'WAV' | 'MP3'>(settings.defaultOutputFormat);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outputAudioUrl, setOutputAudioUrl] = useState<string | null>(null);
  const [outputDurationSec, setOutputDurationSec] = useState<number>(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<boolean>(false);

  const updateScriptWithHistory = (next: string) => {
    setUndoStack((prev) => [...prev.slice(-30), script]);
    setRedoStack([]);
    setScript(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, script]);
    setUndoStack((u) => u.slice(0, -1));
    setScript(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, script]);
    setRedoStack((r) => r.slice(0, -1));
    setScript(next);
  };

  /**
   * Exact cursor insertion for both speaker tags and sound effect tags (§14 & §15).
   * Preserves paragraphs and replaces selected text cleanly when highlighted.
   */
  const insertAtCursor = (snippet: string, ensureNewLine = false) => {
    const el = textareaRef.current;
    if (!el) {
      updateScriptWithHistory(script + (ensureNewLine ? '\n' : ' ') + snippet);
      return;
    }
    const start = el.selectionStart ?? script.length;
    const end = el.selectionEnd ?? script.length;
    const before = script.slice(0, start);
    const after = script.slice(end);
    const prefix = ensureNewLine && before.length > 0 && !before.endsWith('\n') ? '\n' : '';
    const suffix = ensureNewLine ? '\n' : ' ';
    const inserted = `${prefix}${snippet}${suffix}`;
    const updated = `${before}${inserted}${after}`;
    updateScriptWithHistory(updated);
    requestAnimationFrame(() => {
      el.focus();
      const newPos = before.length + inserted.length;
      el.setSelectionRange(newPos, newPos);
    });
  };

  const filteredActors = useMemo(() => {
    const q = speakerSearch.trim().toLowerCase();
    if (!q) return actors;
    return actors.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.stageName.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.traits.some((t) => t.toLowerCase().includes(q))
    );
  }, [actors, speakerSearch]);

  // Parse multi-speaker blocks for syntax preview & synthesis
  const parsedSegments = useMemo(() => {
    const lines = script.split('\n');
    const blocks: { actorId: string; text: string }[] = [];
    let currentActorId = settings.defaultVoiceId || actors[0]?.id || 'Actor01';
    let buffer: string[] = [];

    const flush = () => {
      const joined = buffer.join(' ').trim();
      if (joined) blocks.push({ actorId: currentActorId, text: joined });
      buffer = [];
    };

    for (const line of lines) {
      const spkMatch = line.trim().match(/^\[speaker:([^\]]+)\]$/i);
      if (spkMatch) {
        flush();
        currentActorId = spkMatch[1].trim();
      } else if (line.trim()) {
        buffer.push(line.trim());
      }
    }
    flush();
    return blocks;
  }, [script, settings.defaultVoiceId, actors]);

  const handleFindReplaceAll = () => {
    if (!findQuery) return;
    updateScriptWithHistory(script.split(findQuery).join(replaceQuery));
  };

  const handleLoadTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    updateScriptWithHistory(text);
    e.target.value = '';
  };

  const handleSaveTextFile = () => {
    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'doble_script.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const handleApplyEmotionPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = emotions.find((e) => e.id === presetId);
    if (!preset) return;
    onChangeParams({
      ...params,
      exaggeration: preset.exaggeration,
      cfgWeight: preset.cfgWeight,
      temperature: preset.temperature,
      speed: preset.speed,
      pitch: preset.pitch,
      gain: preset.gain,
      pause: preset.pause,
    });
  };

  const handleGenerate = async () => {
    if (parsedSegments.length === 0) {
      setErrorMsg('متنی برای تولید گفتار وارد نشده است.');
      return;
    }
    setErrorMsg(null);
    setIsGenerating(true);
    setProgress(5);
    abortRef.current = false;

    try {
      const allSamples: Float32Array[] = [];
      let sampleRate = STUDIO_SAMPLE_RATE;

      for (let i = 0; i < parsedSegments.length; i++) {
        if (abortRef.current) {
          onLog('warning', 'TTS', 'تولید گفتار توسط کاربر متوقف شد.', 'Chatterbox Persian V2.5');
          setIsGenerating(false);
          return;
        }

        const seg = parsedSegments[i];
        const actor =
          actors.find((a) => a.id.toLowerCase() === seg.actorId.toLowerCase()) || actors[0];

        // If connected to local Windows FastAPI backend, prefer real GPU Chatterbox inference
        if (backendConnected && !settings.preferOfflineBrowser) {
          const remote = await callLocalBackendTTS(settings.localBackendUrl, {
            text: seg.text,
            actorId: actor.id,
            params: params as unknown as Record<string, number>,
            device: settings.device,
          });
          if (remote) {
            if (parsedSegments.length === 1) {
              setOutputAudioUrl(remote.audioUrl);
              setOutputDurationSec(remote.durationMs / 1000);
              setProgress(100);
              onLog('success', 'TTS', 'تولید گفتار واقعی فارسی با مدل محلی Chatterbox Persian V2.5 انجام شد.', 'Chatterbox Persian Expressive V2.5');
              continue;
            }
            try {
              const ctx = new AudioContext();
              const buf = await ctx.decodeAudioData(await remote.audioBlob.arrayBuffer());
              sampleRate = buf.sampleRate;
              allSamples.push(new Float32Array(buf.getChannelData(0)));
              allSamples.push(new Float32Array(Math.floor(params.pause * sampleRate)));
              URL.revokeObjectURL(remote.audioUrl);
              await ctx.close();
              setProgress(Math.round(((i + 1) / parsedSegments.length) * 100));
              continue;
            } catch {
              setOutputAudioUrl(remote.audioUrl);
              setOutputDurationSec(remote.durationMs / 1000);
              setProgress(Math.round(((i + 1) / parsedSegments.length) * 100));
              continue;
            }
          }
        }

        // Offline Web Audio Synthesis (24000 Hz WAV) respecting tags & pauses
        const synth = synthesizeOfflineSpeechSegment(seg.text, actor, params);
        allSamples.push(synth.samples);
        allSamples.push(new Float32Array(Math.floor(params.pause * STUDIO_SAMPLE_RATE)));
        setProgress(Math.round(((i + 1) / parsedSegments.length) * 100));
        await new Promise((r) => setTimeout(r, 90));
      }

      if (allSamples.length > 0) {
        const totalLen = allSamples.reduce((s, a) => s + a.length, 0);
        const merged = new Float32Array(totalLen);
        let offset = 0;
        for (const chunk of allSamples) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
        const blob = encodeWavBlob([merged], sampleRate);
        const url = URL.createObjectURL(blob);
        setOutputAudioUrl(url);
        setOutputDurationSec(Number((totalLen / sampleRate).toFixed(2)));
        onLog(
          'success',
          'TTS',
          `تولید گفتار چندگوینده (${parsedSegments.length} بخش · ${(totalLen / sampleRate).toFixed(1)} ثانیه · ${sampleRate}Hz WAV) با موفقیت انجام شد.`,
          backendConnected && !settings.preferOfflineBrowser ? 'Chatterbox Persian Expressive V2.5' : 'Browser Offline 24kHz Engine'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطای ناشناخته در تولید گفتار';
      setErrorMsg(msg);
      onLog('error', 'TTS', msg, 'Chatterbox Persian Expressive V2.5');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStop = () => {
    abortRef.current = true;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsGenerating(false);
  };

  const handlePreviewEffect = (tag: string) => {
    const samples = synthesizeSoundEffectSamples(tag, STUDIO_SAMPLE_RATE, 155);
    const blob = encodeWavBlob([samples], STUDIO_SAMPLE_RATE);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.play().catch(() => {});
    audio.onended = () => URL.revokeObjectURL(url);
  };

  const handleAddCustomEffect = () => {
    const cleanTag = newSfxTag.trim().replace(/^\[|\]$/g, '');
    if (!cleanTag || !newSfxLabel.trim()) return;
    const tag = `[${cleanTag}]`;
    const newItem: HumanSoundEffect = {
      id: `fx_custom_${Date.now()}`,
      tag,
      labelFa: newSfxLabel.trim(),
      emoji: '🔊',
      category: 'سفارشی',
      gender: 'همه',
      intensity: 'متوسط',
      durationSec: 0.6,
      folder: 'SoundEffects/Custom/',
      isDefault: false,
    };
    onUpdateSoundEffects([...soundEffects, newItem]);
    setNewSfxTag('');
    setNewSfxLabel('');
  };

  const lines = script.split('\n');

  // Render syntax-highlighted visual mirror below/beside editor
  const renderHighlightedLine = (line: string, idx: number) => {
    const parts = line.split(/(\[speaker:[^\]]+\]|\[[^\]]+\])/gi);
    return (
      <div key={idx} className="leading-6 min-h-[24px] flex gap-2">
        {showLineNumbers && (
          <span className="w-7 text-left text-[11px] text-slate-400 select-none tabular-nums shrink-0">
            {idx + 1}
          </span>
        )}
        <div className="flex-1 break-words">
          {parts.map((part, pIdx) => {
            if (/^\[speaker:[^\]]+\]$/i.test(part)) {
              return (
                <span
                  key={pIdx}
                  className="ltr-box inline-block px-1.5 py-0.2 rounded bg-teal-600/15 text-[#0f766e] dark:text-[#2dd4bf] font-bold text-xs"
                >
                  {part}
                </span>
              );
            }
            if (/^\[[^\]]+\]$/.test(part)) {
              return (
                <span
                  key={pIdx}
                  className="ltr-box inline-block px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold text-xs mx-0.5"
                >
                  {part}
                </span>
              );
            }
            return <span key={pIdx}>{part}</span>;
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 3-Column Studio Workbench (§14 & §15) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Right Column (RTL First): Human Sound Effects 3-Col Grid (§15) */}
        <aside className="xl:col-span-3 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">افکت‌های صوتی انسانی</h3>
            <button
              type="button"
              onClick={() => setShowSfxManager((v) => !v)}
              className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
            >
              {showSfxManager ? 'بستن مدیریت' : 'مدیریت افکت‌ها'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 max-h-[370px] overflow-y-auto pl-1">
            {soundEffects.map((fx) => (
              <button
                key={fx.id}
                type="button"
                onClick={() => insertAtCursor(fx.tag, false)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  handlePreviewEffect(fx.tag);
                }}
                title={`${fx.labelFa} (${fx.tag}) — کلیک: درج در مکان‌نما | راست‌کلیک: پیش‌شنیدن`}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-transparent hover:border-[#0d9488]/40 transition-colors cursor-pointer text-center min-h-[62px]"
              >
                <span className="text-base leading-none">{fx.emoji}</span>
                <span className="mt-1 text-[11px] font-medium leading-tight line-clamp-1">
                  {fx.labelFa}
                </span>
              </button>
            ))}
          </div>

          {/* Custom Pause Inserter */}
          <div className="pt-2 border-t border-slate-200 dark:border-[#2a3c56] flex items-center gap-1.5">
            <input
              type="number"
              step="0.5"
              min="0.1"
              max="10"
              value={customPauseSec}
              onChange={(e) => setCustomPauseSec(e.target.value)}
              className="w-16 h-8 px-2 rounded-lg text-xs ltr-box tabular-nums bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              aria-label="مدت مکث سفارشی"
            />
            <button
              type="button"
              onClick={() => insertAtCursor(`[pause:${customPauseSec || '1.0'}]`, false)}
              className="flex-1 h-8 px-2.5 rounded-lg text-xs font-medium bg-[#f1f5f9] dark:bg-[#223249] hover:bg-[#0f766e] hover:text-white transition-colors cursor-pointer"
            >
              درج مکث سفارشی
            </button>
          </div>

          {showSfxManager && (
            <div className="pt-2 border-t border-slate-200 dark:border-[#2a3c56] space-y-2">
              <div className="text-xs font-semibold">افزودن افکت سفارشی به SoundEffects/Custom</div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  placeholder="نام فارسی"
                  value={newSfxLabel}
                  onChange={(e) => setNewSfxLabel(e.target.value)}
                  className="h-8 px-2 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
                <input
                  type="text"
                  placeholder="تگ انگلیسی"
                  value={newSfxTag}
                  onChange={(e) => setNewSfxTag(e.target.value)}
                  className="h-8 px-2 rounded-lg text-xs ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </div>
              <button
                type="button"
                onClick={handleAddCustomEffect}
                className="w-full h-8 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن افکت</span>
              </button>
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 dark:divide-[#2a3c56] text-[11px]">
                {soundEffects.map((fx) => (
                  <div key={fx.id} className="py-1 flex items-center justify-between gap-1">
                    <span className="truncate">{fx.labelFa} <span className="ltr-box text-slate-400">{fx.tag}</span></span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePreviewEffect(fx.tag)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        title="پخش نمونه"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                      {!fx.isDefault && (
                        <button
                          type="button"
                          onClick={() => onUpdateSoundEffects(soundEffects.filter((x) => x.id !== fx.id))}
                          className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Center Column: Persian Multi-line Script Editor with Syntax Highlighting (§14) */}
        <section className="xl:col-span-6 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">ویرایشگر متن فارسی چندگوینده</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                title="بازگشت (Undo)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                title="جلو (Redo)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowLineNumbers((v) => !v)}
                className={`h-8 px-2.5 rounded-lg text-xs cursor-pointer ${
                  showLineNumbers
                    ? 'bg-[#0f766e] text-white'
                    : 'bg-[#f1f5f9] dark:bg-[#223249]'
                }`}
              >
                شماره خطوط
              </button>
              <button
                type="button"
                onClick={() => setShowFindReplace((v) => !v)}
                className="h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] cursor-pointer"
              >
                جستجو/جایگزینی
              </button>
              <label className="h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>ورود متن</span>
                <input type="file" accept=".txt,.srt,.ass" onChange={handleLoadTextFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleSaveTextFile}
                className="h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>ذخیره</span>
              </button>
            </div>
          </div>

          {showFindReplace && (
            <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="جستجو در متن..."
                className="flex-1 min-w-[120px] h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
              />
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="جایگزینی با..."
                className="flex-1 min-w-[120px] h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
              />
              <button
                type="button"
                onClick={handleFindReplaceAll}
                className="h-8 px-3 rounded-lg text-xs font-medium bg-[#0f766e] text-white cursor-pointer"
              >
                جایگزینی همه
              </button>
            </div>
          )}

          {/* Editable Textarea */}
          <textarea
            ref={textareaRef}
            value={script}
            onChange={(e) => updateScriptWithHistory(e.target.value)}
            rows={8}
            dir="rtl"
            placeholder="متن فارسی خود را بنویسید یا از پنل گویندگان و افکت‌ها درج کنید..."
            className="w-full rounded-xl p-3 text-sm leading-7 bg-[#f8fafc] dark:bg-[#0f1b2d] border border-slate-300 dark:border-[#2a3c56] focus:outline-none focus:border-[#0d9488] resize-y"
          />

          {/* Live Syntax Highlighted Structural Preview (Guarantees speaker/effect tags are parsed & never read aloud) */}
          <div className="rounded-xl p-3 bg-[#f1f5f9] dark:bg-[#223249]/70 border border-slate-200 dark:border-[#2a3c56] space-y-1 max-h-40 overflow-y-auto text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-200 dark:border-[#2a3c56]">
              <span>پیش‌نمایش رنگ‌بندی ساختاری (تگ‌های گوینده و افکت خوانده نمی‌شوند)</span>
              <span className="tabular-nums">
                {parsedSegments.length} بخش گفتار · {script.length} کاراکتر
              </span>
            </div>
            {lines.map((line, idx) => renderHighlightedLine(line, idx))}
          </div>

          {/* Slim Execution Controls Bar Below Text (§14) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#2a3c56]">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedPresetId}
                onChange={(e) => handleApplyEmotionPreset(e.target.value)}
                className="h-9 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                aria-label="انتخاب حالت احساسی"
              >
                {emotions.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.emoji} {em.labelFa}
                  </option>
                ))}
              </select>

              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as 'WAV' | 'MP3')}
                className="h-9 px-2.5 rounded-lg text-xs ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                aria-label="فرمت خروجی"
              >
                <option value="WAV">WAV 24000 Hz</option>
                <option value="MP3">MP3 (اختیاری)</option>
              </select>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>تنظیمات پیشرفته</span>
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => onChangeParams({ ...DEFAULT_TTS_PARAMS })}
                className="h-9 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer"
                title="بازنشانی مقادیر اولیه"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازنشانی</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {isGenerating && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="h-9 px-3 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>توقف</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isGenerating ? 'در حال تولید...' : 'تولید گفتار'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Advanced Parameters (§14 Exact Table Defaults) */}
          {showAdvanced && (
            <div className="p-3.5 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              {(
                [
                  { key: 'exaggeration', label: 'Exaggeration', min: 0, max: 1.5, step: 0.05 },
                  { key: 'cfgWeight', label: 'CFG Weight', min: 0, max: 1, step: 0.05 },
                  { key: 'temperature', label: 'Temperature', min: 0.1, max: 1.2, step: 0.05 },
                  { key: 'repetitionPenalty', label: 'Repetition Penalty', min: 1, max: 2.5, step: 0.05 },
                  { key: 'minP', label: 'Min P', min: 0.01, max: 0.25, step: 0.01 },
                  { key: 'speed', label: 'Speed', min: 0.6, max: 1.6, step: 0.02 },
                  { key: 'pitch', label: 'Pitch (Semi)', min: -6, max: 6, step: 0.5 },
                  { key: 'gain', label: 'Gain (dB)', min: -12, max: 12, step: 0.5 },
                  { key: 'pause', label: 'Pause (sec)', min: 0, max: 1.5, step: 0.02 },
                  { key: 'seed', label: 'Seed (-1 تصادفی)', min: -1, max: 99999, step: 1 },
                ] as const
              ).map((field) => (
                <label key={field.key} className="space-y-1 block">
                  <div className="flex items-center justify-between">
                    <span className="ltr-box text-[11px] font-medium">{field.label}</span>
                    <span className="ltr-box tabular-nums font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                      {params[field.key]}
                    </span>
                  </div>
                  {field.key === 'seed' ? (
                    <input
                      type="number"
                      value={params.seed}
                      onChange={(e) =>
                        onChangeParams({ ...params, seed: parseInt(e.target.value, 10) || -1 })
                      }
                      className="w-full h-7 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] ltr-box tabular-nums"
                    />
                  ) : (
                    <input
                      type="range"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={params[field.key]}
                      onChange={(e) =>
                        onChangeParams({ ...params, [field.key]: parseFloat(e.target.value) })
                      }
                      className="w-full"
                    />
                  )}
                </label>
              ))}
            </div>
          )}

          {/* Single Progress Bar & Output Audio Player (§14) */}
          {(isGenerating || progress > 0) && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>پیشرفت تولید گفتار</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-[#223249] overflow-hidden">
                <div
                  className="h-full bg-[#0d9488] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {outputAudioUrl && (
            <div className="p-3.5 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">
                  خروجی صوتی آماده · مدت: <span className="tabular-nums">{outputDurationSec} ثانیه</span> · 24000 Hz
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakWithBrowserVoice(script, params.speed, params.pitch)}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
                    title="خوانش مستقیم با صدای فارسی ویندوز"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>خوانش سیستم</span>
                  </button>
                  <a
                    href={outputAudioUrl}
                    download={`doble_tts_24khz.${outputFormat.toLowerCase()}`}
                    className="h-8 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>دانلود {outputFormat}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => triggerLocalOpenFolder(settings.localBackendUrl, 'Output/TTS')}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>پوشه خروجی</span>
                  </button>
                </div>
              </div>
              <audio src={outputAudioUrl} controls className="w-full h-9" />
            </div>
          )}
        </section>

        {/* Left Column (RTL Last): Scrollable 3-Col Speakers Panel (§14) */}
        <aside className="xl:col-span-3 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">پنل گویندگان ({actors.length})</h3>
            <span className="text-[11px] text-slate-500">کلیک = درج در مکان‌نما</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={speakerSearch}
              onChange={(e) => setSpeakerSearch(e.target.value)}
              placeholder="جستجوی نام یا ویژگی دوبلر..."
              className="w-full h-8 pr-8 pl-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
            />
          </div>

          <div
            className="grid gap-2 max-h-[450px] overflow-y-auto pl-1"
            style={{
              gridTemplateColumns: `repeat(${Math.max(2, Math.min(4, settings.ui.speakerCols))}, minmax(0, 1fr))`,
            }}
          >
            {filteredActors.map((actor) => (
              <button
                key={actor.id}
                type="button"
                onClick={() => insertAtCursor(`[speaker:${actor.id}]`, true)}
                className="flex flex-col items-center p-2 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-transparent hover:border-[#0d9488]/50 transition-colors cursor-pointer text-center"
                title={`درج [speaker:${actor.id}] — ${actor.traits.join('، ')}`}
              >
                <ActorPortrait
                  actor={actor}
                  slot={{
                    ...settings.imageSlots.ttsSpeaker,
                    width: Math.min(72, settings.imageSlots.ttsSpeaker.width),
                    height: Math.min(72, settings.imageSlots.ttsSpeaker.height),
                  }}
                />
                <span className="mt-1.5 text-xs font-semibold line-clamp-1 w-full">
                  {actor.name}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {actor.gender} · {actor.pitchLevel}
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
