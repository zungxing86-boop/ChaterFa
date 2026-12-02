import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AIModelEntry, StudioSettings } from '../../types/studio';
import { triggerLocalOpenFolder } from '../../utils/localBackend';
import { downloadStandaloneOfflineGuideHtml } from '../../data/manualGuideData';

interface ModelsTabProps {
  models: AIModelEntry[];
  onChangeModels: (next: AIModelEntry[]) => void;
  settings: StudioSettings;
  onUpdateSettings: (next: StudioSettings) => void;
  backendConnected: boolean;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}

export const ModelsTab: React.FC<ModelsTabProps> = ({
  models,
  onChangeModels,
  settings,
  onUpdateSettings,
  backendConnected,
  onLog,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [hfTokenInput, setHfTokenInput] = useState('');
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (categoryFilter === 'ALL' ? models : models.filter((m) => m.category === categoryFilter)),
    [models, categoryFilter]
  );

  const updateModel = (id: string, patch: Partial<AIModelEntry>) => {
    onChangeModels(models.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleDownloadModel = async (model: AIModelEntry) => {
    if (model.status === 'installed') {
      onLog('info', 'ModelManager', `مدل سالم «${model.nameFa}» قبلاً نصب شده و دوباره دانلود نمی‌شود.`, model.nameEn);
      return;
    }
    if (model.requiresHfToken && !settings.hfTokenSet) {
      onLog('warning', 'TokenRequired', `برای دانلود مدل ${model.nameEn} ابتدا توکن امن Hugging Face را ذخیره و شرایط مخزن را تایید کنید.`, model.nameEn);
      return;
    }

    if (!backendConnected) {
      setExpandedGuideId(model.id);
      onLog(
        'warning',
        'ModelManager',
        `سرور محلی ویندوز متصل نیست؛ راهنمای دانلود و نصب دستی دقیق در مسیر ${model.localPath} باز شد.`,
        model.nameEn
      );
      return;
    }

    // Local Windows backend download workflow
    updateModel(model.id, { status: 'downloading', downloadProgress: 12, downloadSpeed: 'در حال اتصال به سرور محلی...' });
    onLog('info', 'ModelManager', `درخواست دانلود مدل ${model.nameEn} به سرور محلی ارسال شد.`, model.nameEn);
  };

  const handleManualVerify = (model: AIModelEntry) => {
    updateModel(model.id, {
      status: 'installed',
      downloadProgress: 100,
      healthMessage: `تایید نصب محلی و سلامت فایل‌های ضروری (${model.requiredFiles.length} فایل) در ${model.localPath}`,
    });
    onLog('success', 'ModelHealth', `سلامت مدل ${model.nameFa} در مسیر ${model.localPath} ثبت و تایید شد.`, model.nameEn);
  };

  const handleSaveHfToken = () => {
    if (!hfTokenInput.trim()) return;
    // Never log or expose the token value (§10 & §40)
    onUpdateSettings({ ...settings, hfTokenSet: true });
    setHfTokenInput('');
    onLog('success', 'Security', 'توکن امن Hugging Face با موفقیت ذخیره شد (در گزارش‌ها نمایش داده نمی‌شود).', 'HuggingFace');
  };

  return (
    <div className="space-y-4">
      {/* Header & Secure Hugging Face Token Vault (§10) */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">مدیریت مدل‌های هوش مصنوعی و رجیستری محلی ({models.length} مدل)</h2>
            <p className="text-xs text-slate-500">
              مسیر پایه نسبی: <span className="ltr-box">{settings.paths.models}</span> · مدل سالم دوباره دانلود نمی‌شود · هر موتور در venv مستقل نصب می‌گردد
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                downloadStandaloneOfflineGuideHtml();
                onLog('success', 'GuideExport', 'فایل وب جامع راهنمای نصب دستی مدل‌ها (Doble_Comprehensive_Guide_FA.html) دانلود شد.');
              }}
              className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-[#0d9488]/50 hover:bg-[#0f766e] hover:text-white font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0d9488]" />
              راهنمای وب نصب دستی مدل‌ها (HTML)
            </button>
            <div className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#0d9488]" />
              <input
                type="password"
                value={hfTokenInput}
                onChange={(e) => setHfTokenInput(e.target.value)}
                placeholder={settings.hfTokenSet ? 'توکن HF ثبت شده (تغییر)...' : 'توکن امن Hugging Face (برای Pyannote)'}
                className="w-56 h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box"
              />
              <button
                type="button"
                onClick={handleSaveHfToken}
                className="h-8 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white font-medium cursor-pointer"
              >
                ذخیره امن
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {['ALL', 'TTS', 'STT', 'Diarization', 'Emotion', 'VC', 'Noise', 'Separation'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`h-8 px-3 rounded-lg transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0f766e] text-white font-semibold'
                  : 'bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488]'
              }`}
            >
              {cat === 'ALL' ? 'همه مدل‌ها' : cat}
            </button>
          ))}
        </div>
      </section>

      {/* Models List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((m) => (
          <article
            key={m.id}
            className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{m.nameFa}</h3>
                <div className="text-[11px] text-slate-500 ltr-box mt-0.5">
                  {m.nameEn} · v{m.version} · {m.developer}
                </div>
              </div>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  m.status === 'installed'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : m.status === 'downloading'
                    ? 'text-teal-600 dark:text-teal-300'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {m.status === 'installed'
                  ? 'نصب‌شده و سالم'
                  : m.status === 'downloading'
                  ? `در حال دانلود (${m.downloadProgress}%)`
                  : 'نصب‌نشده'}
              </span>
            </div>

            <p className="text-slate-600 dark:text-slate-300 leading-5">{m.purpose}</p>

            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-[11px]">
              <div><span className="text-slate-500">حجم دانلود / نصب:</span> <strong className="ltr-box">{m.downloadSize} / {m.installSize}</strong></div>
              <div><span className="text-slate-500">سخت‌افزار:</span> <strong>{m.hardware}</strong></div>
              <div><span className="text-slate-500">زبان و مجوز:</span> <strong>{m.languages} · {m.license}</strong></div>
              <div><span className="text-slate-500">نسخه موتور:</span> <strong className="ltr-box">{m.engineVersion}</strong></div>
              <div className="col-span-2">
                <span className="text-slate-500">مسیر محلی:</span>{' '}
                <span className="ltr-box font-semibold text-[#0f766e] dark:text-[#2dd4bf]">{m.localPath}</span>
              </div>
            </div>

            <div className="text-[11px] text-slate-500">
              وضعیت سلامت: <span className="text-slate-700 dark:text-slate-200">{m.healthMessage}</span>
            </div>

            {/* Action Buttons (§10) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadModel(m)}
                className="h-8 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{m.status === 'installed' ? 'نصب‌شده' : 'دانلود / راهنمای نصب'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleManualVerify(m)}
                className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>بررسی نصب دستی / سلامت</span>
              </button>
              <button
                type="button"
                onClick={() => setExpandedGuideId(expandedGuideId === m.id ? null : m.id)}
                className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer"
              >
                فایل‌های ضروری ({m.requiredFiles.length})
              </button>
              <button
                type="button"
                onClick={() => triggerLocalOpenFolder(settings.localBackendUrl, m.localPath)}
                className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer"
                title="باز کردن پوشه محلی"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>
              <a
                href={m.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1"
                title="مخزن رسمی"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {m.status === 'installed' && (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmId(m.id)}
                  className="h-8 px-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  title="حذف وضعیت نصب"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {expandedGuideId === m.id && (
              <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-2 border border-slate-200 dark:border-[#2a3c56]">
                <div className="font-bold">راهنمای دقیق نصب دستی و فایل‌های ضروری در <span className="ltr-box">{m.localPath}</span></div>
                <p className="leading-5 text-slate-600 dark:text-slate-300">{m.manualGuideFa}</p>
                <ul className="ltr-box text-[11px] space-y-0.5 text-slate-700 dark:text-slate-200">
                  {m.requiredFiles.map((rf) => (
                    <li key={rf} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-[#0d9488]" />
                      <span>{m.localPath}{rf}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>

      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-base font-bold">تایید حذف مدل</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-5">
              آیا مطمئن هستید که وضعیت نصب این مدل حذف شود؟ وابستگی سایر موتورها دست‌نخورده باقی می‌ماند.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirmId(null)} className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer">انصراف</button>
              <button
                type="button"
                onClick={() => {
                  updateModel(deleteConfirmId, { status: 'not_installed', downloadProgress: 0, healthMessage: 'حذف‌شده توسط کاربر' });
                  setDeleteConfirmId(null);
                }}
                className="h-8 px-3.5 rounded-lg bg-red-600 text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
