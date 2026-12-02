import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Pause,
  Play,
  RotateCw,
  Save,
  Square,
  Upload,
} from 'lucide-react';
import {
  DubbingProject,
  DubDialogue,
  EmotionPreset,
  StudioSettings,
  VoiceActor,
} from '../../types/studio';
import { SAMPLE_ASS_SUBTITLE } from '../../data/studioDefaults';
import {
  buildDubOutputFilename,
  computeDialogueFingerprint,
  exportDialoguesToASS,
  exportDialoguesToCSV,
  exportDialoguesToSRT,
  formatMsToTimestamp,
  normalizePersianText,
  parseSubtitleContent,
  validateWindowsProjectName,
} from '../../utils/subtitleEngine';
import {
  mixTimedDubTrack,
  synthesizeOfflineSpeechSegment,
} from '../../utils/audioEngine';
import { downloadProjectBundleZip } from '../../utils/windowsPackageGenerator';
import { triggerLocalOpenFolder } from '../../utils/localBackend';
import { ActorPortrait } from '../BrandVisuals';

interface DubbingTabProps {
  actors: VoiceActor[];
  emotions: EmotionPreset[];
  settings: StudioSettings;
  activeProject: DubbingProject | null;
  onSaveProject: (project: DubbingProject) => void;
  onLog: (
    level: 'info' | 'warning' | 'error' | 'success',
    op: string,
    msg: string,
    model?: string,
    extra?: { project?: string; dubber?: string; dialogueId?: string }
  ) => void;
}

export const DubbingTab: React.FC<DubbingTabProps> = ({
  actors,
  emotions,
  settings,
  activeProject,
  onSaveProject,
  onLog,
}) => {
  const [projectName, setProjectName] = useState<string>(activeProject?.name || 'Sample_Persian_Dub');
  const [subtitleFileName, setSubtitleFileName] = useState<string>(
    activeProject?.subtitleFileName || 'sample_persian.ass'
  );
  const [subtitleFormat, setSubtitleFormat] = useState<'ASS' | 'SRT' | 'VTT'>(
    activeProject?.subtitleFormat || 'ASS'
  );
  const [dialogues, setDialogues] = useState<DubDialogue[]>(activeProject?.dialogues || []);
  const [actorMapping, setActorMapping] = useState<Record<string, string>>(
    activeProject?.actorMapping || {}
  );
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [dubTrackUrl, setDubTrackUrl] = useState<string | undefined>(activeProject?.dubTrackUrl);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Table selection & sorting (§17)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState<'time' | 'dubber'>('time');

  // Start Method panel (§18)
  const [runOrder, setRunOrder] = useState<'time' | 'dubber'>('time');
  const [selectedDubberFilter, setSelectedDubberFilter] = useState<Set<string>>(new Set());
  const [overwriteConfirm, setOverwriteConfirm] = useState<{
    open: boolean;
    count: number;
    targetIds: string[];
  }>({ open: false, count: 0, targetIds: [] });

  // Live execution state (§19 & §23)
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentDialogueId, setCurrentDialogueId] = useState<string | null>(null);
  const [currentBatchNum, setCurrentBatchNum] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [etaSec, setEtaSec] = useState(0);
  const [progressPct, setProgressPct] = useState(0);

  // Real audio-synced playback highlighting (§22)
  const [activePlaybackRowId, setActivePlaybackRowId] = useState<string | null>(null);
  const dubAudioRef = useRef<HTMLAudioElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const pausedRef = useRef(false);
  const stopRef = useRef(false);

  // Sync when switching project from ProjectsTab
  useEffect(() => {
    if (activeProject) {
      setProjectName(activeProject.name);
      setSubtitleFileName(activeProject.subtitleFileName);
      setSubtitleFormat(activeProject.subtitleFormat);
      setDialogues(activeProject.dialogues);
      setActorMapping(activeProject.actorMapping);
      setDubTrackUrl(activeProject.dubTrackUrl);
      setSelectedIds(new Set());
    }
  }, [activeProject?.id]);

  // Auto-load sample ASS on first open if empty
  useEffect(() => {
    if (dialogues.length === 0 && !activeProject) {
      loadSubtitleText(SAMPLE_ASS_SUBTITLE, 'sample_persian.ass');
    }
  }, []);

  const projectNameValidation = useMemo(
    () => validateWindowsProjectName(projectName),
    [projectName]
  );

  const matchActorToDubber = (actorName: string): string => {
    const norm = normalizePersianText(actorName).toLowerCase();
    const matched = actors.find(
      (a) =>
        normalizePersianText(a.name).toLowerCase() === norm ||
        normalizePersianText(a.stageName).toLowerCase().includes(norm) ||
        a.id.toLowerCase() === norm
    );
    return matched ? matched.id : settings.defaultVoiceId || actors[0]?.id || 'Actor01';
  };

  const loadSubtitleText = (content: string, fileName: string) => {
    const defaultVoice = settings.defaultVoiceId || actors[0]?.id || 'Actor01';
    const parsed = parseSubtitleContent(content, fileName, defaultVoice);

    const nextMap: Record<string, string> = {};
    for (const actorName of parsed.actors) {
      nextMap[actorName] = matchActorToDubber(actorName);
    }

    const mappedDialogues = parsed.dialogues.map((d) => ({
      ...d,
      dubberId: nextMap[d.actor] || defaultVoice,
    }));

    setSubtitleFileName(fileName);
    setSubtitleFormat(parsed.format);
    setActorMapping(nextMap);
    setDialogues(mappedDialogues);
    setParseWarnings(parsed.warnings);
    setSelectedIds(new Set());
    setDubTrackUrl(undefined);
    setSelectedDubberFilter(new Set(Object.values(nextMap)));
    onLog(
      'info',
      'SubtitleParse',
      `زیرنویس ${fileName} (${parsed.format}) با ${mappedDialogues.length} دیالوگ و ${parsed.actors.length} اکتور استخراج شد.`
    );
  };

  const handleSubtitleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    loadSubtitleText(text, file.name);
    e.target.value = '';
  };

  const actorGroups = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of dialogues) {
      counts[d.actor] = (counts[d.actor] || 0) + 1;
    }
    return Object.entries(counts).map(([actorName, count]) => ({
      actorName,
      count,
      dubberId: actorMapping[actorName] || settings.defaultVoiceId,
    }));
  }, [dialogues, actorMapping, settings.defaultVoiceId]);

  const registeredDubberIds = useMemo(
    () => Array.from(new Set(Object.values(actorMapping).filter(Boolean))),
    [actorMapping]
  );

  const handleChangeActorDubber = (actorName: string, newDubberId: string) => {
    setActorMapping((prev) => ({ ...prev, [actorName]: newDubberId }));
    setDialogues((prev) =>
      prev.map((d) =>
        d.actor === actorName
          ? {
              ...d,
              dubberId: newDubberId,
              status: d.status === 'done' ? 'needs_regen' : d.status,
            }
          : d
      )
    );
  };

  const sortedDialogues = useMemo(() => {
    const copy = [...dialogues];
    if (sortMode === 'dubber') {
      copy.sort((a, b) => a.dubberId.localeCompare(b.dubberId) || a.startMs - b.startMs);
    } else {
      copy.sort((a, b) => a.startMs - b.startMs);
    }
    return copy;
  }, [dialogues, sortMode]);

  const buildCurrentProjectObject = (
    overrideDialogues?: DubDialogue[],
    overrideTrackUrl?: string
  ): DubbingProject => {
    const dList = overrideDialogues || dialogues;
    const doneCount = dList.filter((d) => d.status === 'done').length;
    const status: DubbingProject['status'] =
      dList.length > 0 && doneCount === dList.length
        ? 'completed'
        : isRunning
        ? 'running'
        : isPaused
        ? 'paused'
        : 'ready';
    return {
      id: activeProject?.id || `proj_${Date.now()}`,
      name: projectName.trim(),
      subtitleFileName,
      subtitleFormat,
      createdAt: activeProject?.createdAt || new Date().toLocaleDateString('fa-IR'),
      updatedAt: new Date().toLocaleTimeString('fa-IR'),
      status,
      dialogues: dList,
      actorMapping,
      dubTrackUrl: overrideTrackUrl !== undefined ? overrideTrackUrl : dubTrackUrl,
      videoFileName: activeProject?.videoFileName,
      videoObjectUrl: activeProject?.videoObjectUrl,
    };
  };

  // Section 17: "ثبت پروژه" saves project, mapping, timings, and structure WITHOUT starting synthesis!
  const handleRegisterProject = () => {
    if (!projectNameValidation.valid) {
      setSavedNotice(projectNameValidation.error || 'نام پروژه نامعتبر است.');
      return;
    }
    const proj = buildCurrentProjectObject();
    onSaveProject(proj);
    setSavedNotice(
      `پروژه «${proj.name}» در Projects/${proj.name}/ ثبت شد و خروجی آماده اجراست (بدون شروع تولید).`
    );
    onLog('success', 'Project', `پروژه «${proj.name}» با ${proj.dialogues.length} دیالوگ ثبت و ذخیره شد.`, undefined, {
      project: proj.name,
    });
  };

  // Determine exact execution queue per Section 18 rules
  const computeTargetQueueIds = (): { ids: string[]; explanation: string } => {
    const hasRowSelection = selectedIds.size > 0;
    const activeDubbers =
      selectedDubberFilter.size > 0 ? selectedDubberFilter : new Set(registeredDubberIds);

    let pool = [...dialogues];
    if (runOrder === 'dubber') {
      pool = pool.filter((d) => activeDubbers.has(d.dubberId));
      pool.sort((a, b) => a.dubberId.localeCompare(b.dubberId) || a.startMs - b.startMs);
    } else {
      pool.sort((a, b) => a.startMs - b.startMs);
    }

    if (hasRowSelection) {
      // Explicit row selection (or intersection with selected dubbers)
      pool = pool.filter((d) => selectedIds.has(d.id));
      return {
        ids: pool.map((d) => d.id),
        explanation:
          runOrder === 'dubber'
            ? `اشتراک ${selectedIds.size} ردیف انتخابی با دوبلرهای انتخاب‌شده (${pool.length} دیالوگ)`
            : `فقط ${pool.length} ردیف انتخاب‌شده به ترتیب زمانی`,
      };
    }

    // No explicit rows -> remaining (pending / failed / needs_regen) within scope
    const remaining = pool.filter((d) => d.status !== 'done');
    return {
      ids: remaining.map((d) => d.id),
      explanation:
        runOrder === 'dubber'
          ? `دیالوگ‌های باقی‌مانده برای ${activeDubbers.size} دوبلر انتخابی (${remaining.length} دیالوگ)`
          : `تمام دیالوگ‌های باقی‌مانده به ترتیب زمانی (${remaining.length} دیالوگ)`,
    };
  };

  const targetSummary = useMemo(computeTargetQueueIds, [
    dialogues,
    selectedIds,
    runOrder,
    selectedDubberFilter,
    registeredDubberIds,
  ]);

  const executeDubbingPipeline = async (idsToRun: string[], forceRegen: boolean) => {
    if (!projectNameValidation.valid || idsToRun.length === 0) return;

    setIsRunning(true);
    setIsPaused(false);
    pausedRef.current = false;
    stopRef.current = false;
    setProgressPct(0);
    setElapsedSec(0);

    const startTime = Date.now();
    const batchSize = Math.max(1, settings.maxBatchSize || 10);
    let workingDialogues = [...dialogues];
    const totalToRun = idsToRun.length;

    for (let idx = 0; idx < totalToRun; idx++) {
      // Handle Pause / Stop gracefully
      while (pausedRef.current && !stopRef.current) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (stopRef.current) {
        onLog('warning', 'Dubbing', 'فرایند دوبله با حفظ فایل‌های موفق متوقف شد.', 'Chatterbox V2.5', {
          project: projectName,
        });
        break;
      }

      const targetId = idsToRun[idx];
      const dIndex = workingDialogues.findIndex((d) => d.id === targetId);
      if (dIndex === -1) continue;

      const d = workingDialogues[dIndex];
      const actorObj = actors.find((a) => a.id === d.dubberId) || actors[0];
      const emotionObj = emotions.find((e) => e.id === d.emotionId) || emotions[0];
      const mergedParams = {
        ...actorObj.defaultParams,
        exaggeration: emotionObj.exaggeration,
        cfgWeight: emotionObj.cfgWeight,
        temperature: emotionObj.temperature,
        speed: emotionObj.speed,
        pitch: emotionObj.pitch,
        gain: emotionObj.gain,
        pause: emotionObj.pause,
      };

      const fp = computeDialogueFingerprint({
        text: d.cleanText,
        dubberId: d.dubberId,
        emotionId: d.emotionId,
        modelId: 'chatterbox_persian_v25',
        paramsJson: JSON.stringify(mergedParams),
      });

      // Fingerprint skip check (§20): valid file with identical input is NOT regenerated unless explicitly requested
      if (!forceRegen && d.status === 'done' && d.audioUrl && d.fingerprint === fp) {
        setProgressPct(Math.round(((idx + 1) / totalToRun) * 100));
        continue;
      }

      setCurrentDialogueId(d.id);
      setCurrentBatchNum(Math.floor(idx / batchSize) + 1);

      workingDialogues[dIndex] = { ...d, status: 'processing', errorMessage: undefined };
      setDialogues([...workingDialogues]);

      try {
        const synth = synthesizeOfflineSpeechSegment(d.cleanText, actorObj, mergedParams);
        const slotMs = Math.max(250, d.endMs - d.startMs);
        const overflow = synth.durationMs > slotMs * settings.syncSpeedCap;
        const adjustedDurationMs =
          synth.durationMs > slotMs
            ? Math.round(synth.durationMs / Math.min(settings.syncSpeedCap, synth.durationMs / slotMs))
            : synth.durationMs;

        workingDialogues[dIndex] = {
          ...d,
          status: 'done',
          audioUrl: synth.url,
          rawDurationMs: synth.durationMs,
          adjustedDurationMs,
          timingOverflow: overflow,
          fingerprint: fp,
          outputFilename: buildDubOutputFilename(d.startMs, d.actor, d.id),
          updatedAt: new Date().toLocaleTimeString('fa-IR'),
          errorMessage: overflow
            ? `Timing Overflow: طول صوت (${(synth.durationMs / 1000).toFixed(2)}s) از سقف زمان‌بندی بیشتر است.`
            : undefined,
        };

        if (overflow) {
          onLog(
            'warning',
            'TimingOverflow',
            `دیالوگ ${d.id} از سقف سرعت سینک عبور کرد (متن حفظ شد).`,
            'Chatterbox V2.5',
            { project: projectName, dubber: actorObj.name, dialogueId: d.id }
          );
        }
      } catch (err) {
        workingDialogues[dIndex] = {
          ...d,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'خطای تولید دیالوگ',
        };
        onLog('error', 'Dubbing', `خرابی دیالوگ ${d.id} (بقیه ردیف‌ها ادامه می‌یابند).`, 'Chatterbox V2.5', {
          project: projectName,
          dialogueId: d.id,
        });
      }

      setDialogues([...workingDialogues]);
      const elapsed = Math.max(0.1, (Date.now() - startTime) / 1000);
      setElapsedSec(Math.round(elapsed));
      const ratePerItem = elapsed / (idx + 1);
      setEtaSec(Math.round(ratePerItem * (totalToRun - idx - 1)));
      setProgressPct(Math.round(((idx + 1) / totalToRun) * 100));

      // Save after each batch (§23)
      if ((idx + 1) % batchSize === 0 || idx === totalToRun - 1) {
        onSaveProject(buildCurrentProjectObject(workingDialogues));
        if (!settings.autoContinueBatches && idx < totalToRun - 1) {
          pausedRef.current = true;
          setIsPaused(true);
          onLog('info', 'BatchQueue', `دسته ${Math.floor(idx / batchSize) + 1} ذخیره شد؛ منتظر ادامه دستی کاربر.`);
        }
      }

      await new Promise((r) => setTimeout(r, 110));
    }

    // Automatic timed track mix of all ready files (§18 & §21)
    const mixed = await mixTimedDubTrack(workingDialogues, settings.syncSpeedCap);
    setDubTrackUrl(mixed.url);
    onSaveProject(buildCurrentProjectObject(workingDialogues, mixed.url));
    onLog(
      'success',
      'DubbingMix',
      `ترکیب زمان‌محور فایل‌های آماده (dub.wav · ${(mixed.totalDurationMs / 1000).toFixed(1)} ثانیه) تکمیل شد.`,
      'Timeline Absolute Mixer',
      { project: projectName }
    );

    setCurrentDialogueId(null);
    setIsRunning(false);
    setIsPaused(false);
  };

  // Single primary CTA handler (§18)
  const handleStartDubbingClick = () => {
    if (!projectNameValidation.valid) {
      setSavedNotice(projectNameValidation.error || 'نام پروژه معتبر نیست.');
      return;
    }
    const { ids } = computeTargetQueueIds();
    if (ids.length === 0) {
      setSavedNotice('هیچ دیالوگ باقی‌مانده یا انتخاب‌شده‌ای برای اجرا وجود ندارد.');
      return;
    }
    const alreadyDoneCount = ids.filter(
      (id) => dialogues.find((d) => d.id === id)?.status === 'done'
    ).length;

    if (alreadyDoneCount > 0 && selectedIds.size > 0) {
      setOverwriteConfirm({ open: true, count: alreadyDoneCount, targetIds: ids });
      return;
    }
    executeDubbingPipeline(ids, selectedIds.size > 0);
  };

  // Real-time audio playback dialogue highlighting (§22: reads actual currentTime, NO fake timers!)
  const handleDubAudioTimeUpdate = () => {
    const audio = dubAudioRef.current;
    if (!audio) return;
    const ms = audio.currentTime * 1000;
    const matched = dialogues.find((d) => ms >= d.startMs && ms <= d.endMs);
    const nextId = matched ? matched.id : null;
    if (nextId !== activePlaybackRowId) {
      setActivePlaybackRowId(nextId);
      if (nextId && rowRefs.current[nextId]) {
        rowRefs.current[nextId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const handleRowSeekClick = (d: DubDialogue) => {
    if (dubAudioRef.current && dubTrackUrl) {
      dubAudioRef.current.currentTime = d.startMs / 1000;
      dubAudioRef.current.play().catch(() => {});
      setActivePlaybackRowId(d.id);
    }
  };

  const stats = useMemo(() => {
    const total = dialogues.length;
    const done = dialogues.filter((d) => d.status === 'done').length;
    const failed = dialogues.filter((d) => d.status === 'failed').length;
    const processing = dialogues.filter((d) => d.status === 'processing').length;
    const remaining = total - done - failed - processing;
    const totalDurMs = dialogues.length > 0 ? Math.max(...dialogues.map((d) => d.endMs)) : 0;
    return { total, done, failed, processing, remaining, totalDurMs };
  }, [dialogues]);

  const currentDialogueObj = dialogues.find((d) => d.id === currentDialogueId) || null;
  const currentDubberObj = currentDialogueObj
    ? actors.find((a) => a.id === currentDialogueObj.dubberId)
    : null;

  const downloadTextFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* Main Left/Center Column (9 cols): Project Setup, Subtitle Table, Actor Mapping, Start Method */}
      <div className="xl:col-span-8 space-y-4">
        {/* Step 1: Mandatory Project Name & Subtitle Input (§17) */}
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">دوبله فارسی چندگوینده با حفظ زمان‌بندی دقیق</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                خوانش مستقیم زیرنویس فارسی ASS / SRT / VTT بدون ترجمه اجباری · ساختار پوشه پروژه‌محور
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadSubtitleText(SAMPLE_ASS_SUBTITLE, 'sample_persian.ass')}
              className="h-8 px-3 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>بارگذاری نمونه ASS فارسی</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
            <div className="md:col-span-6 space-y-1">
              <label className="font-semibold block">
                نام پروژه <span className="text-red-500">*</span> (الزامی و معتبر در ویندوز)
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="مثال: Movie_Ep01_PersianDub"
                className={`w-full h-9 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border ${
                  projectNameValidation.valid
                    ? 'border-slate-300 dark:border-[#2a3c56]'
                    : 'border-red-500'
                }`}
              />
              {!projectNameValidation.valid ? (
                <p className="text-[11px] text-red-600 dark:text-red-400">{projectNameValidation.error}</p>
              ) : (
                <p className="text-[11px] text-slate-500 ltr-box truncate">
                  Projects/{projectName.trim()}/ · Output/{projectName.trim()}/
                </p>
              )}
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center gap-2">
              <label className="flex-1 h-9 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>ورود فایل زیرنویس (ASS / SRT / VTT)</span>
                <input
                  type="file"
                  accept=".ass,.ssa,.srt,.vtt"
                  onChange={handleSubtitleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {parseWarnings.length > 0 && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300 space-y-0.5">
              {parseWarnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}
        </section>

        {/* Step 2: Vertical Scrollable Dialogue Table (§17 & §22) */}
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold">جدول دیالوگ‌ها ({dialogues.length})</h3>
              <span className="text-slate-500">· کلیک روی هر ردیف = رفتن پخش‌کننده به همان زمان</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as 'time' | 'dubber')}
                className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              >
                <option value="time">مرتب‌سازی: زمان شروع</option>
                <option value="dubber">مرتب‌سازی: دوبلر</option>
              </select>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(sortedDialogues.map((d) => d.id)))}
                className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                انتخاب همه
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                لغو انتخاب ({selectedIds.size})
              </button>
            </div>
          </div>

          <div
            className="overflow-auto rounded-lg border border-slate-200 dark:border-[#2a3c56]"
            style={{ maxHeight: `${Math.max(260, settings.ui.subtitleVisibleRows * 42)}px` }}
          >
            <table className="w-full text-xs text-right">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249] sticky top-0 z-10 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="p-2 w-8"></th>
                  <th className="p-2 w-10">#</th>
                  <th className="p-2 whitespace-nowrap">شروع / پایان</th>
                  <th className="p-2">اکتور</th>
                  <th className="p-2">دوبلر</th>
                  <th className="p-2 min-w-[210px]">متن فارسی</th>
                  <th className="p-2">وضعیت</th>
                  <th className="p-2">پخش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
                {sortedDialogues.map((d) => {
                  const isChecked = selectedIds.has(d.id);
                  const isActivePlayback = activePlaybackRowId === d.id;
                  const dubber = actors.find((a) => a.id === d.dubberId);
                  return (
                    <tr
                      key={d.id}
                      ref={(el) => {
                        rowRefs.current[d.id] = el;
                      }}
                      onClick={() => handleRowSeekClick(d)}
                      className={`cursor-pointer transition-colors ${
                        isActivePlayback
                          ? 'bg-teal-100/80 dark:bg-teal-900/50 font-semibold'
                          : isChecked
                          ? 'bg-slate-100/80 dark:bg-[#223249]/70'
                          : 'hover:bg-slate-50 dark:hover:bg-[#223249]/40'
                      }`}
                    >
                      <td className="p-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(d.id);
                            else next.delete(d.id);
                            setSelectedIds(next);
                          }}
                        />
                      </td>
                      <td className="p-2 ltr-box tabular-nums text-slate-500">{d.index}</td>
                      <td className="p-2 ltr-box tabular-nums whitespace-nowrap text-[11px]">
                        <div>{formatMsToTimestamp(d.startMs)}</div>
                        <div className="text-slate-400">{formatMsToTimestamp(d.endMs)}</div>
                      </td>
                      <td className="p-2 font-medium whitespace-nowrap">{d.actor}</td>
                      <td className="p-2 whitespace-nowrap text-[#0f766e] dark:text-[#2dd4bf]">
                        {dubber?.name || d.dubberId}
                      </td>
                      <td className="p-2 leading-5">
                        <div>{d.cleanText}</div>
                        {d.errorMessage && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                            {d.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        {d.status === 'done' && (
                          <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> موفق
                          </span>
                        )}
                        {d.status === 'processing' && (
                          <span className="text-teal-600 dark:text-teal-300 inline-flex items-center gap-1">
                            <RotateCw className="w-3.5 h-3.5 animate-spin" /> پردازش
                          </span>
                        )}
                        {d.status === 'pending' && <span className="text-slate-400">در انتظار</span>}
                        {d.status === 'needs_regen' && (
                          <span className="text-amber-600 dark:text-amber-400">نیازمند تولید مجدد</span>
                        )}
                        {d.status === 'failed' && (
                          <span className="text-red-600 dark:text-red-400 inline-flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> ناموفق
                          </span>
                        )}
                      </td>
                      <td className="p-2" onClick={(e) => e.stopPropagation()}>
                        {d.audioUrl ? (
                          <button
                            type="button"
                            onClick={() => new Audio(d.audioUrl).play().catch(() => {})}
                            className="h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] hover:bg-[#0f766e] hover:text-white cursor-pointer"
                            title={d.outputFilename}
                          >
                            <Play className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Synchronized Mixed Dub Track Player (§22) */}
          {dubTrackUrl && (
            <div className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">پخش همگام ترک دوبله کامل (رنگی شدن خودکار دیالوگ فعال)</span>
                <a
                  href={dubTrackUrl}
                  download={`${projectName.trim() || 'project'}_dub.wav`}
                  className="text-[#0f766e] dark:text-[#2dd4bf] font-medium hover:underline inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود dub.wav</span>
                </a>
              </div>
              <audio
                ref={dubAudioRef}
                src={dubTrackUrl}
                controls
                onTimeUpdate={handleDubAudioTimeUpdate}
                onSeeked={handleDubAudioTimeUpdate}
                onEnded={() => setActivePlaybackRowId(null)}
                className="w-full h-9"
              />
            </div>
          )}
        </section>

        {/* Step 3: Actor Assignment Cards (3-Col Compact) + "ثبت پروژه" ONLY (§17) */}
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">انتساب اکتورهای زیرنویس به دوبلرهای کتابخانه ({actorGroups.length})</h3>
              <p className="text-xs text-slate-500">صدای پیش‌فرض فقط از بخش تنظیمات تعیین می‌شود؛ بدون حدس نام یا جنسیت.</p>
            </div>
            <button
              type="button"
              onClick={handleRegisterProject}
              className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>ثبت پروژه</span>
            </button>
          </div>

          {savedNotice && (
            <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200">
              {savedNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {actorGroups.map((grp) => {
              const assignedActor = actors.find((a) => a.id === grp.dubberId) || actors[0];
              return (
                <div
                  key={grp.actorName}
                  className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] flex items-center gap-2.5"
                >
                  {assignedActor && (
                    <ActorPortrait
                      actor={assignedActor}
                      slot={{
                        ...settings.imageSlots.actorAssign,
                        width: Math.min(54, settings.imageSlots.actorAssign.width),
                        height: Math.min(54, settings.imageSlots.actorAssign.height),
                      }}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-bold truncate">{grp.actorName}</span>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {grp.count} دیالوگ
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <select
                        value={grp.dubberId}
                        onChange={(e) => handleChangeActorDubber(grp.actorName, e.target.value)}
                        className="flex-1 min-w-0 h-8 px-2 rounded-lg text-xs bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
                      >
                        {actors.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.gender})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!assignedActor) return;
                          const s = synthesizeOfflineSpeechSegment(
                            `نمونه صدای ${assignedActor.name}`,
                            assignedActor,
                            assignedActor.defaultParams
                          );
                          new Audio(s.url).play().catch(() => {});
                        }}
                        className="h-8 w-8 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] flex items-center justify-center shrink-0 cursor-pointer"
                        title="پخش نمونه دوبلر"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Step 4: Independent Start Method Panel (§18) — STRICTLY ONE MAIN BUTTON */}
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <h3 className="text-sm font-bold">روش شروع دوبله</h3>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="runOrder"
                checked={runOrder === 'time'}
                onChange={() => setRunOrder('time')}
              />
              <span>به ترتیب زمان آغاز زیرنویس</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="runOrder"
                checked={runOrder === 'dubber'}
                onChange={() => setRunOrder('dubber')}
              />
              <span>به ترتیب دوبلرهای ثبت‌شده</span>
            </label>
          </div>

          {runOrder === 'dubber' && (
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-wrap gap-3 text-xs">
              {registeredDubberIds.map((dubId) => {
                const act = actors.find((a) => a.id === dubId);
                const checked = selectedDubberFilter.has(dubId);
                return (
                  <label key={dubId} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = new Set(selectedDubberFilter);
                        if (e.target.checked) next.add(dubId);
                        else next.delete(dubId);
                        setSelectedDubberFilter(next);
                      }}
                    />
                    <span>{act?.name || dubId}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-xs text-slate-600 dark:text-slate-300">
            محدوده اجرا: <strong>{targetSummary.explanation}</strong> · سقف هر دسته: <span className="tabular-nums">{settings.maxBatchSize}</span> · همزمانی GPU: <span className="tabular-nums">{settings.maxGpuWorkers}</span> · ترکیب خودکار فایل‌های آماده فعال است.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartDubbingClick}
                disabled={isRunning || dialogues.length === 0}
                className="h-9 px-5 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>شروع فرایند دوبله</span>
              </button>

              {isRunning && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      pausedRef.current = !pausedRef.current;
                      setIsPaused(pausedRef.current);
                    }}
                    className="h-9 px-3 rounded-lg text-xs font-medium bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>{isPaused ? 'ادامه' : 'مکث'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopRef.current = true;
                      pausedRef.current = false;
                    }}
                    className="h-9 px-3 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>توقف</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                triggerLocalOpenFolder(settings.localBackendUrl, `Output/${projectName.trim()}`)
              }
              className="h-9 px-3 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>باز کردن پوشه پروژه</span>
            </button>
          </div>
        </section>
      </div>

      {/* Right Column (4 cols): Live Project Dubbing Report (§19) */}
      <aside className="xl:col-span-4 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3.5 sticky top-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2a3c56] pb-2.5">
          <h3 className="text-sm font-bold">گزارش زنده پروژه دوبله</h3>
          <span className="text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf] tabular-nums">
            {stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0}%
          </span>
        </div>

        {/* Single Fillable Progress Bar (§19) */}
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#223249] overflow-hidden">
          <div
            className="h-full bg-[#0d9488] transition-all duration-150"
            style={{
              width: `${
                isRunning
                  ? progressPct
                  : stats.total > 0
                  ? Math.round((stats.done / stats.total) * 100)
                  : 0
              }%`,
            }}
          />
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">پروژه / زیرنویس</dt>
            <dd className="font-bold truncate mt-0.5">{projectName || '—'}</dd>
            <dd className="text-[11px] text-slate-400 ltr-box truncate">{subtitleFileName}</dd>
          </div>
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">مدت کل و گویندگان</dt>
            <dd className="font-bold ltr-box mt-0.5">{formatMsToTimestamp(stats.totalDurMs)}</dd>
            <dd className="text-[11px] text-slate-500">{actorGroups.length} اکتور · {registeredDubberIds.length} دوبلر</dd>
          </div>
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">کل / انجام‌شده</dt>
            <dd className="font-bold text-sm mt-0.5 text-emerald-600 dark:text-emerald-400">
              {stats.done} / {stats.total}
            </dd>
          </div>
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">باقی‌مانده / ناموفق</dt>
            <dd className="font-bold text-sm mt-0.5">
              {stats.remaining} <span className="text-slate-400">/</span>{' '}
              <span className="text-red-500">{stats.failed}</span>
            </dd>
          </div>
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">انتخاب‌شده / دسته</dt>
            <dd className="font-bold mt-0.5">{selectedIds.size} ردیف · دسته {currentBatchNum || 1}</dd>
          </div>
          <div className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
            <dt className="text-slate-500">زمان سپری‌شده / تخمین</dt>
            <dd className="font-bold mt-0.5">{elapsedSec}s / {etaSec}s</dd>
          </div>
        </dl>

        {/* Active File & Naming Pattern (§20) */}
        <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-xs space-y-1">
          <div className="text-slate-500">فایل و دوبلر جاری:</div>
          {currentDialogueObj ? (
            <>
              <div className="font-semibold">
                {currentDubberObj?.name || currentDialogueObj.dubberId} ({currentDialogueObj.actor})
              </div>
              <div className="ltr-box text-[11px] text-[#0f766e] dark:text-[#2dd4bf] truncate">
                {currentDialogueObj.outputFilename}
              </div>
            </>
          ) : (
            <div className="text-slate-500 ltr-box text-[11px]">
              HH-MM-SS-mmm - ActorName - ID.wav
            </div>
          )}
        </div>

        {/* Export & Folder Controls (§19 & §21) */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#2a3c56] text-xs">
          <button
            type="button"
            onClick={() => downloadProjectBundleZip(buildCurrentProjectObject())}
            className="w-full h-9 rounded-lg font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی کامل پروژه (ZIP شامل کلیپ‌ها، dub.wav و گزارش)</span>
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  exportDialoguesToASS(dialogues, projectName),
                  `${projectName.trim() || 'dub'}.ass`
                )
              }
              className="h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              خروجی ASS
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  exportDialoguesToSRT(dialogues),
                  `${projectName.trim() || 'dub'}.srt`
                )
              }
              className="h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              خروجی SRT
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  exportDialoguesToCSV(dialogues),
                  `${projectName.trim() || 'dub'}_report.csv`
                )
              }
              className="h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              گزارش CSV
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerLocalOpenFolder(settings.localBackendUrl, `Output/${projectName.trim()}`)
            }
            className="w-full h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>باز کردن پوشه در File Explorer</span>
          </button>
        </div>
      </aside>

      {/* Overwrite Confirmation Modal (§18) */}
      {overwriteConfirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold">تایید جایگزینی فایل‌های آماده</h3>
            <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
              از میان ردیف‌های انتخاب‌شده، <strong>{overwriteConfirm.count} دیالوگ</strong> قبلاً با موفقیت تولید شده‌اند. آیا مایل به تولید مجدد و جایگزینی آن‌ها هستید؟
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverwriteConfirm({ open: false, count: 0, targetIds: [] })}
                className="h-9 px-3.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  const ids = overwriteConfirm.targetIds;
                  setOverwriteConfirm({ open: false, count: 0, targetIds: [] });
                  executeDubbingPipeline(ids, true);
                }}
                className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white cursor-pointer"
              >
                بله، تولید مجدد و جایگزینی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
