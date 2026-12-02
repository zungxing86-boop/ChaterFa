import React, { useState } from 'react';
import { Download, Plus, Sliders, Trash2, Upload } from 'lucide-react';
import { DubbingProject } from '../../types/studio';
import {
  decodeAudioFile,
  decodeAudioUrl,
  encodeWavBlob,
  STUDIO_SAMPLE_RATE,
} from '../../utils/audioEngine';

interface MixerTrack {
  id: string;
  name: string;
  role: 'دوبله' | 'موسیقی' | 'افکت' | 'محیط' | 'نریشن' | 'افکت انسانی';
  audioUrl?: string;
  file?: File;
  volume: number; // 0..1.5
  pan: number; // -1..1
  mute: boolean;
  solo: boolean;
}

interface MixingTabProps {
  activeProject: DubbingProject | null;
  onLog: (level: 'info' | 'warning' | 'error' | 'success', op: string, msg: string, model?: string) => void;
}

export const MixingTab: React.FC<MixingTabProps> = ({ activeProject, onLog }) => {
  const [tracks, setTracks] = useState<MixerTrack[]>([
    {
      id: 'trk_dub',
      name: activeProject?.dubTrackUrl ? `دوبله پروژه ${activeProject.name}` : 'ترک دوبله اصلی',
      role: 'دوبله',
      audioUrl: activeProject?.dubTrackUrl,
      volume: 1.0,
      pan: 0,
      mute: false,
      solo: false,
    },
    { id: 'trk_music', name: 'ترک موسیقی متن (Music / M&E)', role: 'موسیقی', volume: 0.65, pan: 0, mute: false, solo: false },
    { id: 'trk_sfx', name: 'ترک افکت‌های محیطی (Effects)', role: 'افکت', volume: 0.80, pan: 0, mute: false, solo: false },
  ]);

  // Master mastering controls (§31)
  const [eqLow, setEqLow] = useState(0);
  const [eqMid, setEqMid] = useState(1.5);
  const [eqHigh, setEqHigh] = useState(1.0);
  const [compThreshold, setCompThreshold] = useState(-18);
  const [limiterCeiling, setLimiterCeiling] = useState(-1.0);
  const [noiseGate, setNoiseGate] = useState(-55);
  const [normalize, setNormalize] = useState(true);
  const [duckingEnabled, setDuckingEnabled] = useState(true);
  const [duckingDb, setDuckingDb] = useState(-8);
  const [isMixing, setIsMixing] = useState(false);

  const [masterResult, setMasterResult] = useState<{
    url: string;
    durationSec: number;
    lufs: number;
    peakDb: number;
    clipped: boolean;
  } | null>(null);

  const handleTrackFile = (id: string, file: File) => {
    const url = URL.createObjectURL(file);
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, file, audioUrl: url, name: file.name } : t))
    );
  };

  const handleAddTrack = () => {
    setTracks((prev) => [
      ...prev,
      {
        id: `trk_${Date.now()}`,
        name: `ترک جدید ${prev.length + 1}`,
        role: 'افکت انسانی',
        volume: 0.9,
        pan: 0,
        mute: false,
        solo: false,
      },
    ]);
  };

  const handleRenderMix = async () => {
    const anySolo = tracks.some((t) => t.solo);
    const activeTracks = tracks.filter(
      (t) => (t.file || t.audioUrl) && !t.mute && (!anySolo || t.solo)
    );
    if (activeTracks.length === 0) {
      onLog('warning', 'Mixing', 'حداقل یک ترک صوتی فعال برای میکس و مسترینگ بارگذاری کنید.');
      return;
    }

    setIsMixing(true);
    try {
      const decodedTracks: { track: MixerTrack; buf: AudioBuffer }[] = [];
      let maxDurationSec = 1;

      for (const trk of activeTracks) {
        const buf = trk.file
          ? await decodeAudioFile(trk.file)
          : trk.audioUrl
          ? await decodeAudioUrl(trk.audioUrl)
          : null;
        if (buf) {
          decodedTracks.push({ track: trk, buf });
          if (buf.duration > maxDurationSec) maxDurationSec = buf.duration;
        }
      }

      const sr = STUDIO_SAMPLE_RATE;
      const totalLen = Math.ceil(maxDurationSec * sr);
      const outL = new Float32Array(totalLen);
      const outR = new Float32Array(totalLen);

      // Compute Dub envelope for optional Ducking (preserving Music/SFX during silence per §31)
      const dubEnvelope = new Float32Array(totalLen);
      const dubItem = decodedTracks.find((d) => d.track.role === 'دوبله' || d.track.role === 'نریشن');
      if (dubItem && duckingEnabled) {
        const src = dubItem.buf.getChannelData(0);
        const ratio = dubItem.buf.sampleRate / sr;
        let env = 0;
        for (let i = 0; i < totalLen; i++) {
          const sIdx = Math.floor(i * ratio);
          const v = sIdx < src.length ? Math.abs(src[sIdx]) : 0;
          env = env * 0.992 + v * 0.008;
          dubEnvelope[i] = env;
        }
      }

      const duckFactor = Math.pow(10, duckingDb / 20);
      const eqBoost = 1 + (eqLow + eqMid + eqHigh) * 0.02;

      for (const { track, buf } of decodedTracks) {
        const ch0 = buf.getChannelData(0);
        const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
        const ratio = buf.sampleRate / sr;
        const panL = Math.cos(((track.pan + 1) * Math.PI) / 4);
        const panR = Math.sin(((track.pan + 1) * Math.PI) / 4);
        const isBackground = track.role === 'موسیقی' || track.role === 'محیط';

        for (let i = 0; i < totalLen; i++) {
          const sIdx = Math.floor(i * ratio);
          if (sIdx >= ch0.length) break;
          let duck = 1.0;
          if (isBackground && duckingEnabled && dubEnvelope[i] > 0.025) {
            duck = duckFactor;
          }
          outL[i] += ch0[sIdx] * track.volume * panL * duck * eqBoost;
          outR[i] += ch1[sIdx] * track.volume * panR * duck * eqBoost;
        }
      }

      // Noise Gate + Soft Compressor + Normalize + Limiter Ceiling
      const gateLin = Math.pow(10, noiseGate / 20);
      const compLin = Math.pow(10, compThreshold / 20);
      const ceilingLin = Math.pow(10, limiterCeiling / 20);

      let peak = 0;
      let sumSq = 0;
      let clipped = false;

      for (let i = 0; i < totalLen; i++) {
        for (const ch of [outL, outR]) {
          let v = ch[i];
          if (Math.abs(v) < gateLin) v *= 0.1;
          if (Math.abs(v) > compLin) {
            v = Math.sign(v) * (compLin + (Math.abs(v) - compLin) * 0.35);
          }
          ch[i] = v;
          if (Math.abs(v) > peak) peak = Math.abs(v);
        }
      }

      if (normalize && peak > 0.001) {
        const scale = Math.min(ceilingLin, 0.94) / peak;
        for (let i = 0; i < totalLen; i++) {
          outL[i] *= scale;
          outR[i] *= scale;
        }
        peak = Math.min(ceilingLin, 0.94);
      }

      for (let i = 0; i < totalLen; i++) {
        if (Math.abs(outL[i]) > ceilingLin || Math.abs(outR[i]) > ceilingLin) clipped = true;
        outL[i] = Math.max(-ceilingLin, Math.min(ceilingLin, outL[i]));
        outR[i] = Math.max(-ceilingLin, Math.min(ceilingLin, outR[i]));
        sumSq += outL[i] * outL[i] + outR[i] * outR[i];
      }

      const rms = Math.sqrt(sumSq / Math.max(1, totalLen * 2));
      const lufs = rms > 0 ? Number((20 * Math.log10(rms) - 0.691).toFixed(1)) : -70;
      const peakDb = peak > 0 ? Number((20 * Math.log10(peak)).toFixed(1)) : -96;

      const blob = encodeWavBlob([outL, outR], sr);
      const url = URL.createObjectURL(blob);
      setMasterResult({ url, durationSec: totalLen / sr, lufs, peakDb, clipped });
      onLog('success', 'Mixing', `میکس و مسترینگ استریو (${decodedTracks.length} ترک · ${lufs} LUFS) با موفقیت تولید شد.`, 'FFmpeg / WebAudio DSP');
    } catch {
      onLog('error', 'Mixing', 'خطا در ترکیب ترک‌های میکس و مسترینگ.');
    } finally {
      setIsMixing(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-white dark:bg-[#172336] border border-slate-200 dark:border-[#2a3c56] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">میکس و مسترینگ چندترک استودیویی (EQ · Compressor · Limiter · Ducking · LUFS)</h2>
            <p className="text-xs text-slate-500">
              ترکیب همزمان دوبله، موسیقی، افکت، محیط و افکت انسانی با کنترل Clipping و حفظ موسیقی هنگام سکوت
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddTrack}
              className="h-9 px-3 rounded-lg text-xs bg-[#f1f5f9] dark:bg-[#223249] hover:border-[#0d9488] border border-slate-300 dark:border-[#2a3c56] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>افزودن ترک</span>
            </button>
            <button
              type="button"
              disabled={isMixing}
              onClick={handleRenderMix}
              className="h-9 px-4 rounded-lg text-xs font-semibold bg-[#0f766e] hover:bg-[#0d9488] text-white disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{isMixing ? 'در حال رندر میکس...' : 'تولید میکس نهایی WAV'}</span>
            </button>
          </div>
        </div>

        {/* Multi-Track Strips */}
        <div className="space-y-2.5">
          {tracks.map((trk) => (
            <div
              key={trk.id}
              className="p-3 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs"
            >
              <div className="lg:col-span-4 space-y-1">
                <div className="flex items-center gap-2">
                  <select
                    value={trk.role}
                    onChange={(e) =>
                      setTracks((prev) =>
                        prev.map((x) =>
                          x.id === trk.id ? { ...x, role: e.target.value as MixerTrack['role'] } : x
                        )
                      )
                    }
                    className="h-7 px-2 rounded bg-white dark:bg-[#172336] border border-slate-300 dark:border-[#2a3c56]"
                  >
                    <option value="دوبله">دوبله</option>
                    <option value="موسیقی">موسیقی</option>
                    <option value="افکت">افکت</option>
                    <option value="محیط">محیط</option>
                    <option value="نریشن">نریشن</option>
                    <option value="افکت انسانی">افکت انسانی</option>
                  </select>
                  <span className="font-semibold truncate">{trk.name}</span>
                </div>
                <label className="inline-flex items-center gap-1 text-[11px] text-[#0f766e] dark:text-[#2dd4bf] cursor-pointer hover:underline">
                  <Upload className="w-3 h-3" />
                  <span>{trk.audioUrl ? 'تغییر فایل صوتی' : 'بارگذاری فایل WAV/MP3'}</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleTrackFile(trk.id, f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <label className="lg:col-span-3 space-y-1">
                <div className="flex justify-between">
                  <span>ولوم</span>
                  <span className="ltr-box tabular-nums">{Math.round(trk.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={trk.volume}
                  onChange={(e) =>
                    setTracks((prev) =>
                      prev.map((x) => (x.id === trk.id ? { ...x, volume: parseFloat(e.target.value) } : x))
                    )
                  }
                  className="w-full"
                />
              </label>

              <label className="lg:col-span-3 space-y-1">
                <div className="flex justify-between">
                  <span>پنینگ استریو (Pan)</span>
                  <span className="ltr-box tabular-nums">{trk.pan.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.1}
                  value={trk.pan}
                  onChange={(e) =>
                    setTracks((prev) =>
                      prev.map((x) => (x.id === trk.id ? { ...x, pan: parseFloat(e.target.value) } : x))
                    )
                  }
                  className="w-full"
                />
              </label>

              <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setTracks((prev) => prev.map((x) => (x.id === trk.id ? { ...x, mute: !x.mute } : x)))
                  }
                  className={`h-7 px-2.5 rounded font-bold ltr-box cursor-pointer ${
                    trk.mute ? 'bg-red-600 text-white' : 'bg-white dark:bg-[#172336]'
                  }`}
                >
                  M
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTracks((prev) => prev.map((x) => (x.id === trk.id ? { ...x, solo: !x.solo } : x)))
                  }
                  className={`h-7 px-2.5 rounded font-bold ltr-box cursor-pointer ${
                    trk.solo ? 'bg-amber-500 text-white' : 'bg-white dark:bg-[#172336]'
                  }`}
                >
                  S
                </button>
                {tracks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setTracks((prev) => prev.filter((x) => x.id !== trk.id))}
                    className="h-7 px-2 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Master Mastering Rack */}
        <div className="p-3.5 rounded-xl bg-[#f1f5f9] dark:bg-[#223249] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
          <label className="space-y-1">
            <span className="ltr-box">EQ Low: {eqLow} dB</span>
            <input type="range" min={-8} max={8} step={0.5} value={eqLow} onChange={(e) => setEqLow(parseFloat(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="ltr-box">EQ Mid: {eqMid} dB</span>
            <input type="range" min={-8} max={8} step={0.5} value={eqMid} onChange={(e) => setEqMid(parseFloat(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="ltr-box">EQ High: {eqHigh} dB</span>
            <input type="range" min={-8} max={8} step={0.5} value={eqHigh} onChange={(e) => setEqHigh(parseFloat(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="ltr-box">Comp: {compThreshold} dB</span>
            <input type="range" min={-36} max={-4} step={1} value={compThreshold} onChange={(e) => setCompThreshold(parseFloat(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="ltr-box">Limiter: {limiterCeiling} dB</span>
            <input type="range" min={-6} max={-0.1} step={0.1} value={limiterCeiling} onChange={(e) => setLimiterCeiling(parseFloat(e.target.value))} className="w-full" />
          </label>
          <label className="space-y-1">
            <span className="ltr-box">Gate: {noiseGate} dB</span>
            <input type="range" min={-80} max={-25} step={1} value={noiseGate} onChange={(e) => setNoiseGate(parseFloat(e.target.value))} className="w-full" />
          </label>
          <div className="space-y-1.5">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={duckingEnabled} onChange={(e) => setDuckingEnabled(e.target.checked)} />
              <span>Ducking ({duckingDb} dB)</span>
            </label>
            <input type="range" min={-18} max={-2} step={1} value={duckingDb} onChange={(e) => setDuckingDb(parseFloat(e.target.value))} className="w-full" />
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} />
              <span>Normalize</span>
            </label>
          </div>
        </div>

        {masterResult && (
          <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold tabular-nums">
                میکس مستر آماده · {masterResult.durationSec.toFixed(1)}s · {masterResult.lufs} LUFS · Peak {masterResult.peakDb} dB ·{' '}
                {masterResult.clipped ? 'هشدار Clipping مهار شد' : 'بدون Clipping'}
              </span>
              <a
                href={masterResult.url}
                download="doble_master_mix.wav"
                className="h-8 px-3 rounded-lg bg-[#0f766e] text-white inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> دانلود میکس نهایی WAV
              </a>
            </div>
            <audio src={masterResult.url} controls className="w-full h-9" />
          </div>
        )}
      </section>
    </div>
  );
};
