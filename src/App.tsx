import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  BookOpen,
  Cpu,
  Film,
  FolderKanban,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Menu,
  Mic,
  Moon,
  Scissors,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import {
  AIModelEntry,
  BackendHealthInfo,
  DubbingProject,
  DubDialogue,
  HumanSoundEffect,
  QueueJob,
  StudioLogEntry,
  StudioSettings,
  TabId,
  TTSParams,
  VoiceActor,
} from './types/studio';
import {
  DEFAULT_AI_MODELS,
  DEFAULT_EMOTION_PRESETS,
  DEFAULT_SETTINGS,
  DEFAULT_SOUND_EFFECTS,
  DEFAULT_TTS_PARAMS,
  DEFAULT_VOICE_ACTORS,
} from './data/studioDefaults';
import { DEFAULT_OFFLINE_HEALTH, probeLocalWindowsBackend, scanLocalModels } from './utils/localBackend';
import { downloadWindowsOfflineStudioZip } from './utils/windowsPackageGenerator';
import { StudioBanner, StudioLogo } from './components/BrandVisuals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { DashboardTab } from './components/tabs/DashboardTab';
import { TTSTab } from './components/tabs/TTSTab';
import { VoiceLibraryTab } from './components/tabs/VoiceLibraryTab';
import { EmotionDirectorTab } from './components/tabs/EmotionDirectorTab';
import { DubbingTab } from './components/tabs/DubbingTab';
import {
  DiarizationTab,
  NoiseReductionTab,
  SeparationTab,
  SERTab,
  STTTab,
  VoiceConversionTab,
} from './components/tabs/AudioToolsTabs';
import { MixingTab } from './components/tabs/MixingTab';
import {
  ProjectsTab,
  QueueAndLogsTab,
  VideoSyncTab,
} from './components/tabs/VideoAndProjectsTabs';
import { ModelsTab } from './components/tabs/ModelsTab';
import { HelpTab, SettingsTab } from './components/tabs/SettingsAndHelpTabs';

const STORAGE_KEYS = {
  settings: 'doble_studio_settings_v2',
  actors: 'doble_studio_actors_v2',
  effects: 'doble_studio_sfx_v2',
  models: 'doble_studio_models_v2',
  projects: 'doble_studio_projects_v2',
  logs: 'doble_studio_logs_v2',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'اصلی' | 'هوش مصنوعی' | 'تدوین و فیلم' | 'سیستم';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard, group: 'اصلی' },
  { id: 'tts', label: 'تولید گفتار و کلون صدا', icon: Mic, group: 'اصلی' },
  { id: 'dubbing', label: 'دوبله فارسی چندگوینده', icon: Film, group: 'اصلی' },
  { id: 'library', label: 'کتابخانه دوبلرها', icon: Users, group: 'اصلی' },
  { id: 'emotions', label: 'کارگردانی احساسات', icon: Sparkles, group: 'اصلی' },

  { id: 'voice_conversion', label: 'تبدیل صدا و تغییر لحن', icon: Wand2, group: 'هوش مصنوعی' },
  { id: 'stt', label: 'صوت به متن و زیرنویس', icon: BookOpen, group: 'هوش مصنوعی' },
  { id: 'diarization', label: 'تشخیص خودکار گویندگان', icon: AudioWaveform, group: 'هوش مصنوعی' },
  { id: 'ser', label: 'تحلیل احساس صوت', icon: Activity, group: 'هوش مصنوعی' },
  { id: 'noise_reduction', label: 'حذف نویز هوشمند', icon: Scissors, group: 'هوش مصنوعی' },
  { id: 'separation', label: 'جداسازی صدای فیلم', icon: Layers, group: 'هوش مصنوعی' },

  { id: 'mixing', label: 'میکس و مسترینگ', icon: Sliders, group: 'تدوین و فیلم' },
  { id: 'video_sync', label: 'پخش فیلم و تولید نهایی', icon: Video, group: 'تدوین و فیلم' },
  { id: 'projects', label: 'مدیریت پروژه‌ها', icon: FolderKanban, group: 'تدوین و فیلم' },

  { id: 'models', label: 'مدیریت مدل‌های AI', icon: Cpu, group: 'سیستم' },
  { id: 'queue_logs', label: 'صف پردازش و گزارش‌ها', icon: Activity, group: 'سیستم' },
  { id: 'settings', label: 'تنظیمات و برندینگ', icon: Settings, group: 'سیستم' },
  { id: 'help', label: 'راهنمای فارسی و خطاها', icon: HelpCircle, group: 'سیستم' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<StudioSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<StudioSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [actors, setActors] = useState<VoiceActor[]>(() =>
    loadJson<VoiceActor[]>(STORAGE_KEYS.actors, DEFAULT_VOICE_ACTORS)
  );
  const [soundEffects, setSoundEffects] = useState<HumanSoundEffect[]>(() =>
    loadJson<HumanSoundEffect[]>(STORAGE_KEYS.effects, DEFAULT_SOUND_EFFECTS)
  );
  const [models, setModels] = useState<AIModelEntry[]>(() =>
    loadJson<AIModelEntry[]>(STORAGE_KEYS.models, DEFAULT_AI_MODELS)
  );
  const [projects, setProjects] = useState<DubbingProject[]>(() =>
    loadJson<DubbingProject[]>(STORAGE_KEYS.projects, [])
  );
  const [logs, setLogs] = useState<StudioLogEntry[]>(() =>
    loadJson<StudioLogEntry[]>(STORAGE_KEYS.logs, [
      {
        id: 'log_init',
        timestamp: new Date().toLocaleTimeString('fa-IR'),
        level: 'info',
        operation: 'System',
        model: 'Doble Studio v2.5',
        message: 'سامانه دوبله فارسی در حالت محلی و آماده اجرای آفلاین راه‌اندازی شد.',
      },
    ])
  );

  const [activeProjectId, setActiveProjectId] = useState<string | null>(
    () => loadJson<DubbingProject[]>(STORAGE_KEYS.projects, [])[0]?.id || null
  );
  const [ttsParams, setTtsParams] = useState<TTSParams>({ ...DEFAULT_TTS_PARAMS });
  const [jobs] = useState<QueueJob[]>([]);
  const [health, setHealth] = useState<BackendHealthInfo>(DEFAULT_OFFLINE_HEALTH);
  const [isProbing, setIsProbing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3600);
  };

  // Sync dark mode class & root font size
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.style.setProperty(
      '--studio-font-size',
      `${settings.ui.fontSizePx || 14}px`
    );
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.actors, JSON.stringify(actors));
    } catch {
      // ignore
    }
  }, [actors]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.effects, JSON.stringify(soundEffects));
    } catch {
      // ignore
    }
  }, [soundEffects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.models, JSON.stringify(models));
    } catch {
      // ignore
    }
  }, [models]);

  useEffect(() => {
    try {
      // Strip transient blob: URLs before persisting to localStorage
      const serializable = projects.map((p) => ({
        ...p,
        dubTrackUrl: undefined,
        videoObjectUrl: undefined,
        dialogues: p.dialogues.map((d) => ({ ...d, audioUrl: undefined })),
      }));
      localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(serializable));
    } catch {
      // ignore
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs.slice(0, 120)));
    } catch {
      // ignore
    }
  }, [logs]);

  const handleRefreshHealth = async () => {
    setIsProbing(true);
    const info = await probeLocalWindowsBackend(settings.localBackendUrl);
    setHealth(info);
    if (info.connected) {
      const scanned = await scanLocalModels(settings.localBackendUrl);
      if (scanned) {
        setModels((prev) =>
          prev.map((m) => {
            const found = scanned.find((s) => s.id === m.id);
            if (!found) return m;
            return {
              ...m,
              status: found.installed ? 'installed' : 'not_installed',
              downloadProgress: found.installed ? 100 : 0,
              healthMessage: found.installed
                ? `نصب‌شده و سالم در مسیر محلی (${found.size_mb} MB · ${found.file_count} فایل)`
                : found.size_mb > 0
                ? `ناقص: فایل‌های ${found.missing_files.join(', ')} یافت نشد`
                : 'فایل‌های مدل در مسیر محلی یافت نشد',
            };
          })
        );
      }
    }
    setIsProbing(false);
  };

  useEffect(() => {
    handleRefreshHealth();
  }, [settings.localBackendUrl]);

  const appendLog = (
    level: StudioLogEntry['level'],
    operation: string,
    message: string,
    model = 'Doble Core',
    extra?: { project?: string; dubber?: string; dialogueId?: string }
  ) => {
    const entry: StudioLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('fa-IR'),
      level,
      operation,
      model,
      message,
      project: extra?.project,
      dubber: extra?.dubber,
      dialogueId: extra?.dialogueId,
    };
    setLogs((prev) => [entry, ...prev].slice(0, 150));
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const handleSaveProject = (proj: DubbingProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === proj.id);
      if (exists) return prev.map((p) => (p.id === proj.id ? proj : p));
      return [proj, ...prev];
    });
    setActiveProjectId(proj.id);
  };

  const handleTransferToDubbing = (dialogues: DubDialogue[], fileName: string) => {
    const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_\u0600-\u06FF-]/g, '_') || 'Extracted_Project';
    const mapping: Record<string, string> = {};
    for (const d of dialogues) {
      if (!mapping[d.actor]) mapping[d.actor] = d.dubberId || settings.defaultVoiceId;
    }
    const newProj: DubbingProject = {
      id: `proj_stt_${Date.now()}`,
      name: cleanName,
      subtitleFileName: fileName,
      subtitleFormat: 'ASS',
      createdAt: new Date().toLocaleDateString('fa-IR'),
      updatedAt: new Date().toLocaleTimeString('fa-IR'),
      status: 'ready',
      dialogues,
      actorMapping: mapping,
    };
    handleSaveProject(newProj);
    setActiveTab('dubbing');
    showToast(`پروژه «${cleanName}» با ${dialogues.length} دیالوگ به بخش دوبله منتقل شد.`);
  };

  const handleDownloadWindowsZip = async () => {
    showToast('در حال ساخت بسته آفلاین ویندوز (ZIP)...');
    await downloadWindowsOfflineStudioZip(settings, models, actors, projects);
    appendLog('success', 'WindowsPackage', 'بسته کامل آفلاین ویندوز Doble_Windows_Offline_Studio_v2.5.zip دانلود شد.');
    showToast('بسته آفلاین ویندوز دانلود شد.');
  };

  const handleExportFullBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '2.5.0',
      settings,
      actors,
      soundEffects,
      models,
      projects,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Doble_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('فایل پشتیبان کامل استودیو دانلود شد.');
  };

  const handleImportFullBackup = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      if (Array.isArray(data.actors)) setActors(data.actors);
      if (Array.isArray(data.soundEffects)) setSoundEffects(data.soundEffects);
      if (Array.isArray(data.models)) setModels(data.models);
      if (Array.isArray(data.projects)) setProjects(data.projects);
      appendLog('success', 'Restore', `بازیابی کامل پشتیبان از فایل ${file.name} انجام شد.`);
      showToast('پشتیبان با موفقیت بازیابی شد.');
    } catch {
      appendLog('error', 'Restore', 'ساختار فایل پشتیبان نامعتبر است.');
      showToast('خطا در خواندن فایل پشتیبان.');
    }
  };

  const navGroups: NavItem['group'][] = ['اصلی', 'هوش مصنوعی', 'تدوین و فیلم', 'سیستم'];

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#edf2f7] dark:bg-[#0b1423] text-[#334155] dark:text-[#e2e8f0] flex flex-col"
    >
      {/* Top Studio Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#172336]/95 backdrop-blur border-b border-slate-200 dark:border-[#2a3c56]">
        <div
          className="mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-4"
          style={{ width: `${Math.min(100, Math.max(85, settings.ui.containerWidthPct))}%` }}
        >
          {/* Brand Zone */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden h-9 w-9 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="منو"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <StudioLogo branding={settings.branding} slot={settings.imageSlots.logo} sizePx={36} />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                {settings.branding.appName} — {settings.branding.slogan}
              </div>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  theme: prev.theme === 'dark' ? 'light' : 'dark',
                }))
              }
              className="h-9 px-3 rounded-lg text-xs font-medium bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] hover:border-[#0d9488] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="تغییر تم روشن و تاریک"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">تم روشن</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">تم تاریک</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered ~96% Container */}
      <div
        className="mx-auto px-3 sm:px-4 py-4 flex-1 space-y-4"
        style={{ width: `${Math.min(100, Math.max(85, settings.ui.containerWidthPct))}%` }}
      >
        {/* Independent Top Branding Banner (§36) */}
        <StudioBanner branding={settings.branding} slot={settings.imageSlots.banner} />

        {/* Workspace Layout: RTL Navigation Sidebar + Active Tab Canvas */}
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          {/* Desktop & Mobile Collapsible Navigation Sidebar */}
          <nav
            aria-label="منوهای اصلی سامانه"
            className={`${
              mobileMenuOpen ? 'block' : 'hidden'
            } lg:block w-full lg:w-[248px] shrink-0 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-2.5 space-y-3 lg:sticky lg:top-[72px]`}
          >
            {navGroups.map((group) => (
              <div key={group} className="space-y-1">
                <div className="px-2.5 pt-1 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                  {group}
                </div>
                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full h-9 px-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors text-right whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#0f766e] text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-[#f1f5f9] dark:hover:bg-[#223249]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#0d9488]'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Active Tab Content Viewport */}
          <main className="flex-1 min-w-0 w-full">
            {activeTab === 'dashboard' && (
              <DashboardTab
                health={health}
                isProbing={isProbing}
                onRefreshHealth={handleRefreshHealth}
                models={models}
                actors={actors}
                projects={projects}
                jobs={jobs}
                logs={logs}
                settings={settings}
                onNavigate={setActiveTab}
                onOpenProject={(id) => {
                  setActiveProjectId(id);
                  setActiveTab('dubbing');
                }}
                onDownloadWindowsZip={handleDownloadWindowsZip}
              />
            )}

            {activeTab === 'tts' && (
              <TTSTab
                actors={actors}
                soundEffects={soundEffects}
                onUpdateSoundEffects={setSoundEffects}
                emotions={DEFAULT_EMOTION_PRESETS}
                params={ttsParams}
                onChangeParams={setTtsParams}
                settings={settings}
                backendConnected={health.connected}
                onLog={appendLog}
              />
            )}

            {activeTab === 'dubbing' && (
              <DubbingTab
                actors={actors}
                emotions={DEFAULT_EMOTION_PRESETS}
                settings={settings}
                activeProject={activeProject}
                onSaveProject={handleSaveProject}
                onLog={appendLog}
              />
            )}

            {activeTab === 'library' && (
              <VoiceLibraryTab
                actors={actors}
                onChangeActors={setActors}
                settings={settings}
                onLog={appendLog}
              />
            )}

            {activeTab === 'emotions' && (
              <EmotionDirectorTab
                emotions={DEFAULT_EMOTION_PRESETS}
                actors={actors}
                currentParams={ttsParams}
                onApplyToTTS={(nextParams, label) => {
                  setTtsParams(nextParams);
                  setActiveTab('tts');
                  showToast(`تنظیمات احساس «${label}» به صفحه تولید گفتار اعمال شد.`);
                }}
              />
            )}

            {activeTab === 'voice_conversion' && (
              <VoiceConversionTab
                actors={actors}
                vcModel={models.find((m) => m.id === 'chatterbox_vc')}
                onLog={appendLog}
              />
            )}

            {activeTab === 'stt' && (
              <STTTab
                settings={settings}
                onTransferToDubbing={handleTransferToDubbing}
                onLog={appendLog}
              />
            )}

            {activeTab === 'diarization' && (
              <DiarizationTab
                settings={settings}
                onTransferToDubbing={handleTransferToDubbing}
                onLog={appendLog}
              />
            )}

            {activeTab === 'ser' && <SERTab onLog={appendLog} />}

            {activeTab === 'noise_reduction' && <NoiseReductionTab onLog={appendLog} />}

            {activeTab === 'separation' && <SeparationTab onLog={appendLog} />}

            {activeTab === 'mixing' && (
              <MixingTab activeProject={activeProject} onLog={appendLog} />
            )}

            {activeTab === 'video_sync' && (
              <VideoSyncTab
                activeProject={activeProject}
                actors={actors}
                emotions={DEFAULT_EMOTION_PRESETS}
                settings={settings}
                onUpdateProject={handleSaveProject}
                onLog={appendLog}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsTab
                projects={projects}
                activeProjectId={activeProjectId}
                settings={settings}
                onOpenProject={(id) => {
                  setActiveProjectId(id);
                  setActiveTab('dubbing');
                }}
                onDeleteProject={(id) => {
                  setProjects((prev) => prev.filter((p) => p.id !== id));
                  if (activeProjectId === id) setActiveProjectId(null);
                  appendLog('warning', 'Projects', 'یک پروژه از فهرست حذف شد.');
                }}
                onRenameProject={(id, newName) => {
                  setProjects((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, name: newName } : p))
                  );
                }}
                onArchiveProject={(id) => {
                  setProjects((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, status: 'archived' } : p))
                  );
                }}
                onImportProjectJson={(proj) => {
                  handleSaveProject(proj);
                  showToast(`پروژه «${proj.name}» بازیابی شد.`);
                }}
              />
            )}

            {activeTab === 'models' && (
              <ModelsTab
                models={models}
                onChangeModels={setModels}
                settings={settings}
                onUpdateSettings={setSettings}
                backendConnected={health.connected}
                onLog={appendLog}
              />
            )}

            {activeTab === 'queue_logs' && (
              <QueueAndLogsTab
                settings={settings}
                onUpdateSettings={setSettings}
                health={health}
                jobs={jobs}
                logs={logs}
                onClearLogs={() => setLogs([])}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsTab
                settings={settings}
                actors={actors}
                onChangeSettings={setSettings}
                onDownloadWindowsZip={handleDownloadWindowsZip}
                onExportFullBackup={handleExportFullBackup}
                onImportFullBackup={handleImportFullBackup}
              />
            )}

            {activeTab === 'help' && <HelpTab />}
          </main>
        </div>
      </div>

      {/* Quiet Branding Footer (§36) */}
      <footer className="mt-8 border-t border-slate-200 dark:border-[#2a3c56] bg-white/70 dark:bg-[#172336]/70 py-3">
        <div
          className="mx-auto px-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400"
          style={{ width: `${Math.min(100, Math.max(85, settings.ui.containerWidthPct))}%` }}
        >
          <span>{settings.branding.footerText}</span>
          <span>{settings.branding.copyright}</span>
        </div>
      </footer>

      {/* Non-intrusive Toast & Offline Indicator */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg bg-[#0f766e] text-white px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
