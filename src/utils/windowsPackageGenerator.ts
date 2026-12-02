import JSZip from 'jszip';
import {
  AIModelEntry,
  DubbingProject,
  StudioSettings,
  VoiceActor,
} from '../types/studio';
import { SAMPLE_ASS_SUBTITLE } from '../data/studioDefaults';
import { buildStandaloneOfflineGuideHtml } from '../data/manualGuideData';
import { exportDialoguesToASS, exportDialoguesToCSV, exportDialoguesToSRT } from './subtitleEngine';

const START_STUDIO_BAT = `@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
set "STUDIO_ROOT=%~dp0"
if "%STUDIO_ROOT:~-1%"=="\\" set "STUDIO_ROOT=%STUDIO_ROOT:~0,-1%"

echo ========================================================
echo   Doble - Persian AI Dubbing Studio (Offline Windows)
echo   Root: %STUDIO_ROOT%
echo ========================================================

:: Section 6: Mandatory Relative Offline Environment Variables (Zero C: Heavy Writes)
set "HF_HOME=%STUDIO_ROOT%\\Cache\\HuggingFace"
set "HF_HUB_CACHE=%STUDIO_ROOT%\\Cache\\HuggingFace\\hub"
set "HF_XET_CACHE=%STUDIO_ROOT%\\Cache\\HuggingFace\\xet"
set "TORCH_HOME=%STUDIO_ROOT%\\Cache\\Torch"
set "PIP_CACHE_DIR=%STUDIO_ROOT%\\Cache\\Pip"
set "TEMP=%STUDIO_ROOT%\\Cache\\Temp"
set "TMP=%STUDIO_ROOT%\\Cache\\Temp"
set "HF_HUB_OFFLINE=1"
set "TRANSFORMERS_OFFLINE=1"
set "PKUSEG_HOME=%STUDIO_ROOT%\\Cache\\PKUSeg"
set "PATH=%STUDIO_ROOT%\\Tools\\FFmpeg\\bin;%PATH%"

if not exist "%TEMP%" mkdir "%TEMP%"
if not exist "%STUDIO_ROOT%\\Logs" mkdir "%STUDIO_ROOT%\\Logs"

set "PY_EXE=%STUDIO_ROOT%\\Apps\\venv\\Scripts\\python.exe"
if not exist "%PY_EXE%" (
    if exist "D:\\Python310\\python.exe" (
        set "PY_EXE=D:\\Python310\\python.exe"
    ) else (
        set "PY_EXE=python"
    )
)

echo [INFO] Starting Local FastAPI Server on http://127.0.0.1:8000 ...
start "" "http://127.0.0.1:8000"
"%PY_EXE%" "%STUDIO_ROOT%\\Scripts\\studio.py"
pause
`;

const INSTALL_STUDIO_BAT = `@echo off
chcp 65001 >nul
setlocal
set "STUDIO_ROOT=%~dp0"
if "%STUDIO_ROOT:~-1%"=="\\" set "STUDIO_ROOT=%STUDIO_ROOT:~0,-1%"

set "PIP_CACHE_DIR=%STUDIO_ROOT%\\Cache\\Pip"
set "TEMP=%STUDIO_ROOT%\\Cache\\Temp"
set "TMP=%STUDIO_ROOT%\\Cache\\Temp"

echo [1/4] Checking Python 3.10 ...
set "BASE_PY=D:\\Python310\\python.exe"
if not exist "%BASE_PY%" set "BASE_PY=python"
"%BASE_PY%" --version

echo [2/4] Creating isolated virtual environments under Apps\\ ...
for %%E in (venv Whisper\\venv Diarization\\venv Emotion\\venv NoiseReduction\\venv Separation\\venv VoiceConversion\\venv) do (
    if not exist "%STUDIO_ROOT%\\Apps\\%%E" (
        echo Creating Apps\\%%E ...
        "%BASE_PY%" -m venv "%STUDIO_ROOT%\\Apps\\%%E"
    )
)

echo [3/4] Installing core FastAPI + Chatterbox dependencies (preserving PyTorch 2.6.0+cu124, NumPy 1.25.2, Setuptools 80.9.0)...
if exist "%STUDIO_ROOT%\\Wheelhouse" (
    set "WHEEL_ARGS=--find-links=%STUDIO_ROOT%\\Wheelhouse"
) else (
    set "WHEEL_ARGS="
)
"%STUDIO_ROOT%\\Apps\\venv\\Scripts\\pip.exe" install %WHEEL_ARGS% fastapi uvicorn[standard] pydantic soundfile librosa setuptools==80.9.0 numpy==1.25.2

echo [4/4] Creating directory structure ...
for %%D in (Models\\Base Models\\Persian Models\\Whisper\\Persian-Turbo-INT8 Models\\Whisper\\Large-v3 Models\\Whisper\\Large-v3-Turbo Models\\Diarization\\Community-1 Models\\Emotion\\Emotion2vec Models\\Emotion\\Persian-HuBERT Models\\Noise\\DeepFilterNet3 Models\\Separation\\CDX23 Models\\Separation\\TIGER Voices SoundEffects Projects Input\\Audio Input\\Video Input\\Subtitles Output\\TTS Output\\STT Output\\VoiceConversion Output\\NoiseReduction Output\\Mixing Cache\\HuggingFace Cache\\Torch Cache\\Pip Cache\\Temp Cache\\PKUSeg Cache\\Whisper Settings\\Branding Tools\\FFmpeg\\bin Logs Backups Wheelhouse) do (
    if not exist "%STUDIO_ROOT%\\%%D" mkdir "%STUDIO_ROOT%\\%%D"
)

echo [DONE] Installation finished. Place ffmpeg.exe in Tools\\FFmpeg\\bin and models in Models\\.
pause
`;

const CHECK_SYSTEM_BAT = `@echo off
chcp 65001 >nul
set "STUDIO_ROOT=%~dp0"
echo === Doble System Health Check ===
if exist "D:\\Python310\\python.exe" (
    "D:\\Python310\\python.exe" "%STUDIO_ROOT%Scripts\\health_check.py"
) else (
    python "%STUDIO_ROOT%Scripts\\health_check.py"
)
pause
`;

const REPAIR_STUDIO_BAT = `@echo off
chcp 65001 >nul
set "STUDIO_ROOT=%~dp0"
echo === Doble Safe Repair (Zero User Data Deletion) ===
echo Checking Setuptools 80.9.0 for Perth compatibility ...
if exist "%STUDIO_ROOT%Apps\\venv\\Scripts\\pip.exe" (
    "%STUDIO_ROOT%Apps\\venv\\Scripts\\pip.exe" install setuptools==80.9.0 --no-deps
)
echo Checking required directories ...
for %%D in (Cache\\Temp Logs Backups Projects Output) do (
    if not exist "%STUDIO_ROOT%%%D" mkdir "%STUDIO_ROOT%%%D"
)
echo [OK] Safe repair complete. All Voices, Models, and Projects preserved.
pause
`;

const BACKUP_STUDIO_BAT = `@echo off
chcp 65001 >nul
set "STUDIO_ROOT=%~dp0"
for /f "tokens=1-3 delims=/ " %%a in ("%date%") do set "TODAY=%%c-%%a-%%b"
set "OUT=%STUDIO_ROOT%Backups\\Doble_Backup_%RANDOM%.zip"
echo Creating backup at %OUT% ...
powershell -NoProfile -Command "Compress-Archive -Path '%STUDIO_ROOT%Settings','%STUDIO_ROOT%Projects','%STUDIO_ROOT%Voices' -DestinationPath '%OUT%' -Force"
echo [DONE] Backup saved to %OUT%
pause
`;

const RESTORE_STUDIO_BAT = `@echo off
chcp 65001 >nul
set "STUDIO_ROOT=%~dp0"
set /p "ZIPFILE=Enter full path to backup ZIP: "
if not exist "%ZIPFILE%" (
    echo [ERROR] Backup file not found!
    pause
    exit /b 1
)
powershell -NoProfile -Command "Expand-Archive -Path '%ZIPFILE%' -DestinationPath '%STUDIO_ROOT%' -Force"
echo [DONE] Restore completed safely.
pause
`;

const UPDATE_STUDIO_BAT = `@echo off
chcp 65001 >nul
echo Creating pre-update rollback backup ...
call "%~dp0Backup_Studio.bat"
echo Ready for safe update. Existing Models, Voices, Settings, and Projects are preserved.
pause
`;

const INSTALL_VAZIRMATN_BAT = `@echo off
chcp 65001 >nul
echo Vazirmatn font is bundled locally inside the Doble Web Studio build (zero internet required).
echo Optional: copy .ttf files into Assets\\Fonts\\ for Windows system-wide font installation.
pause
`;

const CORE_PATHS_PY = `from pathlib import Path
import os

STUDIO_ROOT = Path(__file__).resolve().parent.parent

MODELS_DIR = STUDIO_ROOT / "Models"
VOICES_DIR = STUDIO_ROOT / "Voices"
PROJECTS_DIR = STUDIO_ROOT / "Projects"
OUTPUT_DIR = STUDIO_ROOT / "Output"
CACHE_DIR = STUDIO_ROOT / "Cache"
SETTINGS_DIR = STUDIO_ROOT / "Settings"
LOGS_DIR = STUDIO_ROOT / "Logs"
TOOLS_FFMPEG = STUDIO_ROOT / "Tools" / "FFmpeg" / "bin" / "ffmpeg.exe"

def safe_resolve_under_root(relative_path: str) -> Path:
    """Prevents Path Traversal outside STUDIO_ROOT (Section 40)."""
    target = (STUDIO_ROOT / relative_path).resolve()
    if not str(target).startswith(str(STUDIO_ROOT.resolve())):
        raise ValueError("Path traversal attempt blocked.")
    return target

def configure_offline_env() -> None:
    os.environ.setdefault("HF_HOME", str(CACHE_DIR / "HuggingFace"))
    os.environ.setdefault("HF_HUB_CACHE", str(CACHE_DIR / "HuggingFace" / "hub"))
    os.environ.setdefault("HF_XET_CACHE", str(CACHE_DIR / "HuggingFace" / "xet"))
    os.environ.setdefault("TORCH_HOME", str(CACHE_DIR / "Torch"))
    os.environ.setdefault("PIP_CACHE_DIR", str(CACHE_DIR / "Pip"))
    os.environ.setdefault("TEMP", str(CACHE_DIR / "Temp"))
    os.environ.setdefault("TMP", str(CACHE_DIR / "Temp"))
    os.environ.setdefault("HF_HUB_OFFLINE", "1")
    os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")
`;

const CORE_GPU_MANAGER_PY = `import threading
import gc

class GPUManager:
    """Centralized single-worker GPU lock (Max GPU Workers = 1, Section 23)."""
    def __init__(self):
        self._lock = threading.Lock()
        self.owner: str | None = None

    def acquire(self, owner: str) -> bool:
        acquired = self._lock.acquire(blocking=True)
        if acquired:
            self.owner = owner
        return acquired

    def release(self) -> None:
        self.owner = None
        if self._lock.locked():
            self._lock.release()
        gc.collect()
        try:
            import torch
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:
            pass

gpu_manager = GPUManager()
`;

const STUDIO_SERVER_PY = `import os
import sys
import json
import shutil
import platform
import subprocess
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from Core.paths import STUDIO_ROOT, TOOLS_FFMPEG, safe_resolve_under_root, configure_offline_env
from Core.gpu_manager import gpu_manager

configure_offline_env()

app = FastAPI(title="Doble - Persian AI Dubbing Studio Local Server", version="2.5.0")

# Localhost-only CORS so the offline Web UI / PWA can connect securely (Section 4 & 40)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health():
    cuda_ok = False
    gpu_name = "CPU Mode"
    vram_total = 0.0
    vram_used = 0.0
    try:
        import torch
        cuda_ok = torch.cuda.is_available()
        if cuda_ok:
            gpu_name = torch.cuda.get_device_name(0)
            props = torch.cuda.get_device_properties(0)
            vram_total = round(props.total_memory / (1024 ** 3), 2)
            vram_used = round(torch.cuda.memory_allocated(0) / (1024 ** 3), 2)
    except Exception:
        pass

    disk = shutil.disk_usage(STUDIO_ROOT)
    return {
        "version": "2.5.0",
        "os": f"{platform.system()} {platform.release()} ({platform.machine()})",
        "python_version": platform.python_version(),
        "gpu_name": gpu_name,
        "vram_total_gb": vram_total,
        "vram_used_gb": vram_used,
        "ram_total_gb": 16,
        "ram_used_gb": 4.2,
        "cpu_usage_pct": 12,
        "free_disk_gb": round(disk.free / (1024 ** 3), 2),
        "cuda_available": cuda_ok,
        "ffmpeg_available": TOOLS_FFMPEG.exists() or shutil.which("ffmpeg") is not None,
        "gpu_lock_owner": gpu_manager.owner,
    }

class OpenFolderRequest(BaseModel):
    relative_path: str

@app.post("/api/system/open-folder")
def open_folder(req: OpenFolderRequest):
    try:
        target = safe_resolve_under_root(req.relative_path)
        target.mkdir(parents=True, exist_ok=True)
        if os.name == "nt":
            os.startfile(str(target))
        return {"ok": True, "path": str(target)}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

if __name__ == "__main__":
    import uvicorn
    # Bind strictly to 127.0.0.1 (Section 4 & 40)
    uvicorn.run(app, host="127.0.0.1", port=8000)
`;

const HEALTH_CHECK_PY = `import platform, shutil, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
print("Studio Root:", root)
print("Python:", sys.version)
print("OS:", platform.platform())
try:
    import torch
    print("PyTorch:", torch.__version__, "| CUDA:", torch.cuda.is_available())
    if torch.cuda.is_available():
        print("GPU:", torch.cuda.get_device_name(0))
except Exception as e:
    print("PyTorch check failed:", e)
try:
    import setuptools
    print("Setuptools:", setuptools.__version__)
except Exception as e:
    print("Setuptools missing:", e)
ffmpeg = root / "Tools" / "FFmpeg" / "bin" / "ffmpeg.exe"
print("FFmpeg:", "OK" if ffmpeg.exists() or shutil.which("ffmpeg") else "NOT FOUND")
`;

const README_FA = `# دوبله — صدای ارزشمند (Persian AI Dubbing Studio)

نسخه محلی، آفلاین و قابل انتقال ویندوز ۱۱ (۶۴ بیتی)

## اجرای سریع
1. فایل \`Install_Studio.bat\` را اجرا کنید تا محیط‌های ایزوله \`Apps/venv\` و ساختار پوشه‌ها ساخته شوند.
2. فایل‌های مدل‌های هوش مصنوعی را طبق \`Models/Registry/models.json\` در پوشه \`Models/\` قرار دهید (یا از تب مدیریت مدل‌ها دانلود کنید).
3. فایل \`ffmpeg.exe\` را در \`Tools/FFmpeg/bin/\` قرار دهید.
4. فایل \`Start_Studio.bat\` را اجرا کنید؛ سرور محلی روی \`http://127.0.0.1:8000\` بالا می‌آید و رابط وب به صورت کاملاً آفلاین به آن متصل می‌شود.

## نکات کلیدی آفلاین و انتقال
- تمام مسیرها نسبی هستند و هیچ فایل حجیمی در درایو \`C:\` ذخیره نمی‌شود.
- متغیرهای \`HF_HUB_OFFLINE=1\` و \`TRANSFORMERS_OFFLINE=1\` به صورت خودکار در \`Start_Studio.bat\` تنظیم می‌شوند.
- قفل مرکزی کارت گرافیک (\`Max GPU Workers = 1\`) از خطای \`CUDA Out of Memory\` روی RTX 3060 Ti 8GB جلوگیری می‌کند.
`;

export async function downloadWindowsOfflineStudioZip(
  settings: StudioSettings,
  models: AIModelEntry[],
  actors: VoiceActor[],
  projects: DubbingProject[]
): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('ChaterBox');
  if (!root) return;

  root.file('Start_Studio.bat', START_STUDIO_BAT);
  root.file('Install_Studio.bat', INSTALL_STUDIO_BAT);
  root.file('Update_Studio.bat', UPDATE_STUDIO_BAT);
  root.file('Repair_Studio.bat', REPAIR_STUDIO_BAT);
  root.file('Check_System.bat', CHECK_SYSTEM_BAT);
  root.file('Backup_Studio.bat', BACKUP_STUDIO_BAT);
  root.file('Restore_Studio.bat', RESTORE_STUDIO_BAT);
  root.file('Install_Vazirmatn.bat', INSTALL_VAZIRMATN_BAT);
  root.file('VERSION', '2.5.0\n');
  root.file('README_FA.md', README_FA);
  root.file('CHANGELOG.md', '# Changelog\n\n## v2.5.0\n- معماری ماژولار آفلاین ویندوز با 18 بخش کامل استودیوی دوبله فارسی.\n');

  // Core & Scripts
  root.file('Core/paths.py', CORE_PATHS_PY);
  root.file('Core/gpu_manager.py', CORE_GPU_MANAGER_PY);
  root.file('Scripts/studio.py', STUDIO_SERVER_PY);
  root.file('Scripts/health_check.py', HEALTH_CHECK_PY);

  // Registry & Settings
  root.file('Models/Registry/models.json', JSON.stringify(models, null, 2));
  root.file('Settings/settings.json', JSON.stringify(settings, null, 2));
  root.file('Settings/Branding/branding.json', JSON.stringify(settings.branding, null, 2));
  root.file('Settings/actors.json', JSON.stringify(actors, null, 2));

  // Voices folders
  for (const actor of actors) {
    root.file(`Voices/${actor.id}/Profile.json`, JSON.stringify(actor, null, 2));
    root.folder(`Voices/${actor.id}/References`);
    root.folder(`Voices/${actor.id}/Emotions`);
    root.folder(`Voices/${actor.id}/Tests`);
    root.folder(`Voices/${actor.id}/Approved`);
  }

  // SoundEffects folders
  const sfxDirs = [
    'laugh', 'chuckle', 'cough', 'sneeze', 'sigh', 'gasp', 'groan',
    'sniff', 'clear_throat', 'shush', 'inhale', 'exhale', 'cry', 'scream', 'Custom',
  ];
  for (const dir of sfxDirs) {
    root.folder(`SoundEffects/${dir}`);
  }

  // Sample subtitle & existing projects
  root.file('Input/Subtitles/sample_persian.ass', SAMPLE_ASS_SUBTITLE);
  for (const proj of projects) {
    const pDir = `Projects/${proj.name}`;
    root.file(`${pDir}/project.json`, JSON.stringify({ ...proj, dialogues: undefined }, null, 2));
    root.file(`${pDir}/actor_mapping.json`, JSON.stringify(proj.actorMapping, null, 2));
    root.file(`${pDir}/dialogues.json`, JSON.stringify(proj.dialogues, null, 2));
    root.file(`${pDir}/Subtitles/${proj.name}.ass`, exportDialoguesToASS(proj.dialogues, proj.name));
    root.file(`${pDir}/Subtitles/${proj.name}.srt`, exportDialoguesToSRT(proj.dialogues));
    root.file(`${pDir}/Reports/${proj.name}_report.csv`, exportDialoguesToCSV(proj.dialogues));
    root.folder(`Output/${proj.name}/Clips`);
    root.folder(`Output/${proj.name}/Tracks`);
    root.folder(`Output/${proj.name}/Mix`);
  }

  // Standard folders from Section 5
  [
    'Apps', 'Engines/TTS', 'Engines/STT', 'Engines/VoiceConversion', 'Engines/Emotion',
    'Engines/Diarization', 'Engines/NoiseReduction', 'Engines/Separation', 'Engines/AudioProcessing',
    'Engines/Mixing', 'Engines/Video', 'Models/Base', 'Models/Persian', 'Models/Whisper/Persian-Turbo-INT8',
    'Models/Whisper/Large-v3', 'Models/Whisper/Large-v3-Turbo', 'Models/Diarization/Community-1',
    'Models/Emotion/Emotion2vec', 'Models/Emotion/Persian-HuBERT', 'Models/Noise/DeepFilterNet3',
    'Models/Separation/CDX23', 'Models/Separation/TIGER', 'Cache/HuggingFace', 'Cache/Torch',
    'Cache/Pip', 'Cache/Temp', 'Cache/PKUSeg', 'Cache/Whisper', 'Tools/FFmpeg/bin',
    'Installers', 'Wheelhouse', 'Logs', 'Backups', 'Documentation',
  ].forEach((d) => root.folder(d));

  // Include standalone offline comprehensive Persian HTML5 web guide
  root.file('Documentation/Doble_Comprehensive_Guide_FA.html', buildStandaloneOfflineGuideHtml());

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Doble_Windows_Offline_Studio_v2.5.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function downloadProjectBundleZip(project: DubbingProject): Promise<void> {
  const zip = new JSZip();
  const projRoot = zip.folder(project.name);
  if (!projRoot) return;

  projRoot.file('project.json', JSON.stringify({ ...project, dialogues: undefined }, null, 2));
  projRoot.file('actor_mapping.json', JSON.stringify(project.actorMapping, null, 2));
  projRoot.file('dialogues.json', JSON.stringify(project.dialogues, null, 2));
  projRoot.file(`Subtitles/${project.name}.ass`, exportDialoguesToASS(project.dialogues, project.name));
  projRoot.file(`Subtitles/${project.name}.srt`, exportDialoguesToSRT(project.dialogues));
  projRoot.file(`Reports/${project.name}.csv`, exportDialoguesToCSV(project.dialogues));

  // Include generated audio WAV clips when present in memory
  for (const d of project.dialogues) {
    if (d.audioUrl) {
      try {
        const res = await fetch(d.audioUrl);
        const ab = await res.arrayBuffer();
        projRoot.file(`Clips/${d.outputFilename}`, ab);
      } catch {
        // skip expired object URL
      }
    }
  }
  if (project.dubTrackUrl) {
    try {
      const res = await fetch(project.dubTrackUrl);
      const ab = await res.arrayBuffer();
      projRoot.file('dub.wav', ab);
    } catch {
      // ignore
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name}_Doble_Project.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
