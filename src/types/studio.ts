export type TabId =
  | 'dashboard'
  | 'tts'
  | 'dubbing'
  | 'library'
  | 'emotions'
  | 'voice_conversion'
  | 'stt'
  | 'diarization'
  | 'ser'
  | 'noise_reduction'
  | 'separation'
  | 'mixing'
  | 'video_sync'
  | 'projects'
  | 'queue_logs'
  | 'models'
  | 'settings'
  | 'help';

export type ThemeMode = 'light' | 'dark';
export type ComputeDevice = 'cuda' | 'cpu';
export type ImageFitMode = 'contain' | 'cover' | 'fill';

export interface TTSParams {
  exaggeration: number;
  cfgWeight: number;
  temperature: number;
  repetitionPenalty: number;
  minP: number;
  speed: number;
  pitch: number; // semitones (-12 to +12)
  gain: number; // dB (-18 to +18)
  pause: number; // seconds
  seed: number; // -1 for random
}

export interface VoiceSample {
  id: string;
  title: string;
  description: string;
  durationSec: number;
  emotion: string;
  useCase: string;
  format: 'WAV' | 'MP3' | 'FLAC' | 'OGG' | 'M4A';
  audioUrl?: string;
  isDefault?: boolean;
  isApproved?: boolean;
  createdAt: string;
}

export interface VoiceActor {
  id: string;
  name: string;
  stageName: string;
  gender: 'آقا' | 'خانم' | 'نامشخص';
  approxAge: string;
  language: string;
  accent: string;
  voiceType: string;
  pitchLevel: 'بسیار بم' | 'بم' | 'متوسط' | 'زیر' | 'بسیار زیر';
  bio: string;
  useCases: string[];
  traits: string[];
  avatarUrl?: string;
  avatarColor: string;
  baseFreqHz: number;
  samples: VoiceSample[];
  defaultParams: TTSParams;
}

export interface HumanSoundEffect {
  id: string;
  tag: string;
  labelFa: string;
  emoji: string;
  category: 'واکنش' | 'تنفس' | 'مکث' | 'احساسی' | 'سفارشی';
  gender: 'همه' | 'آقا' | 'خانم';
  intensity: 'کم' | 'متوسط' | 'زیاد';
  durationSec: number;
  folder: string;
  customAudioUrl?: string;
  isDefault: boolean;
}

export interface EmotionPreset {
  id: string;
  labelFa: string;
  labelEn: string;
  emoji: string;
  exaggeration: number;
  cfgWeight: number;
  temperature: number;
  speed: number;
  pitch: number;
  gain: number;
  pause: number;
  notes: string;
}

export type DialogueStatus =
  | 'pending'
  | 'processing'
  | 'done'
  | 'failed'
  | 'needs_regen';

export interface DubDialogue {
  id: string; // e.g. "000001"
  index: number;
  startMs: number;
  endMs: number;
  actor: string;
  dubberId: string;
  rawText: string;
  cleanText: string;
  style?: string;
  layer?: number;
  effect?: string;
  emotionId: string;
  status: DialogueStatus;
  outputFilename: string;
  audioUrl?: string;
  rawDurationMs?: number;
  adjustedDurationMs?: number;
  timingOverflow?: boolean;
  overlapWarning?: boolean;
  fingerprint?: string;
  errorMessage?: string;
  updatedAt?: string;
}

export interface DubbingProject {
  id: string;
  name: string;
  subtitleFileName: string;
  subtitleFormat: 'ASS' | 'SRT' | 'VTT';
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'ready' | 'running' | 'paused' | 'completed' | 'archived';
  dialogues: DubDialogue[];
  actorMapping: Record<string, string>; // subtitle Actor -> VoiceActor.id
  dubTrackUrl?: string;
  videoFileName?: string;
  videoObjectUrl?: string;
  notes?: string;
}

export type ModelStatus = 'installed' | 'not_installed' | 'partial' | 'corrupted' | 'downloading';

export interface AIModelEntry {
  id: string;
  nameFa: string;
  nameEn: string;
  category: 'TTS' | 'STT' | 'Diarization' | 'Emotion' | 'VC' | 'Noise' | 'Separation';
  developer: string;
  version: string;
  engineVersion: string;
  purpose: string;
  downloadSize: string;
  installSize: string;
  hardware: string;
  supportsCpu: boolean;
  supportsGpu: boolean;
  languages: string;
  repoUrl: string;
  license: string;
  requiresHfToken?: boolean;
  localPath: string;
  requiredFiles: string[];
  status: ModelStatus;
  downloadProgress: number;
  downloadSpeed?: string;
  healthMessage: string;
  manualGuideFa: string;
}

export interface QueueJob {
  id: string;
  title: string;
  operation:
    | 'TTS'
    | 'Dubbing'
    | 'STT'
    | 'VC'
    | 'Diarization'
    | 'Emotion'
    | 'NoiseReduction'
    | 'Separation'
    | 'Mixing'
    | 'VideoMux';
  modelId: string;
  projectName?: string;
  status: 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled';
  progress: number;
  batchInfo?: string;
  startedAt: string;
  finishedAt?: string;
  error?: string;
}

export interface StudioLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error' | 'success';
  operation: string;
  model: string;
  project?: string;
  dubber?: string;
  dialogueId?: string;
  message: string;
  details?: string;
  retries?: number;
}

export interface ImageSlotConfig {
  width: number;
  height: number;
  fit: ImageFitMode;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface BrandingConfig {
  appName: string;
  subtitle: string;
  slogan: string;
  creator: string;
  organization: string;
  footerText: string;
  copyright: string;
  primaryColor: string;
  accentColor: string;
  showBanner: boolean;
  showLogo: boolean;
  logoUrl?: string;
  bannerUrl?: string;
}

export interface StudioSettings {
  theme: ThemeMode;
  language: 'fa' | 'en';
  localBackendUrl: string;
  preferOfflineBrowser: boolean;
  device: ComputeDevice;
  hfTokenSet: boolean;
  paths: {
    root: string;
    output: string;
    models: string;
    voices: string;
    cache: string;
    temp: string;
  };
  defaultVoiceId: string;
  defaultOutputFormat: 'WAV' | 'MP3';
  maxBatchSize: number;
  maxGpuWorkers: number;
  autoContinueBatches: boolean;
  maxChunkChars: number;
  vramLimitGb: number;
  autoUnloadModel: boolean;
  syncSpeedCap: number;
  maxRetries: number;
  ui: {
    speakerCols: number;
    dubberCardCols: number;
    libraryRows: number;
    actorMappingRows: number;
    subtitleVisibleRows: number;
    buttonSize: 'sm' | 'md' | 'lg';
    spacing: 'compact' | 'normal' | 'relaxed';
    fontSizePx: number;
    containerWidthPct: number;
    compactMode: boolean;
  };
  imageSlots: {
    ttsSpeaker: ImageSlotConfig;
    dubberCard: ImageSlotConfig;
    profile: ImageSlotConfig;
    actorAssign: ImageSlotConfig;
    logo: ImageSlotConfig;
    banner: ImageSlotConfig;
  };
  branding: BrandingConfig;
}

export interface BackendHealthInfo {
  connected: boolean;
  checkedAt: string;
  mode: 'local_windows_gpu' | 'browser_offline';
  version: string;
  os: string;
  pythonVersion: string;
  gpuName: string;
  vramTotalGb: number;
  vramUsedGb: number;
  ramTotalGb: number;
  ramUsedGb: number;
  cpuUsagePct: number;
  freeDiskGb: number;
  cudaAvailable: boolean;
  ffmpegAvailable: boolean;
  gpuLockOwner: string | null;
}
