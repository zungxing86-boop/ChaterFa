import React from 'react';
import {
  AlertTriangle,
  Cpu,
  Download,
  Film,
  FolderKanban,
  HardDrive,
  Mic,
  Package,
  RefreshCw,
  Server,
  Sliders,
  Users,
  Wand2,
} from 'lucide-react';
import {
  AIModelEntry,
  BackendHealthInfo,
  DubbingProject,
  QueueJob,
  StudioLogEntry,
  StudioSettings,
  TabId,
  VoiceActor,
} from '../../types/studio';

interface DashboardTabProps {
  health: BackendHealthInfo;
  isProbing: boolean;
  onRefreshHealth: () => void;
  models: AIModelEntry[];
  actors: VoiceActor[];
  projects: DubbingProject[];
  jobs: QueueJob[];
  logs: StudioLogEntry[];
  settings: StudioSettings;
  onNavigate: (tab: TabId) => void;
  onOpenProject: (projectId: string) => void;
  onDownloadWindowsZip: () => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  health,
  isProbing,
  onRefreshHealth,
  models,
  actors,
  projects,
  jobs,
  logs,
  settings,
  onNavigate,
  onOpenProject,
  onDownloadWindowsZip,
}) => {
  const installedModels = models.filter((m) => m.status === 'installed').length;
  const notInstalledModels = models.length - installedModels;
  const activeJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued');
  const recentErrors = logs.filter((l) => l.level === 'error').slice(0, 5);
  const totalOutputs = projects.reduce(
    (sum, p) => sum + p.dialogues.filter((d) => d.status === 'done').length,
    0
  );

  return (
    <div className="space-y-4">
      {/* Top Engine Mode & Windows Offline Pack Action Bar */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                {health.connected
                  ? 'متصل به سرور محلی ویندوز (GPU / FastAPI)'
                  : 'حالت پردازش وب محلی و آفلاین (Browser Offline Engine)'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="ltr-box tabular-nums">v{health.version}</span>
              <span aria-hidden="true">·</span>
              <span>آخرین بررسی: {health.checkedAt}</span>
            </div>
            <h2 className="text-lg font-bold">داشبورد عملیاتی استودیو دوبله فارسی</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-6">
              {health.connected
                ? `سرور محلی روی ${settings.localBackendUrl} فعال است و پردازش مدل‌های سنگین روی ${health.gpuName} انجام می‌شود.`
                : `تمامی امکانات ویرایشگر، دوبله زمان‌بندی‌شده، کتابخانه دوبلرها، میکس و مسترینگ و خروجی WAV همین الان کاملاً آفلاین در مرورگر کار می‌کنند. برای اجرای GPU واقعی روی کارت RTX 3060 Ti در ویندوز ۱۱، بسته آفلاین ویندوز را دانلود کرده و Start_Studio.bat را اجرا کنید.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={isProbing}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a3c56] bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
              <span>بررسی سرور محلی</span>
            </button>
            <button
              type="button"
              onClick={onDownloadWindowsZip}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white transition-colors cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>دانلود بسته آفلاین ویندوز (ZIP)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Hardware & Real Resource Metrics Grid (Section 9) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>سخت‌افزار و GPU / VRAM</span>
            <Cpu className="w-4 h-4 text-[#0d9488]" />
          </div>
          <div className="mt-2 text-sm font-bold truncate ltr-box text-right" title={health.gpuName}>
            {health.gpuName}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between tabular-nums">
            <span>VRAM: {health.vramUsedGb} / {health.vramTotalGb} GB</span>
            <span>CUDA: {health.cudaAvailable ? 'فعال' : 'آفلاین وب'}</span>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>حافظه RAM و فضای آزاد</span>
            <HardDrive className="w-4 h-4 text-[#0d9488]" />
          </div>
          <div className="mt-2 text-xl font-bold tabular-nums">
            {health.freeDiskGb > 0 ? `${health.freeDiskGb} GB` : 'محلی مرورگر'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between tabular-nums">
            <span>RAM سیستم: ~{health.ramTotalGb} GB</span>
            <span>FFmpeg: {health.ffmpegAvailable ? 'آماده' : 'در بسته ویندوز'}</span>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>مدل‌های هوش مصنوعی</span>
            <Server className="w-4 h-4 text-[#0d9488]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span className="text-xl font-bold text-[#0f766e] dark:text-[#2dd4bf]">{installedModels}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              نصب‌شده / {notInstalledModels} نصب‌نشده (از {models.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('models')}
            className="mt-1.5 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
          >
            مدیریت دانلود و نصب دستی مدل‌ها ←
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>دوبلرها، پروژه‌ها و خروجی‌ها</span>
            <Users className="w-4 h-4 text-[#0d9488]" />
          </div>
          <div className="mt-2 flex items-center gap-3 text-sm font-bold tabular-nums">
            <span>{actors.length} دوبلر</span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span>{projects.length} پروژه</span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span>{totalOutputs} کلیپ</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            صف فعال: {activeJobs.length} مورد · خطاهای اخیر: {recentErrors.length}
          </div>
        </div>
      </section>

      {/* Quick Actions Strip */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
        <h3 className="text-sm font-bold mb-3">دسترسی سریع ابزارهای استودیو</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { tab: 'tts' as TabId, label: 'تولید گفتار و کلون', icon: Mic },
            { tab: 'dubbing' as TabId, label: 'دوبله چندگوینده', icon: Film },
            { tab: 'library' as TabId, label: 'کتابخانه دوبلرها', icon: Users },
            { tab: 'stt' as TabId, label: 'صوت به متن و زیرنویس', icon: Wand2 },
            { tab: 'mixing' as TabId, label: 'میکس و مسترینگ', icon: Sliders },
            { tab: 'video_sync' as TabId, label: 'پخش فیلم و خروجی نهایی', icon: FolderKanban },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="flex items-center gap-2 p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-transparent hover:border-[#0d9488]/40 text-xs font-medium transition-colors text-right cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Split: Recent Projects & Active Queue/Errors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold">پروژه‌های اخیر و در حال اجرا</h3>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
            >
              مدیریت همه پروژه‌ها
            </button>
          </div>
          {projects.length === 0 ? (
            <div className="p-6 text-center rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-xs text-slate-500 dark:text-slate-400">
              هنوز پروژه‌ای ثبت نشده است. از تب «دوبله فارسی چندگوینده» اولین پروژه را ایجاد کنید.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
              {projects.slice(0, 5).map((p) => {
                const total = p.dialogues.length;
                const done = p.dialogues.filter((d) => d.status === 'done').length;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 tabular-nums">
                        <span className="ltr-box">{p.subtitleFileName}</span>
                        <span>·</span>
                        <span>{done} از {total} دیالوگ ({pct}%)</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      className="h-8 px-3 rounded-lg text-xs font-medium bg-[#f1f5f9] dark:bg-[#223249] hover:bg-[#0f766e] hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      باز کردن
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold">عملیات جاری و گزارش خطاهای اخیر</h3>
            <button
              type="button"
              onClick={() => onNavigate('queue_logs')}
              className="text-xs text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
            >
              مشاهده صف و گزارش کامل
            </button>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] flex items-center justify-between tabular-nums">
              <span>تنظیمات منابع: Max Batch Size = {settings.maxBatchSize} · Max GPU Workers = {settings.maxGpuWorkers}</span>
              <span className="font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                قفل GPU: {health.gpuLockOwner ? health.gpuLockOwner : 'آزاد'}
              </span>
            </div>

            {recentErrors.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 dark:border-[#2a3c56] text-slate-500 dark:text-slate-400 text-center">
                هیچ خطای بحرانی در این نشست ثبت نشده است.
              </div>
            ) : (
              <div className="space-y-1.5">
                {recentErrors.map((err) => (
                  <div
                    key={err.id}
                    className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-red-700 dark:text-red-300">{err.operation}: {err.message}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{err.timestamp} · {err.model}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>مسیر مدل‌ها: <span className="ltr-box">{settings.paths.models}</span></span>
              <button
                type="button"
                onClick={onDownloadWindowsZip}
                className="inline-flex items-center gap-1 text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>دریافت اسکریپت‌های BAT ویندوز</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
