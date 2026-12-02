import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Grid,
  List,
  Mic,
  Play,
  Plus,
  Save,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { StudioSettings, TTSParams, VoiceActor, VoiceSample } from '../../types/studio';
import {
  DEFAULT_TTS_PARAMS,
  SAMPLE_EMOTIONS_LIST,
  VOICE_TRAITS_LIST,
} from '../../data/studioDefaults';
import { synthesizeOfflineSpeechSegment } from '../../utils/audioEngine';
import { ActorPortrait } from '../BrandVisuals';

interface VoiceLibraryTabProps {
  actors: VoiceActor[];
  onChangeActors: (next: VoiceActor[]) => void;
  settings: StudioSettings;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}

export const VoiceLibraryTab: React.FC<VoiceLibraryTabProps> = ({
  actors,
  onChangeActors,
  settings,
  onLog,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedActorId, setSelectedActorId] = useState<string>(actors[0]?.id || '');

  // Simultaneous multi-filters (§13)
  const [searchQ, setSearchQ] = useState('');
  const [filterGender, setFilterGender] = useState<string>('all');
  const [filterPitch, setFilterPitch] = useState<string>('all');
  const [filterTrait, setFilterTrait] = useState<string>('all');
  const [filterHasPhoto, setFilterHasPhoto] = useState(false);
  const [filterHasEmotionSample, setFilterHasEmotionSample] = useState(false);

  // Sample test strictly inside library (§13)
  const [testText, setTestText] = useState(
    'سلام، این یک آزمایش صدای استودیویی در سامانه دوبله فارسی برای تایید کیفیت مرجع است.'
  );
  const [testParams, setTestParams] = useState<TTSParams>({ ...DEFAULT_TTS_PARAMS });
  const [testAudioUrl, setTestAudioUrl] = useState<string | null>(null);
  const [customTraitInput, setCustomTraitInput] = useState('');
  const [newSampleEmotion, setNewSampleEmotion] = useState('عادی');
  const [newSampleTitle, setNewSampleTitle] = useState('');

  // Live microphone recording for custom voice sample
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);

  const selectedActor = useMemo(
    () => actors.find((a) => a.id === selectedActorId) || actors[0] || null,
    [actors, selectedActorId]
  );

  const filteredActors = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return actors.filter((a) => {
      if (
        q &&
        !(
          a.name.toLowerCase().includes(q) ||
          a.stageName.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q) ||
          a.useCases.some((u) => u.toLowerCase().includes(q)) ||
          a.traits.some((t) => t.toLowerCase().includes(q))
        )
      ) {
        return false;
      }
      if (filterGender !== 'all' && a.gender !== filterGender) return false;
      if (filterPitch !== 'all' && a.pitchLevel !== filterPitch) return false;
      if (filterTrait !== 'all' && !a.traits.includes(filterTrait)) return false;
      if (filterHasPhoto && !a.avatarUrl) return false;
      if (filterHasEmotionSample && !a.samples.some((s) => s.emotion !== 'عادی')) return false;
      return true;
    });
  }, [actors, searchQ, filterGender, filterPitch, filterTrait, filterHasPhoto, filterHasEmotionSample]);

  const updateSelectedActor = (patch: Partial<VoiceActor>) => {
    if (!selectedActor) return;
    onChangeActors(
      actors.map((a) => (a.id === selectedActor.id ? { ...a, ...patch } : a))
    );
  };

  const handleAddActor = () => {
    const nextNum = actors.length + 1;
    const id = `Actor${String(nextNum).padStart(2, '0')}`;
    const newActor: VoiceActor = {
      id,
      name: `دوبلر جدید ${nextNum}`,
      stageName: id,
      gender: 'نامشخص',
      approxAge: '۳۰ سال',
      language: 'فارسی',
      accent: 'تهرانی استاندارد',
      voiceType: 'متوسط',
      pitchLevel: 'متوسط',
      bio: 'پروفایل دوبلر تازه ایجاد شده؛ نمونه صوتی مرجع اضافه کنید.',
      useCases: ['دوبله فیلم'],
      traits: ['گرم', 'شفاف'],
      avatarColor: '#0f766e',
      baseFreqHz: 150,
      samples: [],
      defaultParams: { ...DEFAULT_TTS_PARAMS },
    };
    onChangeActors([...actors, newActor]);
    setSelectedActorId(id);
    onLog('info', 'VoiceLibrary', `پروفایل دوبلر جدید با شناسه ${id} ایجاد شد.`);
  };

  const handleDeleteActor = (id: string) => {
    if (actors.length <= 1) return;
    const remaining = actors.filter((a) => a.id !== id);
    onChangeActors(remaining);
    if (selectedActorId === id) setSelectedActorId(remaining[0].id);
    onLog('warning', 'VoiceLibrary', `دوبلر ${id} از کتابخانه حذف شد.`);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedActor) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateSelectedActor({ avatarUrl: String(reader.result) });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSampleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedActor) return;
    const url = URL.createObjectURL(file);
    const ext = file.name.split('.').pop()?.toUpperCase();
    const format: VoiceSample['format'] =
      ext === 'MP3' || ext === 'FLAC' || ext === 'OGG' || ext === 'M4A' ? ext : 'WAV';
    const sample: VoiceSample = {
      id: `s_${Date.now()}`,
      title: newSampleTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
      description: `آپلود محلی (${(file.size / 1024).toFixed(0)} KB)`,
      durationSec: 6.5,
      emotion: newSampleEmotion,
      useCase: newSampleEmotion === 'عادی' ? 'مرجع' : `احساسی (${newSampleEmotion})`,
      format,
      audioUrl: url,
      isDefault: selectedActor.samples.length === 0,
      isApproved: false,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    updateSelectedActor({ samples: [...selectedActor.samples, sample] });
    setNewSampleTitle('');
    onLog('success', 'VoiceLibrary', `نمونه صوتی «${sample.title}» برای ${selectedActor.name} ثبت شد.`);
    e.target.value = '';
  };

  const handleToggleRecording = async () => {
    if (!selectedActor) return;
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const sample: VoiceSample = {
          id: `rec_${Date.now()}`,
          title: newSampleTitle.trim() || `ضبط میکروفون (${newSampleEmotion})`,
          description: 'ضبط مستقیم در استودیو',
          durationSec: 5.0,
          emotion: newSampleEmotion,
          useCase: 'مرجع ضبط‌شده',
          format: 'WAV',
          audioUrl: url,
          isDefault: selectedActor.samples.length === 0,
          createdAt: new Date().toLocaleDateString('fa-IR'),
        };
        updateSelectedActor({ samples: [...selectedActor.samples, sample] });
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
    } catch {
      onLog('error', 'VoiceLibrary', 'دسترسی به میکروفون مرورگر مجاز نبود یا میکروفون متصل نیست.');
    }
  };

  const handlePlayActorPreview = (actor: VoiceActor, customUrl?: string) => {
    if (customUrl) {
      new Audio(customUrl).play().catch(() => {});
      return;
    }
    const synth = synthesizeOfflineSpeechSegment(
      `سلام، من ${actor.name} هستم؛ نمونه صدای استودیو دوبله.`,
      actor,
      actor.defaultParams
    );
    const audio = new Audio(synth.url);
    audio.play().catch(() => {});
    audio.onended = () => URL.revokeObjectURL(synth.url);
  };

  const handleRunLibraryTest = () => {
    if (!selectedActor || !testText.trim()) return;
    const synth = synthesizeOfflineSpeechSegment(testText, selectedActor, testParams);
    setTestAudioUrl(synth.url);
    onLog('success', 'VoiceLibrary', `تست نمونه برای ${selectedActor.name} با موفقیت تولید شد.`);
  };

  const handleApproveTestAsSample = () => {
    if (!selectedActor || !testAudioUrl) return;
    const approved: VoiceSample = {
      id: `approved_${Date.now()}`,
      title: `نمونه تاییدشده (${new Date().toLocaleTimeString('fa-IR')})`,
      description: 'تاییدشده در بخش تست کتابخانه دوبلرها',
      durationSec: 4.5,
      emotion: 'عادی',
      useCase: 'نمونه تاییدشده',
      format: 'WAV',
      audioUrl: testAudioUrl,
      isApproved: true,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    updateSelectedActor({
      samples: [...selectedActor.samples, approved],
      defaultParams: { ...testParams },
    });
    onLog('success', 'VoiceLibrary', `نمونه تاییدشده و تنظیمات موفق برای ${selectedActor.name} ذخیره شد.`);
  };

  const toggleTrait = (trait: string) => {
    if (!selectedActor) return;
    const has = selectedActor.traits.includes(trait);
    updateSelectedActor({
      traits: has
        ? selectedActor.traits.filter((t) => t !== trait)
        : [...selectedActor.traits, trait],
    });
  };

  return (
    <div className="space-y-4">
      {/* Filter & Actions Bar (§13) */}
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">کتابخانه دوبلرها و پروفایل‌های صوتی ({filteredActors.length} از {actors.length})</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              شناسایی تمام پوشه‌های <span className="ltr-box">Voices/</span> · مدیریت نمونه‌های مرجع، احساسی و تست صدای اختصاصی
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-[#f1f5f9] dark:bg-[#223249] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-8 px-2.5 rounded-md text-xs inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white dark:bg-[#172336] font-semibold shadow-sm' : ''
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>کارتی</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-8 px-2.5 rounded-md text-xs inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'list' ? 'bg-white dark:bg-[#172336] font-semibold shadow-sm' : ''
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>ردیفی</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddActor}
              className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>افزودن دوبلر جدید</span>
            </button>
          </div>
        </div>

        {/* Simultaneous Multi-Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="جستجوی نام، شناسه، کاربرد یا خصوصیت..."
              className="w-full h-9 pr-8 pl-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
            />
          </div>
          <select
            value={filterGender}
            onChange={(e) => setFilterGender(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
          >
            <option value="all">همه جنسیت‌ها</option>
            <option value="آقا">آقا</option>
            <option value="خانم">خانم</option>
            <option value="نامشخص">نامشخص</option>
          </select>
          <select
            value={filterPitch}
            onChange={(e) => setFilterPitch(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
          >
            <option value="all">همه زیر و بمی‌ها</option>
            <option value="بسیار بم">بسیار بم</option>
            <option value="بم">بم</option>
            <option value="متوسط">متوسط</option>
            <option value="زیر">زیر</option>
            <option value="بسیار زیر">بسیار زیر</option>
          </select>
          <select
            value={filterTrait}
            onChange={(e) => setFilterTrait(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
          >
            <option value="all">همه خصوصیات</option>
            {VOICE_TRAITS_LIST.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <div className="flex items-center gap-3 px-2">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={filterHasPhoto}
                onChange={(e) => setFilterHasPhoto(e.target.checked)}
              />
              <span>دارای عکس</span>
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={filterHasEmotionSample}
                onChange={(e) => setFilterHasEmotionSample(e.target.checked)}
              />
              <span>نمونه احساسی</span>
            </label>
          </div>
        </div>
      </section>

      {/* Main Split: Library List/Cards + Selected Actor Editor & Sample Test */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7">
          {viewMode === 'grid' ? (
            <div
              className="grid gap-3"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, Math.min(3, settings.ui.dubberCardCols))}, minmax(0, 1fr))`,
              }}
            >
              {filteredActors.map((actor) => {
                const isSelected = selectedActor?.id === actor.id;
                return (
                  <div
                    key={actor.id}
                    className={`rounded-xl p-3.5 bg-white dark:bg-[#172336] border transition-colors ${
                      isSelected
                        ? 'border-[#0d9488] ring-1 ring-[#0d9488]/40'
                        : 'border-slate-200 dark:border-[#2a3c56]'
                    }`}
                  >
                    <div className="flex flex-col items-center text-center">
                      <ActorPortrait
                        actor={actor}
                        slot={{
                          ...settings.imageSlots.dubberCard,
                          width: Math.min(110, settings.imageSlots.dubberCard.width),
                          height: Math.min(110, settings.imageSlots.dubberCard.height),
                        }}
                      />
                      <h3 className="mt-2.5 text-sm font-bold">{actor.name}</h3>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="ltr-box">{actor.id}</span> · {actor.gender} · {actor.pitchLevel}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                        {actor.traits.slice(0, 4).join(' · ')}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {actor.samples.length} نمونه صوتی · {actor.voiceType}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePlayActorPreview(actor)}
                        className="h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>پخش</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedActorId(actor.id);
                          setTestParams({ ...actor.defaultParams });
                        }}
                        className={`flex-1 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0f766e] text-white'
                            : 'bg-[#f1f5f9] dark:bg-[#223249] hover:bg-[#0f766e] hover:text-white'
                        }`}
                      >
                        {isSelected ? 'در حال ویرایش' : 'انتخاب و تنظیمات'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-[#f1f5f9] dark:bg-[#223249] text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-2.5">دوبلر</th>
                    <th className="p-2.5">جنسیت / زیر و بمی</th>
                    <th className="p-2.5">خصوصیات</th>
                    <th className="p-2.5">نمونه‌ها</th>
                    <th className="p-2.5">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56]">
                  {filteredActors.map((actor) => (
                    <tr
                      key={actor.id}
                      className={selectedActor?.id === actor.id ? 'bg-teal-50/60 dark:bg-teal-950/20' : ''}
                    >
                      <td className="p-2.5 font-semibold">
                        <div className="flex items-center gap-2">
                          <ActorPortrait actor={actor} slot={{ ...settings.imageSlots.actorAssign, width: 40, height: 40 }} />
                          <div>
                            <div>{actor.name}</div>
                            <div className="text-[11px] text-slate-400 ltr-box">{actor.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-2.5">{actor.gender} · {actor.pitchLevel}</td>
                      <td className="p-2.5 max-w-[180px] truncate">{actor.traits.join('، ')}</td>
                      <td className="p-2.5 tabular-nums">{actor.samples.length}</td>
                      <td className="p-2.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePlayActorPreview(actor)}
                            className="h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer"
                          >
                            پخش
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedActorId(actor.id);
                              setTestParams({ ...actor.defaultParams });
                            }}
                            className="h-7 px-2.5 rounded bg-[#0f766e] text-white cursor-pointer"
                          >
                            انتخاب
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Panel: Selected Voice Actor Full Editor & Dedicated Library Sample Test (§13) */}
        {selectedActor && (
          <section className="xl:col-span-5 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#2a3c56]">
              <div className="flex items-center gap-3">
                <ActorPortrait
                  actor={selectedActor}
                  slot={{ ...settings.imageSlots.profile, width: 76, height: 76 }}
                />
                <div>
                  <h3 className="text-base font-bold">{selectedActor.name}</h3>
                  <div className="text-xs text-slate-500 ltr-box">Voices/{selectedActor.id}/Profile.json</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <label className="h-7 px-2.5 rounded-lg text-[11px] bg-[#f1f5f9] dark:bg-[#223249] inline-flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>تغییر عکس</span>
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                    </label>
                    {actors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteActor(selectedActor.id)}
                        className="h-7 px-2 rounded-lg text-[11px] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Profile Metadata Inputs */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">نام دوبلر</span>
                <input
                  type="text"
                  value={selectedActor.name}
                  onChange={(e) => updateSelectedActor({ name: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">نام هنری / انگلیسی</span>
                <input
                  type="text"
                  value={selectedActor.stageName}
                  onChange={(e) => updateSelectedActor({ stageName: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">جنسیت</span>
                <select
                  value={selectedActor.gender}
                  onChange={(e) =>
                    updateSelectedActor({ gender: e.target.value as VoiceActor['gender'] })
                  }
                  className="w-full h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                >
                  <option value="آقا">آقا</option>
                  <option value="خانم">خانم</option>
                  <option value="نامشخص">نامشخص</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">سن تقریبی (ثبت دستی)</span>
                <input
                  type="text"
                  value={selectedActor.approxAge}
                  onChange={(e) => updateSelectedActor({ approxAge: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">زیر و بمی صدا</span>
                <select
                  value={selectedActor.pitchLevel}
                  onChange={(e) =>
                    updateSelectedActor({ pitchLevel: e.target.value as VoiceActor['pitchLevel'] })
                  }
                  className="w-full h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                >
                  <option value="بسیار بم">بسیار بم</option>
                  <option value="بم">بم</option>
                  <option value="متوسط">متوسط</option>
                  <option value="زیر">زیر</option>
                  <option value="بسیار زیر">بسیار زیر</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">لهجه / نوع صدا</span>
                <input
                  type="text"
                  value={selectedActor.voiceType}
                  onChange={(e) => updateSelectedActor({ voiceType: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
              </label>
            </div>

            {/* Multi-select Traits + Custom Trait */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold">خصوصیات چندانتخابی صدا</div>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
                {VOICE_TRAITS_LIST.map((trait) => {
                  const active = selectedActor.traits.includes(trait);
                  return (
                    <button
                      key={trait}
                      type="button"
                      onClick={() => toggleTrait(trait)}
                      className={`px-2 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0f766e] text-white'
                          : 'bg-white dark:bg-[#172336] text-slate-600 dark:text-slate-300 hover:border-[#0d9488]'
                      }`}
                    >
                      {trait}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customTraitInput}
                  onChange={(e) => setCustomTraitInput(e.target.value)}
                  placeholder="افزودن ویژگی سفارشی..."
                  className="flex-1 h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = customTraitInput.trim();
                    if (v && !selectedActor.traits.includes(v)) {
                      updateSelectedActor({ traits: [...selectedActor.traits, v] });
                      setCustomTraitInput('');
                    }
                  }}
                  className="h-8 px-3 rounded-lg text-xs bg-[#0f766e] text-white cursor-pointer"
                >
                  افزودن
                </button>
              </div>
            </div>

            {/* Voice Samples (Reference + Emotional) */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#2a3c56]">
              <div className="text-xs font-bold">نمونه‌های صوتی مرجع و احساسی ({selectedActor.samples.length})</div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <input
                  type="text"
                  value={newSampleTitle}
                  onChange={(e) => setNewSampleTitle(e.target.value)}
                  placeholder="عنوان نمونه جدید..."
                  className="h-8 px-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                />
                <select
                  value={newSampleEmotion}
                  onChange={(e) => setNewSampleEmotion(e.target.value)}
                  className="h-8 px-2 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
                >
                  {SAMPLE_EMOTIONS_LIST.map((em) => (
                    <option key={em} value={em}>{em}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <label className="h-8 px-3 rounded-lg text-xs bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>آپلود WAV/MP3/FLAC/OGG/M4A</span>
                  <input
                    type="file"
                    accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a"
                    onChange={handleSampleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className={`h-8 px-3 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer ${
                    isRecording
                      ? 'bg-red-600 text-white'
                      : 'bg-[#f1f5f9] dark:bg-[#223249] hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isRecording ? 'توقف ضبط' : 'ضبط میکروفون'}</span>
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 dark:divide-[#2a3c56] text-xs">
                {selectedActor.samples.map((s) => (
                  <div key={s.id} className="py-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {s.title} {s.isDefault ? '· مرجع پیش‌فرض' : ''} {s.isApproved ? '· تاییدشده' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {s.emotion} · {s.format} · {s.durationSec} ثانیه
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePlayActorPreview(selectedActor, s.audioUrl)}
                        className="h-7 px-2 rounded bg-[#f1f5f9] dark:bg-[#223249] cursor-pointer"
                        title="پخش مستقل"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedActor({
                            samples: selectedActor.samples.filter((x) => x.id !== s.id),
                          })
                        }
                        className="h-7 px-2 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title="حذف نمونه"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dedicated Library Sample Test (§13: Only inside Voice Library) */}
            <div className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] space-y-2.5 text-xs">
              <div className="font-bold flex items-center justify-between">
                <span>تست اختصاصی نمونه و تایید پارامتر (ویژه کتابخانه)</span>
                <span className="text-[11px] text-slate-500">مقایسه اصل و خروجی</span>
              </div>
              <textarea
                rows={2}
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                className="w-full p-2 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
              />
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-0.5">
                  <span className="ltr-box text-[11px]">Exag: {testParams.exaggeration}</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1.2}
                    step={0.05}
                    value={testParams.exaggeration}
                    onChange={(e) => setTestParams({ ...testParams, exaggeration: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="ltr-box text-[11px]">CFG: {testParams.cfgWeight}</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={testParams.cfgWeight}
                    onChange={(e) => setTestParams({ ...testParams, cfgWeight: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="ltr-box text-[11px]">Speed: {testParams.speed}</span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={testParams.speed}
                    onChange={(e) => setTestParams({ ...testParams, speed: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunLibraryTest}
                  className="h-8 px-3 rounded-lg bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>تولید تست</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayActorPreview(selectedActor)}
                  className="h-8 px-3 rounded-lg bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] cursor-pointer"
                >
                  پخش مرجع اصلی
                </button>
                {testAudioUrl && (
                  <button
                    type="button"
                    onClick={handleApproveTestAsSample}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ثبت نمونه تاییدشده و ذخیره تنظیمات</span>
                  </button>
                )}
              </div>
              {testAudioUrl && <audio src={testAudioUrl} controls className="w-full h-8" />}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    updateSelectedActor({ defaultParams: { ...testParams } });
                    onLog('success', 'VoiceLibrary', `تنظیمات پیش‌فرض ${selectedActor.name} ذخیره شد.`);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f766e] dark:text-[#2dd4bf] hover:underline cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>ذخیره پارامترها در پروفایل</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
