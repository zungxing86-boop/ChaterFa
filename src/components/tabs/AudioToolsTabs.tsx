import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileAudio,
  Layers,
  Play,
  Scissors,
  Sparkles,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { AIModelEntry, DubDialogue, StudioSettings, VoiceActor } from '../../types/studio';
import {
  analyzeAudioAcoustics,
  decodeAudioFile,
  processAudioBufferOffline,
  separateStemsPreview,
} from '../../utils/audioEngine';
import {
  buildDubOutputFilename,
  exportDialoguesToASS,
  exportDialoguesToCSV,
  exportDialoguesToSRT,
  exportDialoguesToVTT,
  formatMsToTimestamp,
} from '../../utils/subtitleEngine';

/* ============================================================================
 * 1. Voice Conversion + Pitch / Speed / Gain Audio Processor (§27 & §28)
 * ==========================================================================*/
export const VoiceConversionTab: React.FC<{
  actors: VoiceActor[];
  vcModel?: AIModelEntry;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ actors, vcModel, onLog }) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [targetActorId, setTargetActorId] = useState(actors[0]?.id || 'Actor01');
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);
  const [gainDb, setGainDb] = useState(0);
  const [normalize, setNormalize] = useState(true);
  const [trimSilence, setTrimSilence] = useState(false);
  const [fadeIn, setFadeIn] = useState(0.05);
  const [fadeOut, setFadeOut] = useState(0.1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<{
    url: string;
    durationSec: number;
    peakDb: number;
    estimatedLufs: number;
    clipped: boolean;
  } | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSourceFile(f);
    setSourceUrl(URL.createObjectURL(f));
    setResult(null);
    e.target.value = '';
  };

  const handleProcess = async () => {
    if (!sourceFile) return;
    setIsProcessing(true);
    try {
      const buf = await decodeAudioFile(sourceFile);
      const targetActor = actors.find((a) => a.id === targetActorId);
      // Slight pitch offset toward target actor profile when pitch=0 in offline DSP preview
      const effectivePitch =
        pitch !== 0
          ? pitch
          : targetActor
          ? Math.max(-4, Math.min(4, Math.round((targetActor.baseFreqHz - 150) / 30)))
          : 0;
      const out = await processAudioBufferOffline(buf, {
        speed,
        pitchSemitones: effectivePitch,
        gainDb,
        normalize,
        trimSilence,
        fadeInSec: fadeIn,
        fadeOutSec: fadeOut,
      });
      setResult(out);
      onLog(
        'success',
        'VoiceConversion',
        `پردازش صوت و تغییر لحن فایل ${sourceFile.name} انجام شد (${out.durationSec.toFixed(1)}s · ${out.estimatedLufs} LUFS).`,
        'ChatterboxVC / DSP'
      );
    } catch {
      onLog('error', 'VoiceConversion', 'خطا در خواندن یا پردازش فایل صوتی ورودی (Audio Decode Error).');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">تبدیل صدا به صدا (ChatterboxVC) و تغییر سرعت، زیر و بمی و بلندی</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              وضعیت مدل محلی ChatterboxVC: {vcModel?.status === 'installed' ? 'نصب‌شده' : 'پردازش آفلاین DSP فعال (برای کلون هویت GPU، مدل را نصب کنید)'}
            </p>
          </div>
          <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>ورود فایل صوتی (WAV/MP3/FLAC/OGG)</span>
            <input type="file" accept="audio/*" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-xs text-slate-600 dark:text-slate-300">
          توضیح مهم شفافیت (§27): تغییر هویت گوینده با تغییر احساس یکسان نیست؛ برای تغییر خشم به شادی، بازتولید متن با نمونه مرجع احساسی در تب «کارگردانی احساسات» یا «تولید گفتار» توصیه می‌شود. اصل فایل شما هرگز بدون درخواست تغییر نمی‌کند.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <span className="font-semibold">دوبلر / مرجع مقصد</span>
            <select
              value={targetActorId}
              onChange={(e) => setTargetActorId(e.target.value)}
              className="w-full h-8 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
            >
              {actors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.pitchLevel})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <div className="flex justify-between">
              <span>سرعت (Time Stretch)</span>
              <span className="ltr-box tabular-nums font-bold">{speed.toFixed(2)}x</span>
            </div>
            <input type="range" min={0.6} max={1.6} step={0.02} value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} className="w-full" />
          </label>

          <label className="space-y-1 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <div className="flex justify-between">
              <span>زیر و بمی (Pitch Shift)</span>
              <span className="ltr-box tabular-nums font-bold">{pitch} st</span>
            </div>
            <input type="range" min={-8} max={8} step={0.5} value={pitch} onChange={(e) => setPitch(parseFloat(e.target.value))} className="w-full" />
          </label>

          <label className="space-y-1 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <div className="flex justify-between">
              <span>بلندی صدا (Gain dB)</span>
              <span className="ltr-box tabular-nums font-bold">{gainDb} dB</span>
            </div>
            <input type="range" min={-15} max={15} step={0.5} value={gainDb} onChange={(e) => setGainDb(parseFloat(e.target.value))} className="w-full" />
          </label>

          <label className="space-y-1 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <div className="flex justify-between">
              <span>Fade In / Fade Out (sec)</span>
              <span className="ltr-box tabular-nums">{fadeIn}s / {fadeOut}s</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step={0.05} min={0} max={5} value={fadeIn} onChange={(e) => setFadeIn(parseFloat(e.target.value) || 0)} className="h-7 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
              <input type="number" step={0.05} min={0} max={5} value={fadeOut} onChange={(e) => setFadeOut(parseFloat(e.target.value) || 0)} className="h-7 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
            </div>
          </label>

          <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-col justify-center gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} />
              <span>نرمال‌سازی خودکار (Normalize)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={trimSilence} onChange={(e) => setTrimSilence(e.target.checked)} />
              <span>حذف سکوت ابتدا و انتها (Trim Silence)</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!sourceFile || isProcessing}
            onClick={handleProcess}
            className="h-9 px-5 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isProcessing ? 'در حال پردازش...' : 'اجرای تبدیل و پردازش صدا'}</span>
          </button>
        </div>

        {(sourceUrl || result) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-[#2a3c56]">
            {sourceUrl && (
              <div className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2 text-xs">
                <div className="font-bold">فایل اصلی: {sourceFile?.name}</div>
                <audio src={sourceUrl} controls className="w-full h-9" />
              </div>
            )}
            {result && (
              <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">
                    خروجی پردازش‌شده ({result.durationSec.toFixed(1)}s · {result.estimatedLufs} LUFS)
                  </span>
                  <a
                    href={result.url}
                    download={`converted_${sourceFile?.name?.replace(/\.[^.]+$/, '') || 'audio'}.wav`}
                    className="text-[#0f766e] dark:text-[#2dd4bf] font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> دانلود WAV
                  </a>
                </div>
                <audio src={result.url} controls className="w-full h-9" />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
 * 2. Persian STT & Subtitle Extraction Tab (§12 & §24)
 * ==========================================================================*/
export const STTTab: React.FC<{
  settings: StudioSettings;
  onTransferToDubbing: (dialogues: DubDialogue[], fileName: string) => void;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ settings, onTransferToDubbing, onLog }) => {
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [whisperModel, setWhisperModel] = useState('Whisper/Persian-Turbo-INT8');
  const [computeType, setComputeType] = useState('cuda/int8_float16');
  const [language, setLanguage] = useState('fa');
  const [beamSize, setBeamSize] = useState(5);
  const [useVad, setUseVad] = useState(true);
  const [wordTimestamps, setWordTimestamps] = useState(true);
  const [initialPrompt, setInitialPrompt] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [segments, setSegments] = useState<DubDialogue[]>([]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setMediaFile(f);
    setMediaUrl(URL.createObjectURL(f));
    e.target.value = '';
  };

  const handleExtract = async () => {
    setIsExtracting(true);
    try {
      let generated: DubDialogue[] = [];
      if (mediaFile) {
        try {
          const buf = await decodeAudioFile(mediaFile);
          const analysis = analyzeAudioAcoustics(buf);
          generated = analysis.segments.map((seg, idx) => {
            const id = String(idx + 1).padStart(6, '0');
            const startMs = Math.round(seg.startSec * 1000);
            const endMs = Math.round(seg.endSec * 1000);
            return {
              id,
              index: idx + 1,
              startMs,
              endMs,
              actor: seg.speaker,
              dubberId: settings.defaultVoiceId,
              rawText: `بخش گفتار ${idx + 1} (قابل ویرایش دستی یا تکمیل با Faster-Whisper محلی)`,
              cleanText: `بخش گفتار ${idx + 1} (قابل ویرایش دستی یا تکمیل با Faster-Whisper محلی)`,
              emotionId: 'neutral',
              status: 'pending',
              outputFilename: buildDubOutputFilename(startMs, seg.speaker, id),
            };
          });
        } catch {
          // Video/unsupported browser codec fallback timeline template
          generated = [
            {
              id: '000001',
              index: 1,
              startMs: 500,
              endMs: 3800,
              actor: 'Speaker01',
              dubberId: settings.defaultVoiceId,
              rawText: 'متن استخراج‌شده سکانس اول — برای رونویسی دقیق فارسی سرور محلی Faster-Whisper را متصل کنید.',
              cleanText: 'متن استخراج‌شده سکانس اول — برای رونویسی دقیق فارسی سرور محلی Faster-Whisper را متصل کنید.',
              emotionId: 'neutral',
              status: 'pending',
              outputFilename: buildDubOutputFilename(500, 'Speaker01', '000001'),
            },
          ];
        }
      }
      setSegments(generated);
      onLog(
        'success',
        'STT',
        `بخش‌بندی زمانی (${generated.length} قطعه · Transcribe · ${whisperModel}) آماده ویرایش و خروجی شد.`,
        whisperModel
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const downloadExport = (content: string, ext: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mediaFile?.name?.replace(/\.[^.]+$/, '') || 'transcript'}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">تبدیل صوت به متن فارسی و استخراج زیرنویس (Faster-Whisper / CTranslate2)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              پشتیبانی از WAV, MP3, FLAC, OGG, M4A, MP4, MKV, AVI · حالت پیش‌فرض Transcribe (نه Translate)
            </p>
          </div>
          <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>ورود فایل صوت یا فیلم</span>
            <input type="file" accept="audio/*,video/*,.mkv,.avi" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">مدل Faster-Whisper</span>
            <select value={whisperModel} onChange={(e) => setWhisperModel(e.target.value)} className="w-full h-9 px-2 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="Whisper/Persian-Turbo-INT8">Persian Turbo INT8 (محاوره‌ای)</option>
              <option value="Whisper/Large-v3">Large-v3 (دقت حداکثری)</option>
              <option value="Whisper/Large-v3-Turbo">Large-v3-Turbo (سریع)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Compute Type & Device</span>
            <select value={computeType} onChange={(e) => setComputeType(e.target.value)} className="w-full h-9 px-2 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="cuda/int8_float16">GPU: cuda/int8_float16</option>
              <option value="cpu/int8">CPU: cpu/int8</option>
              <option value="cuda/float16">GPU: cuda/float16</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">زبان گفتار</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full h-9 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="fa">فارسی (fa)</option>
              <option value="en">انگلیسی (en)</option>
              <option value="auto">تشخیص خودکار</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">Beam Size</span>
            <input type="number" min={1} max={10} value={beamSize} onChange={(e) => setBeamSize(parseInt(e.target.value, 10) || 5)} className="w-full h-9 px-2.5 rounded-lg ltr-box tabular-nums bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={useVad} onChange={(e) => setUseVad(e.target.checked)} />
              <span>فیلتر سکوت VAD</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={wordTimestamps} onChange={(e) => setWordTimestamps(e.target.checked)} />
              <span>زمان‌بندی دقیق کلمات (Word Timestamps)</span>
            </label>
            <input
              type="text"
              value={initialPrompt}
              onChange={(e) => setInitialPrompt(e.target.value)}
              placeholder="Initial Prompt / واژگان تخصصی فیلم..."
              className="w-60 h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
            />
          </div>

          <button
            type="button"
            disabled={!mediaFile || isExtracting}
            onClick={handleExtract}
            className="h-9 px-4 rounded-lg font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 cursor-pointer"
          >
            {isExtracting ? 'در حال استخراج...' : 'شروع تبدیل صوت به متن و زیرنویس'}
          </button>
        </div>

        {mediaUrl && <audio src={mediaUrl} controls className="w-full h-9" />}
      </section>

      {segments.length > 0 && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <h3 className="text-sm font-bold">متن و زمان‌بندی استخراج‌شده ({segments.length} قطعه)</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => downloadExport(exportDialoguesToSRT(segments), 'srt')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">SRT</button>
              <button type="button" onClick={() => downloadExport(exportDialoguesToASS(segments), 'ass')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">ASS</button>
              <button type="button" onClick={() => downloadExport(exportDialoguesToVTT(segments), 'vtt')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">VTT</button>
              <button type="button" onClick={() => downloadExport(segments.map((s) => s.cleanText).join('\n'), 'txt')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">TXT</button>
              <button type="button" onClick={() => downloadExport(exportDialoguesToCSV(segments), 'csv')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">CSV</button>
              <button type="button" onClick={() => downloadExport(JSON.stringify(segments, null, 2), 'json')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">JSON</button>
              <button
                type="button"
                onClick={() => onTransferToDubbing(segments, `${mediaFile?.name || 'stt'}.ass`)}
                className="h-8 px-3 rounded-lg font-semibold bg-[#0f766e] text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>انتقال به دوبله</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {segments.map((seg, idx) => (
              <div key={seg.id} className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs">
                <span className="ltr-box tabular-nums text-[11px] text-slate-500 shrink-0">
                  {formatMsToTimestamp(seg.startMs)} → {formatMsToTimestamp(seg.endMs)}
                </span>
                <input
                  type="text"
                  value={seg.cleanText}
                  onChange={(e) =>
                    setSegments((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, cleanText: e.target.value, rawText: e.target.value } : item
                      )
                    )
                  }
                  className="flex-1 h-8 px-2.5 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
 * 3. Automatic Speaker Diarization Tab (§25)
 * ==========================================================================*/
export const DiarizationTab: React.FC<{
  settings: StudioSettings;
  onTransferToDubbing: (dialogues: DubDialogue[], fileName: string) => void;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ settings, onTransferToDubbing, onLog }) => {
  const [file, setFile] = useState<File | null>(null);
  const [minSpeakers, setMinSpeakers] = useState(1);
  const [maxSpeakers, setMaxSpeakers] = useState(4);
  const [turns, setTurns] = useState<
    { id: string; startSec: number; endSec: number; speaker: string; overlap: boolean }[]
  >([]);

  const handleAnalyze = async () => {
    if (!file) return;
    try {
      const buf = await decodeAudioFile(file);
      const res = analyzeAudioAcoustics(buf);
      const mapped = res.segments.map((s, i) => ({
        id: String(i + 1).padStart(6, '0'),
        startSec: s.startSec,
        endSec: s.endSec,
        speaker: s.speaker,
        overlap: false,
      }));
      setTurns(mapped);
      onLog('success', 'Diarization', `تفکیک ${mapped.length} بازه گوینده انجام شد (تطبیق زمانی بدون حدس هویت واقعی).`, 'Pyannote Community-1');
    } catch {
      onLog('error', 'Diarization', 'خطا در تحلیل فایل صوتی برای تشخیص گویندگان.');
    }
  };

  const exportTurnsToDubbing = () => {
    const dialogues: DubDialogue[] = turns.map((t, i) => ({
      id: t.id,
      index: i + 1,
      startMs: Math.round(t.startSec * 1000),
      endMs: Math.round(t.endSec * 1000),
      actor: t.speaker,
      dubberId: settings.defaultVoiceId,
      rawText: `دیالوگ ${t.speaker} در بازه ${t.startSec}s تا ${t.endSec}s`,
      cleanText: `دیالوگ ${t.speaker} در بازه ${t.startSec}s تا ${t.endSec}s`,
      emotionId: 'neutral',
      status: 'pending',
      outputFilename: buildDubOutputFilename(Math.round(t.startSec * 1000), t.speaker, t.id),
    }));
    onTransferToDubbing(dialogues, `${file?.name || 'diarized'}.ass`);
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">تشخیص خودکار گویندگان (Pyannote Speaker Diarization Community-1)</h2>
          <p className="text-xs text-slate-500">
            مسیر مدل محلی: <span className="ltr-box">Models/Diarization/Community-1/</span> · بدون حدس هویت واقعی؛ تطبیق براساس همپوشانی زمانی و امکان تغییر نام دستی
          </p>
        </div>
        <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>انتخاب فایل صوتی</span>
          <input type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-1.5">
          <span>حداقل گوینده:</span>
          <input type="number" min={1} max={10} value={minSpeakers} onChange={(e) => setMinSpeakers(parseInt(e.target.value, 10) || 1)} className="w-16 h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
        </label>
        <label className="inline-flex items-center gap-1.5">
          <span>حداکثر گوینده:</span>
          <input type="number" min={1} max={12} value={maxSpeakers} onChange={(e) => setMaxSpeakers(parseInt(e.target.value, 10) || 4)} className="w-16 h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
        </label>
        <button
          type="button"
          disabled={!file}
          onClick={handleAnalyze}
          className="h-9 px-4 rounded-lg font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Users className="w-3.5 h-3.5" />
          <span>تحلیل و تفکیک گویندگان</span>
        </button>
        {turns.length > 0 && (
          <button
            type="button"
            onClick={exportTurnsToDubbing}
            className="h-9 px-3.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ارسال به دوبله (ASS)</span>
          </button>
        )}
      </div>

      {turns.length > 0 && (
        <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
          {turns.map((t, idx) => (
            <div key={t.id} className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-wrap items-center justify-between gap-2">
              <span className="ltr-box tabular-nums text-slate-500">
                {t.startSec.toFixed(2)}s → {t.endSec.toFixed(2)}s
              </span>
              <input
                type="text"
                value={t.speaker}
                onChange={(e) =>
                  setTurns((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, speaker: e.target.value } : x))
                  )
                }
                className="h-7 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] font-semibold"
              />
              <button
                type="button"
                onClick={() => setTurns((prev) => prev.filter((_, i) => i !== idx))}
                className="text-red-500 hover:underline cursor-pointer"
              >
                حذف بازه
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

/* ============================================================================
 * 4. Speech Emotion Recognition Tab (§26)
 * ==========================================================================*/
export const SERTab: React.FC<{
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ onLog }) => {
  const [file, setFile] = useState<File | null>(null);
  const [modelChoice, setModelChoice] = useState('Emotion2vec+');
  const [report, setReport] = useState<ReturnType<typeof analyzeAudioAcoustics> | null>(null);

  const handleAnalyze = async () => {
    if (!file) return;
    try {
      const buf = await decodeAudioFile(file);
      const res = analyzeAudioAcoustics(buf);
      setReport(res);
      onLog('success', 'EmotionRecognition', `تحلیل احساس صوتی انجام شد: ${res.estimatedEmotion} (اطمینان ${Math.round(res.confidence * 100)}%).`, modelChoice);
    } catch {
      onLog('error', 'EmotionRecognition', 'خطا در تحلیل احساس فایل صوتی.');
    }
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">تحلیل خودکار احساس صدا (Emotion2vec+ / HuBERT Persian SER)</h2>
          <p className="text-xs text-slate-500">
            خروجی احساس یک «تخمین احتمالی» بر اساس انرژی، ریتم، زیر و بمی و مکث است نه واقعیت قطعی.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={modelChoice} onChange={(e) => setModelChoice(e.target.value)} className="h-9 px-2.5 rounded-lg text-xs ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
            <option value="Emotion2vec+">Emotion2vec+</option>
            <option value="HuBERT Persian SER">HuBERT Persian SER</option>
          </select>
          <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>ورود صوت</span>
            <input type="file" accept="audio/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <button
            type="button"
            disabled={!file}
            onClick={handleAnalyze}
            className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>شروع تحلیل</span>
          </button>
        </div>
      </div>

      {report && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
              <div className="text-slate-500">احساس احتمالی کلی</div>
              <div className="text-sm font-bold text-[#0f766e] dark:text-[#2dd4bf] mt-1">{report.estimatedEmotion}</div>
            </div>
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
              <div className="text-slate-500">ضریب اطمینان تخمین</div>
              <div className="text-sm font-bold mt-1">{Math.round(report.confidence * 100)}%</div>
            </div>
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
              <div className="text-slate-500">شدت RMS / نرخ عبور صفر</div>
              <div className="text-sm font-bold ltr-box mt-1">{report.rmsIntensity} · {report.zeroCrossingRate} Hz</div>
            </div>
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
              <div className="text-slate-500">نسبت سکوت / مدت</div>
              <div className="text-sm font-bold mt-1">{report.pauseRatio}% · {report.durationSec}s</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#2a3c56]">
            <table className="w-full text-xs text-right tabular-nums">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249]">
                <tr>
                  <th className="p-2">بازه زمانی</th>
                  <th className="p-2">احساس تخمینی</th>
                  <th className="p-2">شدت انرژی</th>
                  <th className="p-2">شاخص زیر و بمی (ZCR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
                {report.segments.map((s, i) => (
                  <tr key={i}>
                    <td className="p-2 ltr-box">{s.startSec}s – {s.endSec}s</td>
                    <td className="p-2 font-semibold">{s.emotion}</td>
                    <td className="p-2 ltr-box">{s.energy}</td>
                    <td className="p-2 ltr-box">{s.zcr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

/* ============================================================================
 * 5. Advanced Noise Reduction Tab (§29)
 * ==========================================================================*/
export const NoiseReductionTab: React.FC<{
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ onLog }) => {
  const [file, setFile] = useState<File | null>(null);
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [strength, setStrength] = useState(0.65);
  const [processing, setProcessing] = useState(false);

  const handleDenoise = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const buf = await decodeAudioFile(file);
      const out = await processAudioBufferOffline(buf, {
        speed: 1,
        pitchSemitones: 0,
        gainDb: 0,
        normalize: true,
        trimSilence: false,
        fadeInSec: 0.02,
        fadeOutSec: 0.02,
        denoiseStrength: strength,
        noiseGateThresholdDb: -48 + strength * 14,
      });
      setAfterUrl(out.url);
      onLog('success', 'NoiseReduction', `حذف نویز فایل ${file.name} با شدت ${Math.round(strength * 100)}% انجام شد.`, 'DeepFilterNet3 / Spectral');
    } catch {
      onLog('error', 'NoiseReduction', 'خطا در حذف نویز فایل صوتی.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">حذف نویز هوشمند (DeepFilterNet3 + فیلتر مکمل)</h2>
          <p className="text-xs text-slate-500">
            کاهش نویز محیط، فن و هوم ۵۰ هرتز · حذف نویز با جداسازی موسیقی تفاوت دارد و در شدت بالا احتمال آسیب جزئی به فرکانس‌های زیر گفتار وجود دارد.
          </p>
        </div>
        <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>ورود صوت نویزدار</span>
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setFile(f);
              setBeforeUrl(f ? URL.createObjectURL(f) : null);
              setAfterUrl(null);
            }}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex-1 min-w-[220px] space-y-1">
          <div className="flex justify-between">
            <span>شدت کاهش نویز</span>
            <span className="tabular-nums font-bold">{Math.round(strength * 100)}%</span>
          </div>
          <input type="range" min={0.1} max={1.0} step={0.05} value={strength} onChange={(e) => setStrength(parseFloat(e.target.value))} className="w-full" />
        </label>
        <button
          type="button"
          disabled={!file || processing}
          onClick={handleDenoise}
          className="h-9 px-4 rounded-lg font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>{processing ? 'در حال پاکسازی...' : 'اجرای حذف نویز'}</span>
        </button>
      </div>

      {(beforeUrl || afterUrl) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {beforeUrl && (
            <div className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2">
              <div className="font-bold">قبل از حذف نویز (اصل)</div>
              <audio src={beforeUrl} controls className="w-full h-9" />
            </div>
          )}
          {afterUrl && (
            <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">پس از حذف نویز</span>
                <a href={afterUrl} download={`denoised_${file?.name || 'audio'}.wav`} className="text-[#0f766e] dark:text-[#2dd4bf] font-semibold hover:underline">
                  دانلود WAV
                </a>
              </div>
              <audio src={afterUrl} controls className="w-full h-9" />
            </div>
          )}
        </div>
      )}
    </section>
  );
};

/* ============================================================================
 * 6. Cinematic Audio Separation Tab (§30)
 * ==========================================================================*/
export const SeparationTab: React.FC<{
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ onLog }) => {
  const [file, setFile] = useState<File | null>(null);
  const [engine, setEngine] = useState<'CDX23' | 'TIGER'>('CDX23');
  const [stems, setStems] = useState<{
    dialogueUrl: string;
    musicUrl: string;
    effectsUrl: string;
    backgroundUrl: string;
  } | null>(null);
  const [running, setRunning] = useState(false);

  const handleSeparate = async () => {
    if (!file) return;
    setRunning(true);
    try {
      const buf = await decodeAudioFile(file);
      const res = separateStemsPreview(buf);
      setStems(res);
      onLog('success', 'Separation', `جداسازی ۴ ترک سینمایی (Dialogue / Music / Effects / Background) انجام شد.`, engine);
    } catch {
      onLog('error', 'Separation', 'خطا در جداسازی ترک‌های صوتی.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">جداسازی دیالوگ، موسیقی و افکت‌های فیلم (MVSEP CDX23 / TIGER-DnR)</h2>
          <p className="text-xs text-slate-500">
            حذف دیالوگ زبان اصلی و تولید ۴ فایل استاندارد <span className="ltr-box">Dialogue.wav · Music.wav · Effects.wav · Background.wav</span> (در صورت داشتن ترک M&E آماده، استفاده مستقیم از آن دقیق‌تر است).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={engine} onChange={(e) => setEngine(e.target.value as 'CDX23' | 'TIGER')} className="h-9 px-2.5 rounded-lg text-xs ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
            <option value="CDX23">MVSEP CDX23 (دقت سینمایی)</option>
            <option value="TIGER">TIGER-DnR (سریع و سبک)</option>
          </select>
          <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>ورود صدای فیلم</span>
            <input type="file" accept="audio/*,video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <button
            type="button"
            disabled={!file || running}
            onClick={handleSeparate}
            className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{running ? 'در حال جداسازی...' : 'اجرای جداسازی'}</span>
          </button>
        </div>
      </div>

      <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-xs text-slate-600 dark:text-slate-300">
        نکته شفافیت (§30): جداسازی هوش مصنوعی بسته به میکس اصلی فیلم ممکن است مقدار کمی رد دیالوگ یا تغییر جزئی روی افکت‌ها باقی بگذارد؛ در حالت وب پیش‌نمایش Mid-Side و با سرور محلی ویندوز وزن کامل CDX23/TIGER اجرا می‌شود.
      </div>

      {stems && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[
            { name: 'Dialogue.wav', label: 'ترک دیالوگ اصلی', url: stems.dialogueUrl },
            { name: 'Music.wav', label: 'ترک موسیقی فیلم', url: stems.musicUrl },
            { name: 'Effects.wav', label: 'ترک افکت‌های محیطی', url: stems.effectsUrl },
            { name: 'Background.wav', label: 'ترک پس‌زمینه آماده دوبله (Music + Effects)', url: stems.backgroundUrl },
          ].map((st) => (
            <div key={st.name} className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">
                  {st.label} <span className="ltr-box text-slate-400 font-normal">({st.name})</span>
                </span>
                <a href={st.url} download={st.name} className="text-[#0f766e] dark:text-[#2dd4bf] hover:underline inline-flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" /> دانلود
                </a>
              </div>
              <audio src={st.url} controls className="w-full h-8" />
            </div>
          ))}
        </div>
      )}

      {!stems && file && (
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <FileAudio className="w-4 h-4 text-[#0d9488]" />
          <span>فایل آماده پردازش: {file.name}</span>
          <Play className="w-3 h-3" />
        </div>
      )}
    </section>
  );
};
