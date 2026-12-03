import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  Package,
  Palette,
  RotateCcw,
  Search,
  Settings2,
  Sliders,
  Upload,
} from 'lucide-react';
import {
  ImageFitMode,
  ImageSlotConfig,
  StudioSettings,
  VoiceActor,
} from '../../types/studio';
import {
  DEFAULT_AI_MODELS,
  DEFAULT_SETTINGS,
  ERROR_TROUBLESHOOTING_GUIDE,
  PARAMETER_DOCS,
} from '../../data/studioDefaults';
import {
  downloadStandaloneOfflineGuideHtml,
  MANUAL_GUIDE_TABS,
} from '../../data/manualGuideData';

/* ============================================================================
 * 1. Comprehensive Settings, Image Dimensions, Branding & Offline Windows Pack (§35, §36, §41)
 * ==========================================================================*/
export const SettingsTab: React.FC<{
  settings: StudioSettings;
  actors: VoiceActor[];
  onChangeSettings: (next: StudioSettings) => void;
  onDownloadWindowsZip: () => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (file: File) => void;
}> = ({
  settings,
  actors,
  onChangeSettings,
  onDownloadWindowsZip,
  onExportFullBackup,
  onImportFullBackup,
}) => {
  const [subTab, setSubTab] = useState<'general' | 'display' | 'branding' | 'windows'>('general');

  const updateImageSlot = (
    key: keyof StudioSettings['imageSlots'],
    patch: Partial<ImageSlotConfig>
  ) => {
    onChangeSettings({
      ...settings,
      imageSlots: {
        ...settings.imageSlots,
        [key]: { ...settings.imageSlots[key], ...patch },
      },
    });
  };

  const handleBrandImageUpload = (
    target: 'logoUrl' | 'bannerUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeSettings({
        ...settings,
        branding: { ...settings.branding, [target]: String(reader.result) },
      });
    };
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-3 flex flex-wrap items-center gap-2 text-xs">
        {[
          { id: 'general' as const, label: 'عمومی، مسیرها و پردازش', icon: Settings2 },
          { id: 'display' as const, label: 'نمایش و ابعاد تصاویر', icon: Sliders },
          { id: 'branding' as const, label: 'برندینگ نرم‌افزار', icon: Palette },
          { id: 'windows' as const, label: 'نصب آفلاین ویندوز و پشتیبان‌گیری', icon: Package },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`h-9 px-3.5 rounded-lg inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#0f766e] text-white'
                  : 'bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tab 1: General & Processing (§35) */}
      {subTab === 'general' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4 text-xs">
          <h3 className="text-sm font-bold">تنظیمات عمومی، سرور محلی و مسیرهای نسبی (بدون ذخیره حجیم در درایو C)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-slate-500">تم رابط کاربری</span>
              <select
                value={settings.theme}
                onChange={(e) => onChangeSettings({ ...settings, theme: e.target.value as 'light' | 'dark' })}
                className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              >
                <option value="light">تم روشن (پیش‌فرض)</option>
                <option value="dark">تم تاریک</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-500">آدرس سرور محلی ویندوز (فقط 127.0.0.1)</span>
              <input
                type="text"
                value={settings.localBackendUrl}
                onChange={(e) => onChangeSettings({ ...settings, localBackendUrl: e.target.value })}
                className="w-full h-9 px-2.5 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-500">واحد پردازش ترجیحی</span>
              <select
                value={settings.device}
                onChange={(e) => onChangeSettings({ ...settings, device: e.target.value as 'cuda' | 'cpu' })}
                className="w-full h-9 px-2.5 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              >
                <option value="cuda">GPU (CUDA 12.4 - RTX 3060 Ti)</option>
                <option value="cpu">CPU (Fallback)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-500">صدای پیش‌فرض اکتورهای بدون تطبیق</span>
              <select
                value={settings.defaultVoiceId}
                onChange={(e) => onChangeSettings({ ...settings, defaultVoiceId: e.target.value })}
                className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              >
                {actors.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-slate-500">سقف سرعت سینک (Sync Speed Cap)</span>
              <input
                type="number"
                step={0.05}
                min={1.0}
                max={1.6}
                value={settings.syncSpeedCap}
                onChange={(e) => onChangeSettings({ ...settings, syncSpeedCap: parseFloat(e.target.value) || 1.25 })}
                className="w-full h-9 px-2.5 rounded-lg ltr-box tabular-nums bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-500">محدودیت VRAM (گیگابایت)</span>
              <input
                type="number"
                step={0.2}
                min={2}
                max={24}
                value={settings.vramLimitGb}
                onChange={(e) => onChangeSettings({ ...settings, vramLimitGb: parseFloat(e.target.value) || 7.2 })}
                className="w-full h-9 px-2.5 rounded-lg ltr-box tabular-nums bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#2a3c56] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                { k: 'root', label: 'مسیر ریشه (نسبی)' },
                { k: 'models', label: 'مسیر مدل‌ها' },
                { k: 'voices', label: 'مسیر کتابخانه دوبلرها' },
                { k: 'output', label: 'مسیر خروجی‌ها' },
                { k: 'cache', label: 'مسیر کش آفلاین (HF/Torch/Pip)' },
                { k: 'temp', label: 'مسیر موقت (TEMP/TMP)' },
              ] as const
            ).map((item) => (
              <label key={item.k} className="space-y-1">
                <span className="text-slate-500">{item.label}</span>
                <input
                  type="text"
                  value={settings.paths[item.k]}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      paths: { ...settings.paths, [item.k]: e.target.value },
                    })
                  }
                  className="w-full h-8 px-2.5 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Sub-tab 2: Display & Independent 6-Slot Image Dimensions (§35) */}
      {subTab === 'display' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4 text-xs">
          <h3 className="text-sm font-bold">تنظیمات چیدمان و ابعاد مستقل تصاویر (Contain / Cover / Fill · Zoom · Crop)</h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span>ستون گویندگان TTS</span>
              <input type="number" min={2} max={4} value={settings.ui.speakerCols} onChange={(e) => onChangeSettings({ ...settings, ui: { ...settings.ui, speakerCols: parseInt(e.target.value, 10) || 3 } })} className="w-full h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
            </label>
            <label className="space-y-1">
              <span>ستون کارت کتابخانه</span>
              <input type="number" min={1} max={4} value={settings.ui.dubberCardCols} onChange={(e) => onChangeSettings({ ...settings, ui: { ...settings.ui, dubberCardCols: parseInt(e.target.value, 10) || 3 } })} className="w-full h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
            </label>
            <label className="space-y-1">
              <span>تعداد ردیف جدول زیرنویس</span>
              <input type="number" min={5} max={30} value={settings.ui.subtitleVisibleRows} onChange={(e) => onChangeSettings({ ...settings, ui: { ...settings.ui, subtitleVisibleRows: parseInt(e.target.value, 10) || 10 } })} className="w-full h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
            </label>
            <label className="space-y-1">
              <span>اندازه فونت پایه (px)</span>
              <input type="number" min={12} max={18} value={settings.ui.fontSizePx} onChange={(e) => onChangeSettings({ ...settings, ui: { ...settings.ui, fontSizePx: parseInt(e.target.value, 10) || 14 } })} className="w-full h-8 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#2a3c56]">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249]">
                <tr>
                  <th className="p-2.5">بخش تصویر</th>
                  <th className="p-2.5">عرض (px)</th>
                  <th className="p-2.5">ارتفاع (px)</th>
                  <th className="p-2.5">حالت Fit</th>
                  <th className="p-2.5">بزرگنمایی (Zoom)</th>
                  <th className="p-2.5">برش X / Y (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56] tabular-nums">
                {(
                  [
                    { key: 'ttsSpeaker', label: 'گوینده درج متن (۹۶×۹۶)' },
                    { key: 'dubberCard', label: 'کارت دوبلر (۱۵۰×۱۵۰)' },
                    { key: 'profile', label: 'پروفایل (۱۸۰×۱۸۰)' },
                    { key: 'actorAssign', label: 'انتساب اکتور (۶۴×۶۴)' },
                    { key: 'logo', label: 'لوگو (۱۴۵×۱۴۵ · پیش‌فرض Contain)' },
                    { key: 'banner', label: 'بنر (۱۶۰۰×۱۸۰)' },
                  ] as const
                ).map((row) => {
                  const slot = settings.imageSlots[row.key];
                  return (
                    <tr key={row.key}>
                      <td className="p-2.5 font-semibold">{row.label}</td>
                      <td className="p-2.5">
                        <input type="number" value={slot.width} onChange={(e) => updateImageSlot(row.key, { width: parseInt(e.target.value, 10) || slot.width })} className="w-20 h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
                      </td>
                      <td className="p-2.5">
                        <input type="number" value={slot.height} onChange={(e) => updateImageSlot(row.key, { height: parseInt(e.target.value, 10) || slot.height })} className="w-20 h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box" />
                      </td>
                      <td className="p-2.5">
                        <select value={slot.fit} onChange={(e) => updateImageSlot(row.key, { fit: e.target.value as ImageFitMode })} className="h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] ltr-box">
                          <option value="contain">Contain</option>
                          <option value="cover">Cover</option>
                          <option value="fill">Fill</option>
                        </select>
                      </td>
                      <td className="p-2.5">
                        <input type="range" min={1} max={2} step={0.05} value={slot.zoom} onChange={(e) => updateImageSlot(row.key, { zoom: parseFloat(e.target.value) })} className="w-24" />
                      </td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1 ltr-box">
                          <input type="number" min={0} max={100} value={slot.offsetX} onChange={(e) => updateImageSlot(row.key, { offsetX: parseInt(e.target.value, 10) || 50 })} className="w-12 h-7 px-1 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
                          <span>/</span>
                          <input type="number" min={0} max={100} value={slot.offsetY} onChange={(e) => updateImageSlot(row.key, { offsetY: parseInt(e.target.value, 10) || 50 })} className="w-12 h-7 px-1 rounded bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sub-tab 3: Software Branding (§36) */}
      {subTab === 'branding' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">هویت بصری و برندینگ نرم‌افزار (ذخیره دائمی)</h3>
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, branding: { ...DEFAULT_SETTINGS.branding } })}
              className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> بازنشانی هویت پیش‌فرض دوبله
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span>نام نرم‌افزار</span>
              <input type="text" value={settings.branding.appName} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, appName: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
            <label className="space-y-1">
              <span>شعار</span>
              <input type="text" value={settings.branding.slogan} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, slogan: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
            <label className="space-y-1">
              <span>زیرعنوان انگلیسی</span>
              <input type="text" value={settings.branding.subtitle} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, subtitle: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg ltr-box bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
            <label className="space-y-1">
              <span>سازنده / سازمان</span>
              <input type="text" value={settings.branding.organization} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, organization: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
            <label className="space-y-1">
              <span>متن پاورقی (Footer)</span>
              <input type="text" value={settings.branding.footerText} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, footerText: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
            <label className="space-y-1">
              <span>حقوق اثر (Copyright)</span>
              <input type="text" value={settings.branding.copyright} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, copyright: e.target.value } })} className="w-full h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={settings.branding.showBanner} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, showBanner: e.target.checked } })} />
              <span>نمایش بنر مستقل بالای صفحه</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={settings.branding.showLogo} onChange={(e) => onChangeSettings({ ...settings, branding: { ...settings.branding, showLogo: e.target.checked } })} />
              <span>نمایش لوگو در سربرگ</span>
            </label>
            <label className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> <span>بارگذاری لوگوی سفارشی</span>
              <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload('logoUrl', e)} className="hidden" />
            </label>
            <label className="h-8 px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> <span>بارگذاری بنر سفارشی</span>
              <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload('bannerUrl', e)} className="hidden" />
            </label>
          </div>
        </section>
      )}

      {/* Sub-tab 4: Windows Offline Installer Package & Backup/Restore (§5, §6, §41) */}
      {subTab === 'windows' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4 text-xs">
          <h3 className="text-sm font-bold">بسته اجرایی محلی، آفلاین و قابل انتقال ویندوز ۱۱</h3>
          <p className="text-slate-600 dark:text-slate-300 leading-6">
            این بسته شامل ساختار کامل پوشه‌بندی بخش ۵ (<span className="ltr-box">ChaterBox/</span>)، فایل‌های اجرایی <span className="ltr-box">Start_Studio.bat</span>، <span className="ltr-box">Install_Studio.bat</span>، <span className="ltr-box">Update_Studio.bat</span>، <span className="ltr-box">Repair_Studio.bat</span>، <span className="ltr-box">Check_System.bat</span>، <span className="ltr-box">Backup_Studio.bat</span>، <span className="ltr-box">Restore_Studio.bat</span>، سرور FastAPI روی <span className="ltr-box">127.0.0.1:8000</span>، قفل مرکزی GPU، متغیرهای آفلاین HuggingFace/Torch/Pip و رجیستری مدل‌ها است.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onDownloadWindowsZip}
              className="h-9 px-4 rounded-lg font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Package className="w-4 h-4" />
              <span>دانلود بسته کامل ویندوز آفلاین (Doble_Windows_Offline_Studio_v2.5.zip)</span>
            </button>
            <button
              type="button"
              onClick={onExportFullBackup}
              className="h-9 px-3.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>پشتیبان کامل تنظیمات، دوبلرها و پروژه‌ها (JSON)</span>
            </button>
            <label className="h-9 px-3.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>بازیابی پشتیبان (Restore JSON)</span>
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportFullBackup(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
        </section>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. Comprehensive Categorized Persian Web Guide & 21-Error Troubleshooting (§37 & §38)
 * ==========================================================================*/
export const HelpTab: React.FC = () => {
  const [activeTabId, setActiveTabId] = useState<string>(MANUAL_GUIDE_TABS[0].id);
  const [errorQuery, setErrorQuery] = useState('');
  const [paramQuery, setParamQuery] = useState('');
  const [expandedErr, setExpandedErr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyCode = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
  };

  const filteredErrors = useMemo(() => {
    const q = errorQuery.trim().toLowerCase();
    if (!q) return ERROR_TROUBLESHOOTING_GUIDE;
    return ERROR_TROUBLESHOOTING_GUIDE.filter(
      (e) =>
        e.code.toLowerCase().includes(q) ||
        e.topicFa.toLowerCase().includes(q) ||
        e.causeFa.toLowerCase().includes(q) ||
        e.solutionFa.toLowerCase().includes(q)
    );
  }, [errorQuery]);

  const filteredParams = useMemo(() => {
    const q = paramQuery.trim().toLowerCase();
    if (!q) return PARAMETER_DOCS;
    return PARAMETER_DOCS.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameFa.toLowerCase().includes(q) ||
        p.functionFa.toLowerCase().includes(q)
    );
  }, [paramQuery]);

  const activeGuideTab = useMemo(
    () => MANUAL_GUIDE_TABS.find((t) => t.id === activeTabId) || null,
    [activeTabId]
  );

  return (
    <div className="space-y-4">
      {/* Top Banner + Download Standalone Offline Web Guide (HTML) */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">
            مرکز آموزش جامع، نصب دستی مدل‌های دانلودشده و کدهای آماده ویندوز
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            تمام آموزش‌ها در ۹ تب دسته‌بندی شده‌اند؛ همچنین می‌توانید کل این راهنما را به صورت یک فایل وب مستقل آفلاین (<span className="ltr-box">HTML</span>) دانلود و در هر مرورگری بدون اینترنت باز کنید.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadStandaloneOfflineGuideHtml}
          className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileCode2 className="w-4 h-4" />
          <span>دانلود فایل وب راهنمای جامع (HTML آفلاین)</span>
        </button>
      </section>

      {/* 9 Categorized Guide Tabs */}
      <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-3 flex flex-wrap items-center gap-1.5 text-xs">
        {MANUAL_GUIDE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTabId(t.id)}
            className={`h-9 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTabId === t.id
                ? 'bg-[#0f766e] text-white'
                : 'bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488]'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setActiveTabId('models_checklist')}
          className={`h-9 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
            activeTabId === 'models_checklist'
              ? 'bg-[#0f766e] text-white'
              : 'bg-[#f1f5f9] dark:bg-[#223249]'
          }`}
        >
          ۷. چک‌لیست فایل‌های ۱۲ مدل
        </button>
        <button
          type="button"
          onClick={() => setActiveTabId('params')}
          className={`h-9 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
            activeTabId === 'params'
              ? 'bg-[#0f766e] text-white'
              : 'bg-[#f1f5f9] dark:bg-[#223249]'
          }`}
        >
          ۸. مرجع پارامترها ({PARAMETER_DOCS.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTabId('errors')}
          className={`h-9 px-3 rounded-lg font-medium transition-colors cursor-pointer ${
            activeTabId === 'errors'
              ? 'bg-[#0f766e] text-white'
              : 'bg-[#f1f5f9] dark:bg-[#223249]'
          }`}
        >
          ۹. رفع خطاها ({ERROR_TROUBLESHOOTING_GUIDE.length})
        </button>
      </div>

      {/* Tabs 1..6: Step-by-step tutorials with copyable code blocks */}
      {activeGuideTab && (
        <div className="space-y-4">
          <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4">
            <div className="flex items-center gap-2 text-[#0f766e] dark:text-[#2dd4bf] text-xs font-semibold">
              <BookOpen className="w-4 h-4" />
              <span>{activeGuideTab.shortTitle}</span>
            </div>
            <h3 className="text-base font-bold mt-1">{activeGuideTab.label}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-6">
              {activeGuideTab.summary}
            </p>
          </section>

          {activeGuideTab.steps.map((step, sIdx) => (
            <section
              key={sIdx}
              className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3 text-xs leading-6"
            >
              <h4 className="text-sm font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                {step.heading}
              </h4>
              <p className="text-slate-700 dark:text-slate-200">{step.body}</p>

              {step.bullets && step.bullets.length > 0 && (
                <ul className="list-disc pr-5 space-y-1 text-slate-600 dark:text-slate-300">
                  {step.bullets.map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}

              {step.codeBlocks &&
                step.codeBlocks.map((cb, cIdx) => {
                  const copyId = `${activeGuideTab.id}_${sIdx}_${cIdx}`;
                  const isCopied = copiedKey === copyId;
                  return (
                    <div
                      key={copyId}
                      className="rounded-xl overflow-hidden border border-slate-700 bg-slate-950"
                    >
                      <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-slate-200">
                        <div className="font-semibold">
                          {cb.title}{' '}
                          <span className="ltr-box text-[11px] text-slate-400">({cb.language})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(copyId, cb.code)}
                          className="h-7 px-2.5 rounded-md bg-[#0f766e] hover:bg-[#0d9488] text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>کپی شد</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>کپی کد</span>
                            </>
                          )}
                        </button>
                      </div>
                      {cb.description && (
                        <div className="px-3 py-2 bg-slate-900/70 border-b border-slate-800 text-[11px] text-slate-300">
                          {cb.description}
                        </div>
                      )}
                      <pre className="p-3.5 overflow-x-auto ltr-box text-teal-300 text-[12px] leading-6">
                        <code>{cb.code}</code>
                      </pre>
                    </div>
                  );
                })}

              {step.tip && (
                <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] text-slate-700 dark:text-slate-200">
                  <strong>نکته کاربردی:</strong> {step.tip}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Tab 7: Exact 12-Model Folder & Required Files Checklist */}
      {activeTabId === 'models_checklist' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3 text-xs">
          <div>
            <h3 className="text-sm font-bold">چک‌لیست دقیق مسیر و فایل‌های ضروری ۱۲ مدل برای نصب دستی</h3>
            <p className="text-slate-500 mt-0.5">
              هر مدلی را که قبلاً دانلود کرده‌اید دقیقاً در مسیر محلی زیر کپی یا با <span className="ltr-box">mklink /J</span> متصل کنید.
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#2a3c56]">
            <table className="w-full text-right">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249]">
                <tr>
                  <th className="p-2.5">نام مدل</th>
                  <th className="p-2.5">مسیر محلی (نسبی)</th>
                  <th className="p-2.5">فایل‌های ضروری</th>
                  <th className="p-2.5">حجم</th>
                  <th className="p-2.5">راهنمای نصب دستی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56] align-top">
                {DEFAULT_AI_MODELS.map((m) => (
                  <tr key={m.id}>
                    <td className="p-2.5 whitespace-nowrap">
                      <div className="font-bold">{m.nameFa}</div>
                      <div className="ltr-box text-[11px] text-slate-500">{m.nameEn}</div>
                    </td>
                    <td className="p-2.5 ltr-box font-semibold text-[#0f766e] dark:text-[#2dd4bf] whitespace-nowrap">
                      {m.localPath}
                    </td>
                    <td className="p-2.5 ltr-box text-[11px] space-y-0.5">
                      {m.requiredFiles.map((f) => (
                        <div key={f}>{f}</div>
                      ))}
                    </td>
                    <td className="p-2.5 ltr-box tabular-nums whitespace-nowrap">{m.downloadSize}</td>
                    <td className="p-2.5 leading-5">{m.manualGuideFa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 8: Searchable Parameters Reference */}
      {activeTabId === 'params' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">مرجع کامل پارامترهای تولید گفتار، زیرنویس و مسترینگ</h3>
            <div className="relative w-72">
              <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={paramQuery}
                onChange={(e) => setParamQuery(e.target.value)}
                placeholder="جستجوی پارامتر (مثل Exaggeration، LUFS)..."
                className="w-full h-8 pr-8 pl-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249]">
                <tr>
                  <th className="p-2.5">پارامتر (فارسی / انگلیسی)</th>
                  <th className="p-2.5">مقدار و محدوده</th>
                  <th className="p-2.5">عملکرد</th>
                  <th className="p-2.5">اثر افزایش / کاهش</th>
                  <th className="p-2.5">کاربرد دوبله و خطای رایج</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
                {filteredParams.map((p) => (
                  <tr key={p.nameEn} className="align-top">
                    <td className="p-2.5 whitespace-nowrap">
                      <div className="font-bold">{p.nameFa}</div>
                      <div className="ltr-box text-[11px] text-[#0f766e] dark:text-[#2dd4bf]">{p.nameEn}</div>
                    </td>
                    <td className="p-2.5 ltr-box tabular-nums whitespace-nowrap">{p.defaultRange}</td>
                    <td className="p-2.5 leading-5">{p.functionFa}</td>
                    <td className="p-2.5 leading-5">{p.increaseDecreaseFa}</td>
                    <td className="p-2.5 leading-5">
                      <div>{p.dubbingUseFa}</div>
                      <div className="text-amber-700 dark:text-amber-300 mt-1">خطا: {p.commonErrorFa}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 9: Searchable 21-Error Troubleshooting */}
      {activeTabId === 'errors' && (
        <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">راهنمای رفع خطاهای عملیاتی ({filteredErrors.length} مورد)</h3>
            <div className="relative w-72">
              <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                value={errorQuery}
                onChange={(e) => setErrorQuery(e.target.value)}
                placeholder="جستجوی نام خطا (مثل CUDA، Perth، FFmpeg)..."
                className="w-full h-8 pr-8 pl-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
            {filteredErrors.map((err) => {
              const isOpen = expandedErr === err.code;
              const copyId = `err_${err.code}`;
              return (
                <div key={err.code} className="py-2.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => setExpandedErr(isOpen ? null : err.code)}
                    className="w-full flex items-center justify-between gap-2 text-right cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="ltr-box font-bold text-sm text-[#0f766e] dark:text-[#2dd4bf]">{err.code}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold">{err.topicFa}</span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={
                          err.severity === 'بحرانی'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : err.severity === 'بالا'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-slate-500'
                        }
                      >
                        اهمیت: {err.severity}
                      </span>
                    </div>
                    {isOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                  </button>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                    <div><strong>علت:</strong> {err.causeFa}</div>
                    <div><strong>راهکار:</strong> {err.solutionFa}</div>
                  </div>

                  {isOpen && (
                    <div className="p-3 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-2">
                      <div className="ltr-box text-[11px] text-slate-700 dark:text-slate-200">
                        {err.techDetails}
                      </div>
                      {err.cmdFix && (
                        <div className="flex items-center justify-between gap-2 p-2 rounded bg-slate-900 text-teal-300 ltr-box text-[11px]">
                          <code className="overflow-x-auto">{err.cmdFix}</code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(copyId, err.cmdFix || '')}
                            className="px-2 py-1 rounded bg-slate-800 text-white shrink-0 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === copyId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === copyId ? 'کپی شد' : 'کپی دستور'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
