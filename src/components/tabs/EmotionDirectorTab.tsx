import React, { useState } from 'react';
import { ArrowUpLeft, Play, Sparkles } from 'lucide-react';
import { EmotionPreset, TTSParams, VoiceActor } from '../../types/studio';
import { synthesizeOfflineSpeechSegment } from '../../utils/audioEngine';

interface EmotionDirectorTabProps {
  emotions: EmotionPreset[];
  actors: VoiceActor[];
  currentParams: TTSParams;
  onApplyToTTS: (params: TTSParams, emotionLabel: string) => void;
}

interface MultiTake {
  label: string;
  seed: number;
  url: string;
  durationMs: number;
}

export const EmotionDirectorTab: React.FC<EmotionDirectorTabProps> = ({
  emotions,
  actors,
  currentParams,
  onApplyToTTS,
}) => {
  const [selectedId, setSelectedId] = useState<string>(emotions[0]?.id || 'neutral');
  const [actorId, setActorId] = useState<string>(actors[0]?.id || 'Actor01');
  const [sampleText, setSampleText] = useState(
    'باورم نمی‌شود این اتفاق دقیقاً الان افتاده باشد؛ باید سریع تصمیم بگیریم!'
  );
  const [draft, setDraft] = useState<EmotionPreset>(emotions[0]);
  const [takes, setTakes] = useState<MultiTake[]>([]);

  const handleSelectEmotion = (preset: EmotionPreset) => {
    setSelectedId(preset.id);
    setDraft({ ...preset });
    setTakes([]);
  };

  const handleGenerateMultiTakes = () => {
    const actor = actors.find((a) => a.id === actorId) || actors[0];
    if (!actor || !sampleText.trim()) return;
    const seeds = [101, 404, 808];
    const generated: MultiTake[] = seeds.map((seed, idx) => {
      const synth = synthesizeOfflineSpeechSegment(sampleText, actor, {
        ...currentParams,
        exaggeration: Number((draft.exaggeration + (idx - 1) * 0.06).toFixed(2)),
        cfgWeight: draft.cfgWeight,
        temperature: draft.temperature,
        speed: draft.speed,
        pitch: draft.pitch,
        gain: draft.gain,
        pause: draft.pause,
        seed,
      });
      return {
        label: `برداشت ${idx + 1} (Seed ${seed})`,
        seed,
        url: synth.url,
        durationMs: synth.durationMs,
      };
    });
    setTakes(generated);
  };

  const handleApply = (seed = -1) => {
    onApplyToTTS(
      {
        ...currentParams,
        exaggeration: draft.exaggeration,
        cfgWeight: draft.cfgWeight,
        temperature: draft.temperature,
        speed: draft.speed,
        pitch: draft.pitch,
        gain: draft.gain,
        pause: draft.pause,
        seed,
      },
      draft.labelFa
    );
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
        <div>
          <h2 className="text-base font-bold">کارگردانی احساسات و لحن (Emotion Director)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            انتخاب از ۲۲ حالت احساسی استاندارد فارسی؛ مقادیر زیر تجربی هستند (نه کنترل قطعی) و برای دقیق‌ترین انتقال احساس، استفاده از نمونه صوتی احساسی مرجع در کتابخانه دوبلرها در اولویت است.
          </p>
        </div>

        {/* 22 Emotion Grid (§16) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
          {emotions.map((em) => {
            const active = selectedId === em.id;
            return (
              <button
                key={em.id}
                type="button"
                onClick={() => handleSelectEmotion(em)}
                className={`p-2.5 rounded-xl text-center transition-colors border cursor-pointer ${
                  active
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-[#f1f5f9] dark:bg-[#223249] border-transparent hover:border-[#0d9488]/50'
                }`}
              >
                <div className="text-lg leading-none">{em.emoji}</div>
                <div className="mt-1.5 text-xs font-semibold truncate">{em.labelFa}</div>
                <div className={`text-[10px] ltr-box truncate ${active ? 'text-teal-100' : 'text-slate-500'}`}>
                  {em.labelEn}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Sliders & Multi-Take Audition */}
        <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                {draft.emoji} تنظیم دقیق حالت «{draft.labelFa}»
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{draft.notes}</p>
            </div>
            <button
              type="button"
              onClick={() => handleApply(-1)}
              className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUpLeft className="w-3.5 h-3.5" />
              <span>اعمال به صفحه تولید گفتار</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                { key: 'exaggeration', label: 'Exaggeration', min: 0.1, max: 1.2, step: 0.05 },
                { key: 'cfgWeight', label: 'CFG Weight', min: 0.1, max: 1.0, step: 0.05 },
                { key: 'temperature', label: 'Temperature', min: 0.2, max: 1.1, step: 0.05 },
                { key: 'speed', label: 'Speed', min: 0.75, max: 1.35, step: 0.02 },
                { key: 'pitch', label: 'Pitch', min: -5, max: 5, step: 0.5 },
                { key: 'gain', label: 'Gain (dB)', min: -8, max: 8, step: 0.5 },
                { key: 'pause', label: 'Pause (sec)', min: 0.05, max: 0.8, step: 0.02 },
              ] as const
            ).map((f) => (
              <label key={f.key} className="space-y-1 p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249]">
                <div className="flex justify-between">
                  <span className="ltr-box text-[11px]">{f.label}</span>
                  <span className="ltr-box font-bold tabular-nums text-[#0f766e] dark:text-[#2dd4bf]">
                    {draft[f.key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={draft[f.key]}
                  onChange={(e) => setDraft({ ...draft, [f.key]: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </label>
            ))}
          </div>

          {/* Multi-Take Comparison (§16: تست چند نسخه و انتخاب بهترین) */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#2a3c56] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">آزمون چند برداشت همزمان (انتخاب بهترین اجرا)</span>
              <select
                value={actorId}
                onChange={(e) => setActorId(e.target.value)}
                className="h-8 px-2.5 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              >
                {actors.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                className="flex-1 h-9 px-3 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] border border-slate-300 dark:border-[#2a3c56]"
              />
              <button
                type="button"
                onClick={handleGenerateMultiTakes}
                className="h-9 px-3.5 rounded-lg text-xs font-medium bg-[#0f766e] hover:bg-[#0d9488] text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تولید ۳ برداشت</span>
              </button>
            </div>

            {takes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {takes.map((t) => (
                  <div key={t.seed} className="p-2.5 rounded-lg bg-[#f1f5f9] dark:bg-[#223249] space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>{t.label}</span>
                      <span className="tabular-nums text-[11px] text-slate-500">
                        {(t.durationMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <audio src={t.url} controls className="w-full h-8" />
                    <button
                      type="button"
                      onClick={() => handleApply(t.seed)}
                      className="w-full h-7 rounded text-[11px] font-medium bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56] hover:border-[#0d9488] cursor-pointer"
                    >
                      انتخاب این برداشت
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Reference Experimental Presets Table (§16) */}
        <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-3">
          <h3 className="text-sm font-bold">جدول مرجع مقادیر تجربی احساسات</h3>
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#f1f5f9] dark:bg-[#223249] sticky top-0">
                <tr>
                  <th className="p-2">حالت</th>
                  <th className="p-2 ltr-box">Exag.</th>
                  <th className="p-2 ltr-box">CFG</th>
                  <th className="p-2 ltr-box">Temp.</th>
                  <th className="p-2 ltr-box">Speed</th>
                  <th className="p-2">اعمال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#2a3c56] tabular-nums">
                {emotions.slice(0, 12).map((em) => (
                  <tr key={em.id} className={selectedId === em.id ? 'bg-teal-50/60 dark:bg-teal-950/20' : ''}>
                    <td className="p-2 font-medium whitespace-nowrap">{em.emoji} {em.labelFa}</td>
                    <td className="p-2 ltr-box">{em.exaggeration.toFixed(2)}</td>
                    <td className="p-2 ltr-box">{em.cfgWeight.toFixed(2)}</td>
                    <td className="p-2 ltr-box">{em.temperature.toFixed(2)}</td>
                    <td className="p-2 ltr-box">{em.speed.toFixed(2)}</td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => handleSelectEmotion(em)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        title="انتخاب"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
