import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  Film,
  FolderOpen,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BackendHealthInfo,
  DubbingProject,
  EmotionPreset,
  QueueJob,
  StudioLogEntry,
  StudioSettings,
  VoiceActor,
} from '../../types/studio';
import { formatMsToTimestamp } from '../../utils/subtitleEngine';
import { mixTimedDubTrack, synthesizeOfflineSpeechSegment } from '../../utils/audioEngine';
import { downloadProjectBundleZip } from '../../utils/windowsPackageGenerator';
import { triggerLocalOpenFolder } from '../../utils/localBackend';

/* ============================================================================
 * 1. Synchronized Video + Dubbing Player & Final Video Muxer (§32 & §33)
 * ==========================================================================*/
export const VideoSyncTab: React.FC<{
  activeProject: DubbingProject | null;
  actors: VoiceActor[];
  emotions: EmotionPreset[];
  settings: StudioSettings;
  onUpdateProject: (proj: DubbingProject) => void;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}> = ({ activeProject, actors, emotions, settings, onUpdateProject, onLog }) => {
  const [videoUrl, setVideoUrl] = useState<string | undefined>(activeProject?.videoObjectUrl);
  const [videoName, setVideoName] = useState<string>(activeProject?.videoFileName || 'film.mp4');
  const [musicUrl, setMusicUrl] = useState<string | undefined>(undefined);
  const [muteOriginal, setMuteOriginal] = useState(true);
  const [origVolume, setOrigVolume] = useState(0.25);
  const [dubVolume, setDubVolume] = useState(1.0);
  const [musicVolume, setMusicVolume] = useState(0.5);
  const [showSubtitleOverlay, setShowSubtitleOverlay] = useState(true);
  const [currentMs, setCurrentMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Quick inline edit for selected dialogue (§32)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDubberId, setEditDubberId] = useState('');
  const [editEmotionId, setEditEmotionId] = useState('neutral');

  // Final Video Export Options (§33)
  const [outContainer, setOutContainer] = useState<'mkv' | 'mp4'>('mkv');
  const [streamCopyVideo, setStreamCopyVideo] = useState(true);
  const [audioTrackMode, setAudioTrackMode] = useState<'replace' | 'add_second'>('add_second');
  const [audioCodec, setAudioCodec] = useState<'aac' | 'flac' | 'copy'>('aac');
  const [subMode, setSubMode] = useState<'soft' | 'hard' | 'none'>('soft');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dubRef = useRef<HTMLAudioElement | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);

  const dialogues = activeProject?.dialogues || [];
  const activeDialogue = useMemo(
    () => dialogues.find((d) => currentMs >= d.startMs && currentMs <= d.endMs) || null,
    [dialogues, currentMs]
  );

  const syncPlayPause = () => {
    const v = videoRef.current;
    const d = dubRef.current;
    const m = musicRef.current;
    if (isPlaying) {
      v?.pause();
      d?.pause();
      m?.pause();
      setIsPlaying(false);
    } else {
      if (v) {
        v.muted = muteOriginal;
        v.volume = origVolume;
        v.play().catch(() => {});
      }
      if (d) {
        d.volume = dubVolume;
        if (v) d.currentTime = v.currentTime;
        d.play().catch(() => {});
      }
      if (m) {
        m.volume = musicVolume;
        if (v) m.currentTime = v.currentTime;
        m.play().catch(() => {});
      }
      setIsPlaying(true);
    }
  };

  const seekAllToMs = (ms: number) => {
    const sec = ms / 1000;
    if (videoRef.current) videoRef.current.currentTime = sec;
    if (dubRef.current) dubRef.current.currentTime = sec;
    if (musicRef.current) musicRef.current.currentTime = sec;
    setCurrentMs(ms);
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setVideoUrl(url);
    setVideoName(f.name);
    if (activeProject) {
      onUpdateProject({ ...activeProject, videoFileName: f.name, videoObjectUrl: url });
    }
    e.target.value = '';
  };

  const handleRegenerateSingleLine = async () => {
    if (!activeProject || !editingId) return;
    const actor = actors.find((a) => a.id === editDubberId) || actors[0];
    const em = emotions.find((e) => e.id === editEmotionId) || emotions[0];
    const synth = synthesizeOfflineSpeechSegment(editText, actor, {
      ...actor.defaultParams,
      exaggeration: em.exaggeration,
      cfgWeight: em.cfgWeight,
      temperature: em.temperature,
      speed: em.speed,
      pitch: em.pitch,
      gain: em.gain,
    });

    const nextDialogues = activeProject.dialogues.map((d) =>
      d.id === editingId
        ? {
            ...d,
            cleanText: editText,
            dubberId: editDubberId,
            emotionId: editEmotionId,
            audioUrl: synth.url,
            rawDurationMs: synth.durationMs,
            status: 'done' as const,
            updatedAt: new Date().toLocaleTimeString('fa-IR'),
          }
        : d
    );
    const mixed = await mixTimedDubTrack(nextDialogues, settings.syncSpeedCap);
    onUpdateProject({ ...activeProject, dialogues: nextDialogues, dubTrackUrl: mixed.url });
    setEditingId(null);
    onLog('success', 'VideoSync', `دیالوگ ${editingId} اصلاح، بازتولید و در ترک دوبله جایگزین شد.`);
  };

  const ffmpegCommand = useMemo(() => {
    const proj = activeProject?.name || 'ProjectName';
    const vCodecFlag = streamCopyVideo ? '-c:v copy' : '-c:v libx264 -crf 18';
    const mapAudio =
      audioTrackMode === 'add_second'
        ? '-map 0:v:0 -map 1:a:0 -map 0:a:0?'
        : '-map 0:v:0 -map 1:a:0';
    const subFlag =
      subMode === 'soft'
        ? `-i "Projects/${proj}/Subtitles/${proj}.ass" -map 2:s:0 -c:s ass`
        : subMode === 'hard'
        ? `-vf "ass=Projects/${proj}/Subtitles/${proj}.ass"`
        : '';
    return `Tools\\FFmpeg\\bin\\ffmpeg.exe -i "Input/Video/${videoName}" -i "Output/${proj}/dub.wav" ${subFlag} ${mapAudio} ${vCodecFlag} -c:a ${audioCodec} -b:a 192k "Output/${proj}/final_video.${outContainer}"`.replace(
      /\s+/g,
      ' '
    );
  }, [activeProject?.name, videoName, streamCopyVideo, audioTrackMode, audioCodec, subMode, outContainer]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">پخش همزمان فیلم، دوبله و زیرنویس (آفلاین)</h2>
            <p className="text-xs text-slate-500">
              تنظیم مستقل صدای اصلی، ترک دوبله و موسیقی/افکت · رنگی شدن دیالوگ جاری و اصلاح فوری همان ردیف
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="h-9 px-3 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>ورود فایل فیلم (MP4/MKV/WebM)</span>
              <input type="file" accept="video/*,.mkv" onChange={handleVideoUpload} className="hidden" />
            </label>
            <label className="h-9 px-3 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>ترک موسیقی/افکت (M&E)</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setMusicUrl(URL.createObjectURL(f));
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Video Monitor + Controls */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
              {videoUrl ? (
                <video
                  ref={videoRef}
                  src={videoUrl}
                  muted={muteOriginal}
                  onTimeUpdate={() => {
                    if (videoRef.current) setCurrentMs(videoRef.current.currentTime * 1000);
                  }}
                  onPlay={() => {
                    if (dubRef.current && videoRef.current) {
                      dubRef.current.currentTime = videoRef.current.currentTime;
                      dubRef.current.play().catch(() => {});
                    }
                    setIsPlaying(true);
                  }}
                  onPause={() => {
                    dubRef.current?.pause();
                    musicRef.current?.pause();
                    setIsPlaying(false);
                  }}
                  controls
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-slate-400 p-6 space-y-2">
                  <Film className="w-10 h-10 mx-auto opacity-50" />
                  <p className="text-xs">
                    فایل ویدیوی خود را وارد کنید یا مستقیم ترک دوبله پروژه جاری را پخش نمایید.
                  </p>
                </div>
              )}

              {showSubtitleOverlay && activeDialogue && (
                <div className="absolute bottom-10 inset-x-4 text-center pointer-events-none">
                  <span className="inline-block px-3.5 py-1.5 rounded-lg bg-black/75 text-white text-sm font-semibold leading-6 shadow">
                    {activeDialogue.cleanText}
                  </span>
                </div>
              )}
            </div>

            {/* Hidden synced audio elements */}
            {activeProject?.dubTrackUrl && (
              <audio
                ref={dubRef}
                src={activeProject.dubTrackUrl}
                onTimeUpdate={() => {
                  if (!videoUrl && dubRef.current) setCurrentMs(dubRef.current.currentTime * 1000);
                }}
                className="hidden"
              />
            )}
            {musicUrl && <audio ref={musicRef} src={musicUrl} className="hidden" />}

            {/* Transport & Track Volume Mixers */}
            <div className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={syncPlayPause}
                  className="h-9 px-4 rounded-lg font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'مکث همزمان' : 'پخش همزمان'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muteOriginal;
                    setMuteOriginal(next);
                    if (videoRef.current) videoRef.current.muted = next;
                  }}
                  className="h-9 px-3 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
                >
                  {muteOriginal ? <VolumeX className="w-3.5 h-3.5 text-red-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-500" />}
                  <span>صدای اصلی: {muteOriginal ? 'خاموش' : 'روشن'}</span>
                </button>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={showSubtitleOverlay} onChange={(e) => setShowSubtitleOverlay(e.target.checked)} />
                  <span>زیرنویس روی فیلم</span>
                </label>
              </div>
              <span className="ltr-box tabular-nums font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                {formatMsToTimestamp(currentMs)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <label className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-1">
                <div className="flex justify-between"><span>بلندی دوبله</span><span className="tabular-nums">{Math.round(dubVolume * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={dubVolume} onChange={(e) => { const v = parseFloat(e.target.value); setDubVolume(v); if (dubRef.current) dubRef.current.volume = v; }} className="w-full" />
              </label>
              <label className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-1">
                <div className="flex justify-between"><span>بلندی صدای اصلی</span><span className="tabular-nums">{Math.round(origVolume * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={origVolume} onChange={(e) => { const v = parseFloat(e.target.value); setOrigVolume(v); if (videoRef.current) videoRef.current.volume = v; }} className="w-full" />
              </label>
              <label className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-1">
                <div className="flex justify-between"><span>بلندی موسیقی/افکت</span><span className="tabular-nums">{Math.round(musicVolume * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={musicVolume} onChange={(e) => { const v = parseFloat(e.target.value); setMusicVolume(v); if (musicRef.current) musicRef.current.volume = v; }} className="w-full" />
              </label>
            </div>
          </div>

          {/* Synchronized Timeline Dialogues & Quick Inline Fix (§32) */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-sm font-bold">تایم‌لاین دیالوگ‌ها (کلیک = Seek · دکمه ویرایش = بازتولید فوری)</h3>
            <div className="max-h-[340px] overflow-y-auto space-y-1.5 pl-1">
              {dialogues.map((d) => {
                const isActive = activeDialogue?.id === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={() => seekAllToMs(d.startMs)}
                    className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-[#0d9488]'
                        : 'bg-[#f1f5f9] dark:bg-[#223249] border-transparent hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="ltr-box tabular-nums text-[11px] text-slate-500">
                        {formatMsToTimestamp(d.startMs)} – {formatMsToTimestamp(d.endMs)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#0f766e] dark:text-[#2dd4bf]">{d.actor}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(d.id);
                            setEditText(d.cleanText);
                            setEditDubberId(d.dubberId);
                            setEditEmotionId(d.emotionId);
                          }}
                          className="text-[11px] underline text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          اصلاح
                        </button>
                      </div>
                    </div>
                    <div className="mt-1 leading-5">{d.cleanText}</div>
                  </div>
                );
              })}
            </div>

            {editingId && (
              <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2 text-xs">
                <div className="font-bold">اصلاح و بازتولید فوری دیالوگ #{editingId}</div>
                <textarea
                  rows={2}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full p-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select value={editDubberId} onChange={(e) => setEditDubberId(e.target.value)} className="h-8 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]">
                    {actors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <select value={editEmotionId} onChange={(e) => setEditEmotionId(e.target.value)} className="h-8 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]">
                    {emotions.map((em) => <option key={em.id} value={em.id}>{em.emoji} {em.labelFa}</option>)}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEditingId(null)} className="h-8 px-3 rounded bg-white dark:bg-[#172336] cursor-pointer">انصراف</button>
                  <button type="button" onClick={handleRegenerateSingleLine} className="h-8 px-3 rounded bg-[#0f766e] text-white inline-flex items-center gap-1 cursor-pointer">
                    <RefreshCw className="w-3 h-3" /> بازتولید و بروزرسانی
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 33: Final Dubbed Video Generation (FFmpeg Stream Copy & Subtitle Muxing) */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <h3 className="text-sm font-bold">تولید فیلم دوبله‌شده نهایی (FFmpeg MKV / MP4 — فایل اصلی دست‌نخورده)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">فرمت نهایی</span>
            <select value={outContainer} onChange={(e) => setOutContainer(e.target.value as 'mkv' | 'mp4')} className="w-full h-9 px-2 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="mkv">MKV (پیشنهادی چندزبانه)</option>
              <option value="mp4">MP4 (سازگاری حداکثری)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">حالت ترک صوتی</span>
            <select value={audioTrackMode} onChange={(e) => setAudioTrackMode(e.target.value as 'replace' | 'add_second')} className="w-full h-9 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="add_second">افزودن دوبله + حفظ ترک اصلی (دوزبانه)</option>
              <option value="replace">جایگزینی کامل با ترک دوبله</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">کدک صوتی</span>
            <select value={audioCodec} onChange={(e) => setAudioCodec(e.target.value as 'aac' | 'flac' | 'copy')} className="w-full h-9 px-2 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="aac">AAC 192kbps</option>
              <option value="flac">FLAC Lossless</option>
              <option value="copy">Stream Copy</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">زیرنویس فارسی</span>
            <select value={subMode} onChange={(e) => setSubMode(e.target.value as 'soft' | 'hard' | 'none')} className="w-full h-9 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]">
              <option value="soft">Soft Subtitle (قابل روشن/خاموش)</option>
              <option value="hard">Hardsub (چسبیده به تصویر)</option>
              <option value="none">بدون زیرنویس</option>
            </select>
          </label>
          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={streamCopyVideo} onChange={(e) => setStreamCopyVideo(e.target.checked)} />
              <span>Stream Copy تصویر (بدون افت کیفیت)</span>
            </label>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-900 text-teal-300 text-xs ltr-box overflow-x-auto flex items-center justify-between gap-3">
          <code className="whitespace-nowrap">{ffmpegCommand}</code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(ffmpegCommand).catch(() => {});
              setCopiedCmd(true);
              setTimeout(() => setCopiedCmd(false), 2000);
            }}
            className="h-7 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-white shrink-0 inline-flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            <span>{copiedCmd ? 'کپی شد' : 'کپی دستور FFmpeg'}</span>
          </button>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * 2. Projects Manager Tab (§34)
 * ==========================================================================*/
export const ProjectsTab: React.FC<{
  projects: DubbingProject[];
  activeProjectId: string | null;
  settings: StudioSettings;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onArchiveProject: (id: string) => void;
  onImportProjectJson: (proj: DubbingProject) => void;
}> = ({
  projects,
  activeProjectId,
  settings,
  onOpenProject,
  onDeleteProject,
  onRenameProject,
  onArchiveProject,
  onImportProjectJson,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text()) as DubbingProject;
      if (parsed && parsed.name && Array.isArray(parsed.dialogues)) {
        onImportProjectJson({ ...parsed, id: `proj_imp_${Date.now()}` });
      }
    } catch {
      // ignore malformed
    }
    e.target.value = '';
  };

  return (
    <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">مدیریت پروژه‌های دوبله ({projects.length})</h2>
          <p className="text-xs text-slate-500">
            بازیابی کامل پروژه‌ها پس از بستن برنامه، ادامه پروژه‌های ناقص، پشتیبان‌گیری ZIP، آرشیو و انتقال
          </p>
        </div>
        <label className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] text-white inline-flex items-center gap-1.5 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>بازیابی / ورود پروژه (JSON)</span>
          <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
        </label>
      </div>

      {projects.length === 0 ? (
        <div className="p-8 text-center rounded-xl bg-[#f1f5f9] dark:bg-[#223249] text-xs text-slate-500">
          هنوز پروژه‌ای ثبت نشده است. در تب «دوبله فارسی چندگوینده» دکمه «ثبت پروژه» را بزنید.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projects.map((p) => {
            const total = p.dialogues.length;
            const done = p.dialogues.filter((d) => d.status === 'done').length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const isCurrent = p.id === activeProjectId;
            return (
              <div
                key={p.id}
                className={`p-4 rounded-xl border space-y-3 ${
                  isCurrent
                    ? 'border-[#0d9488] bg-teal-50/40 dark:bg-teal-950/20'
                    : 'border-slate-200 dark:border-[#2a3c56] bg-[#f1f5f9]/60 dark:bg-[#223249]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {renamingId === p.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          className="h-8 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (renameVal.trim()) onRenameProject(p.id, renameVal.trim());
                            setRenamingId(null);
                          }}
                          className="h-8 px-2.5 rounded bg-[#0f766e] text-white text-xs cursor-pointer"
                        >
                          ذخیره
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-sm font-bold truncate">{p.name}</h3>
                    )}
                    <div className="text-[11px] text-slate-500 ltr-box mt-0.5 truncate">
                      {p.subtitleFileName} · {p.subtitleFormat} · {Object.keys(p.actorMapping).length} اکتور
                    </div>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#0f766e] dark:text-[#2dd4bf]">
                    {pct}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-200 dark:bg-[#172336] overflow-hidden">
                  <div className="h-full bg-[#0d9488]" style={{ width: `${pct}%` }} />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>{done} از {total} دیالوگ تکمیل شده</span>
                  <span>بروزرسانی: {p.updatedAt} {p.status === 'archived' ? '· آرشیوشده' : ''}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="h-8 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white font-medium cursor-pointer"
                  >
                    {pct < 100 && done > 0 ? 'ادامه پروژه ناقص' : 'باز کردن'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadProjectBundleZip(p)}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> پشتیبان ZIP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(p.id);
                      setRenameVal(p.name);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] cursor-pointer"
                  >
                    تغییر نام
                  </button>
                  <button
                    type="button"
                    onClick={() => onArchiveProject(p.id)}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" /> آرشیو
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerLocalOpenFolder(settings.localBackendUrl, `Projects/${p.name}`)}
                    className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] cursor-pointer"
                    title="باز کردن پوشه"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p.id)}
                    className="h-8 px-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    title="حذف پروژه"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-5 space-y-4 shadow-xl">
            <h3 className="text-base font-bold">تایید حذف پروژه</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              آیا از حذف این پروژه مطمئن هستید؟ پیشنهاد می‌شود پیش از حذف، پشتیبان ZIP تهیه کنید.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">انصراف</button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProject(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="h-8 px-3.5 rounded-lg bg-red-600 text-white cursor-pointer"
              >
                حذف قطعی
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

/* ============================================================================
 * 3. Queue, Hardware Resources & Structured Logs Tab (§23 & §39)
 * ==========================================================================*/
export const QueueAndLogsTab: React.FC<{
  settings: StudioSettings;
  onUpdateSettings: (next: StudioSettings) => void;
  health: BackendHealthInfo;
  jobs: QueueJob[];
  logs: StudioLogEntry[];
  onClearLogs: () => void;
}> = ({ settings, onUpdateSettings, health, jobs, logs, onClearLogs }) => {
  const [levelFilter, setLevelFilter] = useState<'all' | StudioLogEntry['level']>('all');

  const filteredLogs = useMemo(
    () => (levelFilter === 'all' ? logs : logs.filter((l) => l.level === levelFilter)),
    [logs, levelFilter]
  );

  const exportLogs = (format: 'json' | 'csv' | 'txt') => {
    let content = '';
    if (format === 'json') {
      content = JSON.stringify(logs, null, 2);
    } else if (format === 'csv') {
      content =
        '\uFEFFTimestamp,Level,Operation,Model,Project,Message\n' +
        logs
          .map(
            (l) =>
              `"${l.timestamp}","${l.level}","${l.operation}","${l.model}","${l.project || ''}","${l.message.replace(/"/g, '""')}"`
          )
          .join('\n');
    } else {
      content = logs
        .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.operation}] (${l.model}) ${l.message}`)
        .join('\n');
    }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `doble_logs.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <h2 className="text-base font-bold">مدیریت صف، قفل مرکزی GPU و منابع سخت‌افزاری</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-1">
            <span className="font-semibold">Max Batch Size (تعداد دیالوگ در هر دسته)</span>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.maxBatchSize}
              onChange={(e) =>
                onUpdateSettings({ ...settings, maxBatchSize: Math.max(1, parseInt(e.target.value, 10) || 10) })
              }
              className="w-full h-8 px-2.5 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] ltr-box tabular-nums"
            />
            <span className="text-[11px] text-slate-500 block">۱۰ دیالوگ در دسته ≠ ۱۰ پردازش موازی</span>
          </label>

          <label className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-1">
            <span className="font-semibold">Max GPU Workers (پردازش همزمان GPU)</span>
            <input
              type="number"
              min={1}
              max={4}
              value={settings.maxGpuWorkers}
              onChange={(e) =>
                onUpdateSettings({ ...settings, maxGpuWorkers: Math.max(1, parseInt(e.target.value, 10) || 1) })
              }
              className="w-full h-8 px-2.5 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] ltr-box tabular-nums"
            />
            <span className="text-[11px] text-slate-500 block">قفل مرکزی روی ۱ جهت جلوگیری از CUDA OOM</span>
          </label>

          <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex flex-col justify-between">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoContinueBatches}
                onChange={(e) => onUpdateSettings({ ...settings, autoContinueBatches: e.target.checked })}
              />
              <span>ادامه خودکار پس از ذخیره هر دسته</span>
            </label>
            <div className="text-[11px] text-slate-500 mt-2">
              وضعیت قفل مرکزی GPU: <strong>{health.gpuLockOwner || 'آزاد'}</strong> · صف: {jobs.length} مورد
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <h3 className="text-sm font-bold">گزارش‌های ثبت‌شده سامانه ({filteredLogs.length})</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | StudioLogEntry['level'])}
              className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
            >
              <option value="all">همه سطوح</option>
              <option value="success">موفق</option>
              <option value="info">اطلاعات</option>
              <option value="warning">هشدار</option>
              <option value="error">خطا</option>
            </select>
            <button type="button" onClick={() => exportLogs('json')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">خروجی JSON</button>
            <button type="button" onClick={() => exportLogs('csv')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">خروجی CSV</button>
            <button type="button" onClick={() => exportLogs('txt')} className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">خروجی TXT</button>
            <button type="button" onClick={onClearLogs} className="h-8 px-2.5 rounded-lg text-red-600 bg-red-50 dark:bg-red-950/30 cursor-pointer">پاکسازی</button>
          </div>
        </div>

        <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-200 dark:divide-[#2a3c56] text-xs">
          {filteredLogs.length === 0 ? (
            <div className="p-6 text-center text-slate-500">گزارشی ثبت نشده است.</div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap items-baseline justify-between gap-2">
                <div className="space-y-0.5">
                  <span
                    className={`font-bold ml-2 ${
                      log.level === 'error'
                        ? 'text-red-600 dark:text-red-400'
                        : log.level === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : log.level === 'success'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[#0f766e] dark:text-[#2dd4bf]'
                    }`}
                  >
                    [{log.operation}]
                  </span>
                  <span>{log.message}</span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {log.model} · {log.timestamp}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
