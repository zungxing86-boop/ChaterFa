import { BackendHealthInfo } from '../types/studio';

export const DEFAULT_OFFLINE_HEALTH: BackendHealthInfo = {
  connected: false,
  checkedAt: new Date().toLocaleTimeString('fa-IR'),
  mode: 'browser_offline',
  version: '2.5.0-offline',
  os: 'محیط وب آفلاین (آماده اتصال به Windows 11 64-bit)',
  pythonVersion: 'نیاز به اجرای Start_Studio.bat (Python 3.10)',
  gpuName: 'موتور وب محلی (آماده RTX 3060 Ti 8GB)',
  vramTotalGb: 8,
  vramUsedGb: 0,
  ramTotalGb: 16,
  ramUsedGb: 0,
  cpuUsagePct: 0,
  freeDiskGb: 0,
  cudaAvailable: false,
  ffmpegAvailable: false,
  gpuLockOwner: null,
};

export async function probeLocalWindowsBackend(baseUrl: string): Promise<BackendHealthInfo> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);

  try {
    const res = await fetch(`${cleanUrl}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error('Backend HTTP error');
    const data = await res.json();
    return {
      connected: true,
      checkedAt: new Date().toLocaleTimeString('fa-IR'),
      mode: 'local_windows_gpu',
      version: data.version || '2.5.0',
      os: data.os || 'Windows 11 x64',
      pythonVersion: data.python_version || 'Python 3.10',
      gpuName: data.gpu_name || 'NVIDIA GeForce RTX 3060 Ti',
      vramTotalGb: Number(data.vram_total_gb ?? 8),
      vramUsedGb: Number(data.vram_used_gb ?? 0),
      ramTotalGb: Number(data.ram_total_gb ?? 16),
      ramUsedGb: Number(data.ram_used_gb ?? 0),
      cpuUsagePct: Number(data.cpu_usage_pct ?? 0),
      freeDiskGb: Number(data.free_disk_gb ?? 0),
      cudaAvailable: Boolean(data.cuda_available),
      ffmpegAvailable: Boolean(data.ffmpeg_available),
      gpuLockOwner: data.gpu_lock_owner ?? null,
    };
  } catch {
    clearTimeout(timer);
    let freeDiskGb = 0;
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        if (est.quota && est.usage !== undefined) {
          freeDiskGb = Number(((est.quota - est.usage) / (1024 ** 3)).toFixed(2));
        }
      }
    } catch {
      // ignore
    }
    return {
      ...DEFAULT_OFFLINE_HEALTH,
      checkedAt: new Date().toLocaleTimeString('fa-IR'),
      freeDiskGb,
      ramTotalGb: (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8,
    };
  }
}

export interface LocalScannedModel {
  id: string;
  name_fa: string;
  path: string;
  installed: boolean;
  missing_files: string[];
  file_count: number;
  size_mb: number;
}

export async function scanLocalModels(baseUrl: string): Promise<LocalScannedModel[] | null> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${cleanUrl}/api/models/scan`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.models) ? (data.models as LocalScannedModel[]) : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function callLocalBackendTTS(
  baseUrl: string,
  payload: {
    text: string;
    actorId: string;
    params: Record<string, number>;
    device: 'cuda' | 'cpu';
  }
): Promise<{ audioUrl: string; audioBlob: Blob; durationMs: number } | null> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${cleanUrl}/api/tts/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const blob = await res.blob();
    const audioUrl = URL.createObjectURL(blob);
    const durHeader = res.headers.get('X-Audio-Duration-Ms');
    return { audioUrl, audioBlob: blob, durationMs: durHeader ? Number(durHeader) : 3000 };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function triggerLocalOpenFolder(baseUrl: string, relativePath: string): Promise<boolean> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  try {
    const res = await fetch(`${cleanUrl}/api/system/open-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ relative_path: relativePath }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

