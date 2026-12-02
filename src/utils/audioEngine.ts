import { DubDialogue, TTSParams, VoiceActor } from '../types/studio';

export const STUDIO_SAMPLE_RATE = 24000;

/**
 * Encodes a Float32Array mono or stereo buffer into a standard 16-bit PCM WAV Blob.
 */
export function encodeWavBlob(
  channels: Float32Array[],
  sampleRate = STUDIO_SAMPLE_RATE
): Blob {
  const numChannels = channels.length;
  const length = channels[0].length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function audioBufferToWavBlob(audioBuffer: AudioBuffer): Blob {
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }
  return encodeWavBlob(channels, audioBuffer.sampleRate);
}

export async function decodeAudioUrl(url: string): Promise<AudioBuffer> {
  const resp = await fetch(url);
  const arrayBuffer = await resp.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close();
  }
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close();
  }
}

function seededRandom(seed: number): () => number {
  let s = seed === -1 ? Math.floor(Math.random() * 1000000) : Math.abs(seed) + 1;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/**
 * Generates realistic offline human sound-effect waveforms for [laugh], [sigh], [cough], [gasp], [shush], [pause:X], etc.
 */
export function synthesizeSoundEffectSamples(
  tag: string,
  sampleRate = STUDIO_SAMPLE_RATE,
  baseFreq = 160
): Float32Array {
  const lower = tag.toLowerCase().trim();
  const pauseMatch = lower.match(/^\[pause:([\d.]+)\]$/);
  if (pauseMatch) {
    const sec = Math.max(0.05, Math.min(15, parseFloat(pauseMatch[1]) || 0.5));
    return new Float32Array(Math.floor(sec * sampleRate));
  }

  const rand = seededRandom(lower.length * 911);
  if (lower === '[laugh]' || lower === '[chuckle]') {
    const bursts = lower === '[laugh]' ? 5 : 3;
    const dur = lower === '[laugh]' ? 0.95 : 0.55;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const burstEnv = Math.max(0, Math.sin(Math.PI * (t / dur) * bursts));
      const f = baseFreq * (1.25 + 0.25 * Math.sin(t * 28));
      const voice = Math.sin(2 * Math.PI * f * t) * 0.5 + Math.sin(2 * Math.PI * f * 2.1 * t) * 0.25;
      const breath = (rand() * 2 - 1) * 0.18;
      out[i] = (voice + breath) * Math.pow(burstEnv, 1.4) * 0.38;
    }
    return out;
  }

  if (lower === '[sigh]' || lower === '[exhale]' || lower === '[inhale]' || lower === '[shush]') {
    const dur = lower === '[shush]' ? 0.7 : 0.8;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * (t / dur));
      const n = rand() * 2 - 1;
      lp = lp * 0.82 + n * 0.18;
      const sig = lower === '[shush]' ? (n - lp) * 0.55 : lp * 0.75;
      out[i] = sig * env * 0.42;
    }
    return out;
  }

  if (lower === '[cough]' || lower === '[clear throat]' || lower === '[sneeze]') {
    const dur = 0.45;
    const len = Math.floor(dur * sampleRate);
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 10) * Math.min(1, t * 40);
      const buzz = Math.sin(2 * Math.PI * (baseFreq * 0.9) * t) * 0.35 + (rand() * 2 - 1) * 0.65;
      out[i] = buzz * env * 0.48;
    }
    return out;
  }

  // Generic expressive breath/reaction (gasp, groan, cry, scream, sniff)
  const dur = 0.55;
  const len = Math.floor(dur * sampleRate);
  const out = new Float32Array(len);
  const fMult = lower === '[scream]' ? 2.4 : lower === '[groan]' ? 0.72 : 1.3;
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const env = Math.sin(Math.PI * (t / dur));
    const sig =
      Math.sin(2 * Math.PI * baseFreq * fMult * t) * 0.55 +
      Math.sin(2 * Math.PI * baseFreq * fMult * 2 * t) * 0.22 +
      (rand() * 2 - 1) * 0.14;
    out[i] = sig * env * 0.36;
  }
  return out;
}

/**
 * Generates an offline vocal formant-modulated 24kHz WAV preview for Persian text & inline effect tags.
 * Tags ([speaker:...], [laugh], [pause:X]) are parsed and NEVER spoken as literal words.
 */
export function synthesizeOfflineSpeechSegment(
  text: string,
  actor: VoiceActor,
  params: TTSParams
): { blob: Blob; url: string; durationMs: number; samples: Float32Array } {
  const sampleRate = STUDIO_SAMPLE_RATE;
  const tokenRegex = /(\[(?:laugh|chuckle|cough|sneeze|sigh|gasp|groan|sniff|clear throat|shush|inhale|exhale|cry|scream|pause:[\d.]+)\])/gi;
  const strippedSpeakers = text.replace(/\[speaker:[^\]]+\]/gi, ' ').trim();
  const tokens = strippedSpeakers.split(tokenRegex).filter((t) => t.trim().length > 0);

  const pitchFactor = Math.pow(2, (params.pitch || 0) / 12);
  const gainLinear = Math.pow(10, (params.gain || 0) / 20);
  const baseFreq = Math.max(75, Math.min(340, (actor.baseFreqHz || 145) * pitchFactor));
  const speed = Math.max(0.5, Math.min(2.0, params.speed || 1.0));
  const rand = seededRandom(params.seed === -1 ? text.length * 73 + actor.baseFreqHz : params.seed);

  const chunks: Float32Array[] = [];

  for (const token of tokens) {
    if (token.startsWith('[') && token.endsWith(']')) {
      chunks.push(synthesizeSoundEffectSamples(token, sampleRate, baseFreq));
      continue;
    }

    const words = token
      .replace(/[.,،؛؟!«»"()]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    for (let w = 0; w < words.length; w++) {
      const word = words[w];
      const syllableCount = Math.max(1, Math.min(6, Math.ceil(word.length / 2.6)));
      const wordDurSec = Math.max(0.14, (syllableCount * 0.145) / speed);
      const wordLen = Math.floor(wordDurSec * sampleRate);
      const buf = new Float32Array(wordLen);

      const intonSlope = (rand() - 0.45) * 0.18 * (0.6 + params.exaggeration);
      const f1Base = 480 + (word.charCodeAt(0) % 7) * 55;
      const f2Base = 1350 + (word.charCodeAt(word.length - 1) % 8) * 110;

      for (let i = 0; i < wordLen; i++) {
        const t = i / sampleRate;
        const progress = i / wordLen;
        const syllableEnv = 0.55 + 0.45 * Math.sin(Math.PI * progress * syllableCount * 2);
        const edgeEnv =
          progress < 0.08 ? progress / 0.08 : progress > 0.88 ? (1 - progress) / 0.12 : 1;

        const pitchHz = baseFreq * (1 + intonSlope * progress + 0.03 * Math.sin(t * 24));
        const glottal =
          Math.sin(2 * Math.PI * pitchHz * t) * 0.52 +
          Math.sin(2 * Math.PI * pitchHz * 2 * t) * 0.28 +
          Math.sin(2 * Math.PI * pitchHz * 3 * t) * 0.14;
        const formant =
          Math.sin(2 * Math.PI * f1Base * t) * 0.16 + Math.sin(2 * Math.PI * f2Base * t) * 0.08;
        const consonantNoise = (rand() * 2 - 1) * (progress < 0.12 ? 0.14 : 0.025);

        buf[i] = (glottal * 0.72 + formant * glottal + consonantNoise) * syllableEnv * edgeEnv * 0.42 * gainLinear;
      }

      chunks.push(buf);
      const gapSec = Math.max(0.03, (params.pause || 0.22) * 0.28 / speed);
      chunks.push(new Float32Array(Math.floor(gapSec * sampleRate)));
    }
  }

  const totalLen = Math.max(
    Math.floor(0.25 * sampleRate),
    chunks.reduce((acc, c) => acc + c.length, 0)
  );
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const blob = encodeWavBlob([merged], sampleRate);
  const url = URL.createObjectURL(blob);
  const durationMs = Math.round((totalLen / sampleRate) * 1000);
  return { blob, url, durationMs, samples: merged };
}

/**
 * Optional browser SpeechSynthesis helper so Persian voice can also be auditioned directly via Windows OS voices offline.
 */
export function speakWithBrowserVoice(text: string, speed = 1.0, pitch = 0): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const cleaned = text
      .replace(/\[speaker:[^\]]+\]/gi, '')
      .replace(/\[[^\]]+\]/g, ' ')
      .trim();
    if (!cleaned) return false;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'fa-IR';
    utter.rate = Math.max(0.5, Math.min(2, speed));
    utter.pitch = Math.max(0.5, Math.min(2, 1 + pitch * 0.05));
    const voices = window.speechSynthesis.getVoices();
    const faVoice = voices.find((v) => v.lang.toLowerCase().startsWith('fa'));
    if (faVoice) utter.voice = faVoice;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/**
 * Section 21: Mixes all ready dialogues onto an absolute millisecond timeline
 * preserving silence between dialogues, applying capped time-stretch if needed,
 * and detecting real overlaps without dropping or shortening text.
 */
export async function mixTimedDubTrack(
  dialogues: DubDialogue[],
  syncSpeedCap = 1.25
): Promise<{
  blob: Blob;
  url: string;
  totalDurationMs: number;
  overflowIds: string[];
  overlapIds: string[];
}> {
  const sampleRate = STUDIO_SAMPLE_RATE;
  const ready = dialogues.filter((d) => d.audioUrl && d.status === 'done');
  const maxEndMs = Math.max(
    1000,
    ...dialogues.map((d) => d.endMs + 500)
  );
  const totalSamples = Math.ceil((maxEndMs / 1000) * sampleRate);
  const timeline = new Float32Array(totalSamples);
  const occupancy = new Uint8Array(totalSamples);
  const overflowIds: string[] = [];
  const overlapIds: string[] = [];

  for (const d of ready) {
    if (!d.audioUrl) continue;
    try {
      const decoded = await decodeAudioUrl(d.audioUrl);
      const rawMono = decoded.getChannelData(0);
      const slotMs = Math.max(200, d.endMs - d.startMs);
      const rawDurationMs = (rawMono.length / decoded.sampleRate) * 1000;

      // Resample to STUDIO_SAMPLE_RATE and apply capped time-stretch if longer than slot
      let rateRatio = decoded.sampleRate / sampleRate;
      if (rawDurationMs > slotMs) {
        const neededFactor = rawDurationMs / slotMs;
        if (neededFactor > syncSpeedCap) {
          overflowIds.push(d.id);
          rateRatio *= syncSpeedCap;
        } else {
          rateRatio *= neededFactor;
        }
      }

      const targetLen = Math.max(1, Math.floor(rawMono.length / rateRatio));
      const startSample = Math.max(0, Math.floor((d.startMs / 1000) * sampleRate));

      let hadOverlap = false;
      for (let i = 0; i < targetLen; i++) {
        const dstIdx = startSample + i;
        if (dstIdx >= totalSamples) break;
        const srcPos = i * rateRatio;
        const srcIdx = Math.min(rawMono.length - 1, Math.floor(srcPos));
        const val = rawMono[srcIdx];
        if (occupancy[dstIdx] > 0) {
          hadOverlap = true;
          // Controlled overlap mix attenuation
          timeline[dstIdx] = Math.max(-0.98, Math.min(0.98, timeline[dstIdx] * 0.78 + val * 0.78));
        } else {
          timeline[dstIdx] = Math.max(-0.98, Math.min(0.98, timeline[dstIdx] + val));
        }
        occupancy[dstIdx] = 1;
      }
      if (hadOverlap) overlapIds.push(d.id);
    } catch {
      // Ignore single unreadable clip so valid clips still mix
    }
  }

  const blob = encodeWavBlob([timeline], sampleRate);
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    totalDurationMs: Math.round((totalSamples / sampleRate) * 1000),
    overflowIds,
    overlapIds,
  };
}

export interface AudioProcessOptions {
  speed: number; // 0.5 - 2.0
  pitchSemitones: number; // -12 to +12
  gainDb: number; // -24 to +24
  normalize: boolean;
  trimSilence: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  denoiseStrength?: number; // 0 - 1
  eqLowDb?: number;
  eqMidDb?: number;
  eqHighDb?: number;
  compressorThresholdDb?: number;
  limiterCeilingDb?: number;
  noiseGateThresholdDb?: number;
}

/**
 * Real offline Web Audio DSP pipeline for Sections 27, 28, 29, 31.
 */
export async function processAudioBufferOffline(
  sourceBuffer: AudioBuffer,
  opts: AudioProcessOptions
): Promise<{ blob: Blob; url: string; durationSec: number; peakDb: number; estimatedLufs: number; clipped: boolean }> {
  const playbackRate = Math.max(0.5, Math.min(2.0, opts.speed * Math.pow(2, opts.pitchSemitones / 12)));
  const outLength = Math.max(
    1,
    Math.ceil(sourceBuffer.length / playbackRate)
  );
  const offline = new OfflineAudioContext(
    Math.min(2, sourceBuffer.numberOfChannels),
    outLength,
    sourceBuffer.sampleRate
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = playbackRate;

  let currentNode: AudioNode = src;

  // Spectral Noise Reduction (Highpass rumble + Lowpass hiss + gentle mid presence)
  if (opts.denoiseStrength && opts.denoiseStrength > 0) {
    const hp = offline.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 70 + opts.denoiseStrength * 95;
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 12000 - opts.denoiseStrength * 5200;
    const notch = offline.createBiquadFilter();
    notch.type = 'notch';
    notch.frequency.value = 50; // 50Hz AC hum removal
    notch.Q.value = 8;
    currentNode.connect(hp);
    hp.connect(notch);
    notch.connect(lp);
    currentNode = lp;
  }

  // 3-Band EQ
  if (opts.eqLowDb || opts.eqMidDb || opts.eqHighDb) {
    const low = offline.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 220;
    low.gain.value = opts.eqLowDb || 0;

    const mid = offline.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1400;
    mid.Q.value = 1.0;
    mid.gain.value = opts.eqMidDb || 0;

    const high = offline.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 4800;
    high.gain.value = opts.eqHighDb || 0;

    currentNode.connect(low);
    low.connect(mid);
    mid.connect(high);
    currentNode = high;
  }

  // Compressor
  if (opts.compressorThresholdDb !== undefined && opts.compressorThresholdDb < 0) {
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = opts.compressorThresholdDb;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.16;
    currentNode.connect(comp);
    currentNode = comp;
  }

  // Gain
  const gainNode = offline.createGain();
  gainNode.gain.value = Math.pow(10, (opts.gainDb || 0) / 20);
  currentNode.connect(gainNode);
  gainNode.connect(offline.destination);

  src.start(0);
  const rendered = await offline.startRendering();

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
    channels.push(new Float32Array(rendered.getChannelData(ch)));
  }

  // Noise Gate
  if (opts.noiseGateThresholdDb !== undefined && opts.noiseGateThresholdDb > -80) {
    const gateLin = Math.pow(10, opts.noiseGateThresholdDb / 20);
    for (const ch of channels) {
      for (let i = 0; i < ch.length; i++) {
        if (Math.abs(ch[i]) < gateLin) ch[i] *= 0.08;
      }
    }
  }

  // Trim Silence
  let startIdx = 0;
  let endIdx = channels[0].length;
  if (opts.trimSilence) {
    const thresh = 0.012;
    while (startIdx < endIdx - 1 && Math.abs(channels[0][startIdx]) < thresh) startIdx++;
    while (endIdx > startIdx + 100 && Math.abs(channels[0][endIdx - 1]) < thresh) endIdx--;
  }

  const trimmed = channels.map((c) => c.slice(startIdx, endIdx));

  // Fade In / Out
  const fadeInSamples = Math.min(trimmed[0].length, Math.floor((opts.fadeInSec || 0) * rendered.sampleRate));
  const fadeOutSamples = Math.min(trimmed[0].length, Math.floor((opts.fadeOutSec || 0) * rendered.sampleRate));
  for (const ch of trimmed) {
    for (let i = 0; i < fadeInSamples; i++) ch[i] *= i / fadeInSamples;
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = ch.length - 1 - i;
      ch[idx] *= i / fadeOutSamples;
    }
  }

  // Normalize & Limiter ceiling
  let peak = 0;
  let sumSq = 0;
  for (const ch of trimmed) {
    for (let i = 0; i < ch.length; i++) {
      const abs = Math.abs(ch[i]);
      if (abs > peak) peak = abs;
      sumSq += ch[i] * ch[i];
    }
  }

  if (opts.normalize && peak > 0.0001) {
    const scale = 0.94 / peak;
    for (const ch of trimmed) {
      for (let i = 0; i < ch.length; i++) ch[i] *= scale;
    }
    peak = 0.94;
  }

  let clipped = false;
  const ceiling = opts.limiterCeilingDb !== undefined ? Math.pow(10, opts.limiterCeilingDb / 20) : 0.99;
  for (const ch of trimmed) {
    for (let i = 0; i < ch.length; i++) {
      if (Math.abs(ch[i]) > ceiling) {
        clipped = true;
        ch[i] = Math.sign(ch[i]) * ceiling;
      }
    }
  }

  const rms = Math.sqrt(sumSq / Math.max(1, trimmed.length * trimmed[0].length));
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -96;
  const estimatedLufs = rms > 0 ? 20 * Math.log10(rms) - 0.691 : -70;

  const blob = encodeWavBlob(trimmed, rendered.sampleRate);
  const url = URL.createObjectURL(blob);
  return {
    blob,
    url,
    durationSec: trimmed[0].length / rendered.sampleRate,
    peakDb: Number(peakDb.toFixed(1)),
    estimatedLufs: Number(estimatedLufs.toFixed(1)),
    clipped,
  };
}

/**
 * Mid-Side vocal cancellation preview for Section 30 Cinematic Audio Separation in browser offline mode.
 */
export function separateStemsPreview(audioBuffer: AudioBuffer): {
  dialogueUrl: string;
  musicUrl: string;
  effectsUrl: string;
  backgroundUrl: string;
} {
  const len = audioBuffer.length;
  const sr = audioBuffer.sampleRate;
  const left = audioBuffer.getChannelData(0);
  const right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;

  const dialogue = new Float32Array(len);
  const music = new Float32Array(len);
  const effects = new Float32Array(len);
  const background = new Float32Array(len);

  let lp = 0;
  for (let i = 0; i < len; i++) {
    const mid = (left[i] + right[i]) * 0.5;
    const side = (left[i] - right[i]) * 0.5;
    lp = lp * 0.92 + mid * 0.08;
    const hi = mid - lp;

    dialogue[i] = Math.max(-1, Math.min(1, mid * 0.85));
    music[i] = Math.max(-1, Math.min(1, side * 1.15 + lp * 0.35));
    effects[i] = Math.max(-1, Math.min(1, hi * 0.75 + side * 0.45));
    background[i] = Math.max(-1, Math.min(1, music[i] * 0.7 + effects[i] * 0.5));
  }

  return {
    dialogueUrl: URL.createObjectURL(encodeWavBlob([dialogue], sr)),
    musicUrl: URL.createObjectURL(encodeWavBlob([music], sr)),
    effectsUrl: URL.createObjectURL(encodeWavBlob([effects], sr)),
    backgroundUrl: URL.createObjectURL(encodeWavBlob([background], sr)),
  };
}

/**
 * Acoustic feature analysis for offline Speech Emotion Estimation (§26) and Speaker Energy Segmentation (§25).
 */
export function analyzeAudioAcoustics(audioBuffer: AudioBuffer): {
  durationSec: number;
  rmsIntensity: number;
  zeroCrossingRate: number;
  pauseRatio: number;
  estimatedEmotion: string;
  confidence: number;
  segments: { startSec: number; endSec: number; energy: number; zcr: number; speaker: string; emotion: string }[];
} {
  const data = audioBuffer.getChannelData(0);
  const sr = audioBuffer.sampleRate;
  const durationSec = audioBuffer.duration;
  const winSec = Math.max(1.5, Math.min(4, durationSec / 5));
  const winSamples = Math.floor(winSec * sr);

  let totalSq = 0;
  let totalZcr = 0;
  let silentCount = 0;

  for (let i = 1; i < data.length; i++) {
    totalSq += data[i] * data[i];
    if (Math.abs(data[i]) < 0.015) silentCount++;
    if ((data[i] >= 0 && data[i - 1] < 0) || (data[i] < 0 && data[i - 1] >= 0)) totalZcr++;
  }

  const rmsIntensity = Math.sqrt(totalSq / Math.max(1, data.length));
  const zeroCrossingRate = totalZcr / Math.max(1, durationSec);
  const pauseRatio = silentCount / Math.max(1, data.length);

  const classify = (rms: number, zcr: number, pause: number) => {
    if (rms > 0.16 && zcr > 900) return { label: 'عصبانی / هیجان‌زده', conf: 0.78 };
    if (rms > 0.11 && pause < 0.25) return { label: 'خوشحال / پرانرژی', conf: 0.74 };
    if (rms < 0.055 && pause > 0.35) return { label: 'غمگین / آرام', conf: 0.76 };
    if (zcr > 1200) return { label: 'متعجب / مضطرب', conf: 0.69 };
    return { label: 'عادی / روایتگری', conf: 0.81 };
  };

  const overall = classify(rmsIntensity, zeroCrossingRate, pauseRatio);
  const segments: { startSec: number; endSec: number; energy: number; zcr: number; speaker: string; emotion: string }[] = [];

  for (let offset = 0; offset < data.length; offset += winSamples) {
    const end = Math.min(data.length, offset + winSamples);
    let sq = 0;
    let zc = 0;
    let sil = 0;
    for (let i = offset + 1; i < end; i++) {
      sq += data[i] * data[i];
      if (Math.abs(data[i]) < 0.015) sil++;
      if ((data[i] >= 0 && data[i - 1] < 0) || (data[i] < 0 && data[i - 1] >= 0)) zc++;
    }
    const segLen = Math.max(1, end - offset);
    const segDur = segLen / sr;
    const e = Math.sqrt(sq / segLen);
    const segZcr = zc / Math.max(0.1, segDur);
    const segPause = sil / segLen;
    if (e < 0.008) continue;
    const spkIdx = segZcr > zeroCrossingRate * 1.08 ? 2 : 1;
    segments.push({
      startSec: Number((offset / sr).toFixed(2)),
      endSec: Number((end / sr).toFixed(2)),
      energy: Number(e.toFixed(3)),
      zcr: Math.round(segZcr),
      speaker: `Speaker0${spkIdx}`,
      emotion: classify(e, segZcr, segPause).label,
    });
  }

  return {
    durationSec: Number(durationSec.toFixed(2)),
    rmsIntensity: Number(rmsIntensity.toFixed(3)),
    zeroCrossingRate: Math.round(zeroCrossingRate),
    pauseRatio: Number((pauseRatio * 100).toFixed(1)),
    estimatedEmotion: overall.label,
    confidence: overall.conf,
    segments,
  };
}
