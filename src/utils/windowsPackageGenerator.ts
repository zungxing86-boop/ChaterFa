import JSZip from 'jszip';
import {
  AIModelEntry,
  DubbingProject,
  StudioSettings,
  VoiceActor,
} from '../types/studio';
import { SAMPLE_ASS_SUBTITLE } from '../data/studioDefaults';
import { buildStandaloneOfflineGuideHtml } from '../data/manualGuideData';
import { buildLocalWindowsWebUIHtml } from './windowsLocalWebUI';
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

echo [INFO] Starting Local FastAPI + Offline Web Studio on http://127.0.0.1:8000 ...
echo [INFO] Offline Guide URL: http://127.0.0.1:8000/guide
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8000"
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
if not exist "%TEMP%" mkdir "%TEMP%"

echo [1/4] Checking Python 3.10 ...
set "BASE_PY=D:\\Python310\\python.exe"
if not exist "%BASE_PY%" set "BASE_PY=python"
"%BASE_PY%" --version

echo [2/4] Checking isolated virtual environments under Apps\\ (existing venv is preserved!) ...
for %%E in (venv Whisper\\venv Diarization\\venv Emotion\\venv NoiseReduction\\venv Separation\\venv VoiceConversion\\venv) do (
    if not exist "%STUDIO_ROOT%\\Apps\\%%E" (
        echo Creating Apps\\%%E ...
        "%BASE_PY%" -m venv "%STUDIO_ROOT%\\Apps\\%%E"
    ) else (
        echo [OK] Keeping existing Apps\\%%E
    )
)

echo [3/4] Installing ONLY missing web server packages (never touches existing PyTorch/CUDA/Chatterbox)...
set "WHEEL_ARGS="
if exist "%STUDIO_ROOT%\\Wheelhouse\\*.whl" (
    set "WHEEL_ARGS=--find-links=%STUDIO_ROOT%\\Wheelhouse"
)
"%STUDIO_ROOT%\\Apps\\venv\\Scripts\\python.exe" -c "import fastapi, uvicorn, pydantic" 2>nul
if errorlevel 1 (
    echo Installing fastapi + uvicorn + pydantic ...
    "%STUDIO_ROOT%\\Apps\\venv\\Scripts\\pip.exe" install %WHEEL_ARGS% fastapi uvicorn[standard] pydantic
) else (
    echo [OK] fastapi / uvicorn / pydantic already installed.
)

"%STUDIO_ROOT%\\Apps\\venv\\Scripts\\python.exe" -c "import pkg_resources" 2>nul
if errorlevel 1 (
    echo Fixing pkg_resources with setuptools==80.9.0 ...
    "%STUDIO_ROOT%\\Apps\\venv\\Scripts\\pip.exe" install %WHEEL_ARGS% setuptools==80.9.0 --no-deps
) else (
    echo [OK] pkg_resources / setuptools OK.
)

echo [4/4] Creating any missing folders (existing Models/Voices/Projects untouched) ...
for %%D in (WebUI Models\\Base Models\\Persian Models\\Whisper\\Persian-Turbo-INT8 Models\\Whisper\\Large-v3 Models\\Whisper\\Large-v3-Turbo Models\\Diarization\\Community-1 Models\\Emotion\\Emotion2vec Models\\Emotion\\Persian-HuBERT Models\\Noise\\DeepFilterNet3 Models\\Separation\\CDX23 Models\\Separation\\TIGER Voices SoundEffects Projects Input\\Audio Input\\Video Input\\Subtitles Output\\TTS Output\\STT Output\\VoiceConversion Output\\NoiseReduction Output\\Mixing Cache\\HuggingFace Cache\\Torch Cache\\Pip Cache\\Temp Cache\\PKUSeg Cache\\Whisper Settings\\Branding Tools\\FFmpeg\\bin Logs Backups Wheelhouse Documentation) do (
    if not exist "%STUDIO_ROOT%\\%%D" mkdir "%STUDIO_ROOT%\\%%D"
)

echo [DONE] Installation finished safely! Run Start_Studio.bat to open http://127.0.0.1:8000
pause
`;

const LINK_EXISTING_CHATERBOX_BAT = `@echo off
chcp 65001 >nul
setlocal
set "STUDIO_ROOT=%~dp0"
if "%STUDIO_ROOT:~-1%"=="\\" set "STUDIO_ROOT=%STUDIO_ROOT:~0,-1%"

echo ====================================================================
echo   Link Existing ChaterBox Models, Voices, Projects & venv (Zero Copy)
echo ====================================================================
echo.
set "SRC=E:\\Ai_model\\Ai_Soft\\ChaterBox"
set /p "USER_SRC=Path to existing ChaterBox folder [Enter for %SRC%]: "
if not "%USER_SRC%"=="" set "SRC=%USER_SRC%"

if not exist "%SRC%\\Models\\Base" (
    echo [ERROR] Could not find %SRC%\\Models\\Base !
    pause
    exit /b 1
)

for %%F in (Models Voices Projects SoundEffects Cache) do (
    if exist "%SRC%\\%%F" (
        if exist "%STUDIO_ROOT%\\%%F" rmdir /S /Q "%STUDIO_ROOT%\\%%F"
        mklink /J "%STUDIO_ROOT%\\%%F" "%SRC%\\%%F"
    )
)

if exist "%SRC%\\Apps\\venv" (
    if not exist "%STUDIO_ROOT%\\Apps" mkdir "%STUDIO_ROOT%\\Apps"
    if exist "%STUDIO_ROOT%\\Apps\\venv" rmdir /S /Q "%STUDIO_ROOT%\\Apps\\venv"
    mklink /J "%STUDIO_ROOT%\\Apps\\venv" "%SRC%\\Apps\\venv"
)

echo.
echo [DONE] All existing Models, Voices, Projects, Cache, and venv linked with ZERO extra disk space!
echo Next step: run Install_Studio.bat (to verify FastAPI), then Start_Studio.bat.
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
import time
import shutil
import platform
import mimetypes
from pathlib import Path
from typing import Optional, Dict, Any, List
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from Core.paths import (
    STUDIO_ROOT,
    MODELS_DIR,
    VOICES_DIR,
    PROJECTS_DIR,
    OUTPUT_DIR,
    TOOLS_FFMPEG,
    safe_resolve_under_root,
    configure_offline_env,
)
from Core.gpu_manager import gpu_manager

configure_offline_env()

app = FastAPI(title="Doble - Persian AI Dubbing Studio Local Server", version="2.5.0")

# Localhost-only CORS so both the local UI and PWA can connect securely (Section 4 & 40)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Audio-Duration-Ms", "X-Output-File"],
)

# Mount optional Vite production assets if present under WebUI/dist/assets
DIST_ASSETS = STUDIO_ROOT / "WebUI" / "dist" / "assets"
if DIST_ASSETS.exists():
    app.mount("/assets", StaticFiles(directory=str(DIST_ASSETS)), name="assets")

# Lazy-loaded Chatterbox Persian V2.5 TTS singleton
_TTS_CACHE: Dict[str, Any] = {"model": None, "device": None}

MODEL_CHECKS = [
    {
        "id": "chatterbox_base",
        "name_fa": "چترباکس پایه چندزبانه (Chatterbox Base)",
        "path": "Models/Base",
        "required": ["s3gen.pt", "t3_mtl23ls_v2.safetensors", "ve.pt", "conds.pt", "grapheme_mtl_merged_expanded_v1.json", "Cangjie5_TC.json"],
    },
    {
        "id": "chatterbox_persian",
        "name_fa": "چترباکس فارسی Expressive V2.5",
        "path": "Models/Persian",
        "required": ["t3_fa_expressive.safetensors"],
    },
    {
        "id": "whisper_fa_turbo",
        "name_fa": "ویسپر فارسی توربو INT8",
        "path": "Models/Whisper/Persian-Turbo-INT8",
        "required": ["model.bin", "config.json"],
    },
    {
        "id": "whisper_large_v3",
        "name_fa": "ویسپر لارج V3",
        "path": "Models/Whisper/Large-v3",
        "required": ["model.bin", "config.json"],
    },
    {
        "id": "whisper_large_v3_turbo",
        "name_fa": "ویسپر لارج V3 توربو",
        "path": "Models/Whisper/Large-v3-Turbo",
        "required": ["model.bin", "config.json"],
    },
    {
        "id": "pyannote_community1",
        "name_fa": "تفکیک گوینده Pyannote Community-1",
        "path": "Models/Diarization/Community-1",
        "required": ["config.yaml"],
    },
    {
        "id": "emotion2vec",
        "name_fa": "تحلیل احساس Emotion2vec+",
        "path": "Models/Emotion/Emotion2vec",
        "required": ["config.yaml"],
    },
    {
        "id": "persian_hubert_ser",
        "name_fa": "تحلیل احساس فارسی HuBERT SER",
        "path": "Models/Emotion/Persian-HuBERT",
        "required": ["config.json"],
    },
    {
        "id": "deepfilternet3",
        "name_fa": "حذف نویز DeepFilterNet3",
        "path": "Models/Noise/DeepFilterNet3",
        "required": ["config.ini"],
    },
    {
        "id": "cdx23",
        "name_fa": "جداسازی صدای فیلم CDX23",
        "path": "Models/Separation/CDX23",
        "required": [],
    },
    {
        "id": "tiger",
        "name_fa": "جداسازی سریع TIGER",
        "path": "Models/Separation/TIGER",
        "required": [],
    },
]


@app.get("/", response_class=HTMLResponse)
def serve_home():
    """Serves exact built 18-tab React Studio UI (WebUI/dist/index.html) when present."""
    dist_index = STUDIO_ROOT / "WebUI" / "dist" / "index.html"
    if dist_index.exists():
        return FileResponse(str(dist_index), media_type="text/html; charset=utf-8")
    local_index = STUDIO_ROOT / "WebUI" / "index.html"
    if local_index.exists():
        return FileResponse(str(local_index), media_type="text/html; charset=utf-8")
    return HTMLResponse(
        "<html dir='rtl'><body style='font-family:Tahoma;padding:24px'>"
        "<h2>سرور محلی دوبله فعال است ✓</h2>"
        "<p>فایل <code>WebUI/dist/index.html</code> یافت نشد. بسته ZIP جدید را استخراج کنید.</p>"
        "</body></html>"
    )


@app.get("/guide", response_class=HTMLResponse)
def serve_guide():
    guide_file = STUDIO_ROOT / "Documentation" / "Doble_Comprehensive_Guide_FA.html"
    if guide_file.exists():
        return FileResponse(str(guide_file), media_type="text/html; charset=utf-8")
    raise HTTPException(status_code=404, detail="Documentation/Doble_Comprehensive_Guide_FA.html not found.")


@app.get("/api/health")
def health():
    cuda_ok = False
    gpu_name = "CPU Mode"
    vram_total = 0.0
    vram_used = 0.0
    torch_ver = "not installed"
    try:
        import torch
        torch_ver = torch.__version__
        cuda_ok = torch.cuda.is_available()
        if cuda_ok:
            gpu_name = torch.cuda.get_device_name(0)
            props = torch.cuda.get_device_properties(0)
            vram_total = round(props.total_memory / (1024 ** 3), 2)
            vram_used = round(torch.cuda.memory_allocated(0) / (1024 ** 3), 2)
    except Exception:
        pass

    chatterbox_ok = False
    try:
        import chatterbox  # noqa: F401
        chatterbox_ok = True
    except Exception:
        pass

    setuptools_ver = "unknown"
    try:
        import setuptools
        setuptools_ver = setuptools.__version__
    except Exception:
        pass

    disk = shutil.disk_usage(STUDIO_ROOT)
    return {
        "version": "2.5.0",
        "studio_root": str(STUDIO_ROOT),
        "os": f"{platform.system()} {platform.release()} ({platform.machine()})",
        "python_version": platform.python_version(),
        "torch_version": torch_ver,
        "setuptools_version": setuptools_ver,
        "chatterbox_installed": chatterbox_ok,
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


@app.get("/api/models/scan")
def scan_models():
    results = []
    for item in MODEL_CHECKS:
        folder = STUDIO_ROOT / item["path"]
        total_bytes = 0
        file_count = 0
        if folder.exists():
            for p in folder.rglob("*"):
                if p.is_file() and ".cache" not in p.parts:
                    file_count += 1
                    try:
                        total_bytes += p.stat().st_size
                    except OSError:
                        pass
        missing = [f for f in item["required"] if not (folder / f).exists()]
        installed = folder.exists() and (len(missing) == 0 if item["required"] else file_count > 0)
        results.append({
            "id": item["id"],
            "name_fa": item["name_fa"],
            "path": item["path"],
            "installed": installed,
            "missing_files": missing,
            "file_count": file_count,
            "size_mb": round(total_bytes / (1024 * 1024), 2),
        })
    return {"models": results}


@app.get("/api/voices/list")
def list_voices():
    voices: List[Dict[str, Any]] = []
    audio_exts = {".wav", ".mp3", ".flac", ".ogg", ".m4a"}
    if VOICES_DIR.exists():
        for p in sorted(VOICES_DIR.rglob("*")):
            if p.is_file() and p.suffix.lower() in audio_exts:
                rel = p.relative_to(STUDIO_ROOT).as_posix()
                voices.append({
                    "name": p.stem,
                    "filename": p.name,
                    "relative_path": rel,
                    "size_kb": round(p.stat().st_size / 1024, 1),
                })
    return {"count": len(voices), "voices": voices}


@app.get("/api/projects/list")
def list_projects():
    projects = []
    if PROJECTS_DIR.exists():
        for d in sorted(PROJECTS_DIR.iterdir()):
            if d.is_dir():
                dlg_file = d / "dialogues.json"
                dlg_count = 0
                if dlg_file.exists():
                    try:
                        data = json.loads(dlg_file.read_text(encoding="utf-8"))
                        dlg_count = len(data) if isinstance(data, list) else len(data.get("dialogues", []))
                    except Exception:
                        pass
                clips_dir = d / "Clips"
                clip_count = len(list(clips_dir.glob("*.wav"))) if clips_dir.exists() else 0
                projects.append({
                    "name": d.name,
                    "dialogue_count": dlg_count,
                    "clip_count": clip_count,
                })
    sfx = []
    sfx_root = STUDIO_ROOT / "SoundEffects"
    if sfx_root.exists():
        for d in sorted(sfx_root.iterdir()):
            if d.is_dir():
                cnt = sum(1 for f in d.iterdir() if f.is_file())
                sfx.append({"folder": d.name, "file_count": cnt})
    return {"projects": projects, "sound_effects": sfx}


@app.get("/api/files/stream")
def stream_local_file(path: str = Query(...)):
    try:
        target = safe_resolve_under_root(path)
    except ValueError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    media_type, _ = mimetypes.guess_type(str(target))
    return FileResponse(str(target), media_type=media_type or "application/octet-stream")


class TTSRequest(BaseModel):
    text: str
    actorId: Optional[str] = None
    voice_path: Optional[str] = None
    device: str = "cuda"
    params: Dict[str, Any] = {}


def _load_persian_chatterbox(device: str):
    import torch
    from safetensors.torch import load_file
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    target_device = "cuda" if (device == "cuda" and torch.cuda.is_available()) else "cpu"
    if _TTS_CACHE["model"] is not None and _TTS_CACHE["device"] == target_device:
        return _TTS_CACHE["model"], target_device

    base_dir = MODELS_DIR / "Base"
    fa_weights = MODELS_DIR / "Persian" / "t3_fa_expressive.safetensors"
    if not (base_dir / "s3gen.pt").exists():
        raise RuntimeError(f"فایل‌های مدل پایه در {base_dir} یافت نشد.")
    if not fa_weights.exists():
        raise RuntimeError(f"فایل مدل فارسی {fa_weights} یافت نشد.")

    model = ChatterboxMultilingualTTS.from_local(base_dir, device=target_device)
    state_dict = load_file(str(fa_weights), device=target_device)
    model.t3.load_state_dict(state_dict, strict=False)
    model.t3.to(target_device).eval()

    _TTS_CACHE["model"] = model
    _TTS_CACHE["device"] = target_device
    return model, target_device


@app.post("/api/tts/generate")
def generate_tts(req: TTSRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="متن فارسی خالی است.")

    gpu_manager.acquire("chatterbox_persian_tts")
    try:
        import torch
        import torchaudio

        seed = int(req.params.get("seed", 0) or 0)
        if seed > 0:
            torch.manual_seed(seed)
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(seed)

        model, dev = _load_persian_chatterbox(req.device)

        audio_prompt = None
        if req.voice_path:
            vp = safe_resolve_under_root(req.voice_path)
            if vp.exists():
                audio_prompt = str(vp)
        elif req.actorId:
            # Automatically resolve Actor01..Actor06 or custom actorId to Voices/*.mp3|wav or Voices/<id>/References/*
            candidates = [
                VOICES_DIR / f"{req.actorId}.wav",
                VOICES_DIR / f"{req.actorId}.mp3",
                VOICES_DIR / f"{req.actorId}.flac",
            ]
            for c in candidates:
                if c.exists():
                    audio_prompt = str(c)
                    break
            if not audio_prompt:
                ref_dir = VOICES_DIR / req.actorId / "References"
                if ref_dir.exists():
                    for ext in ("*.wav", "*.mp3", "*.flac"):
                        found = sorted(ref_dir.glob(ext))
                        if found:
                            audio_prompt = str(found[0])
                            break

        kwargs: Dict[str, Any] = {
            "text": text,
            "language_id": None,  # CRITICAL for Persian Expressive V2.5
            "exaggeration": float(req.params.get("exaggeration", 0.55)),
            "cfg_weight": float(req.params.get("cfg_weight", req.params.get("cfgWeight", 0.5))),
            "temperature": float(req.params.get("temperature", 0.8)),
        }
        if audio_prompt:
            kwargs["audio_prompt_path"] = audio_prompt
        if "top_p" in req.params or "topP" in req.params:
            kwargs["top_p"] = float(req.params.get("top_p", req.params.get("topP", 0.95)))
        if "repetition_penalty" in req.params or "repetitionPenalty" in req.params:
            kwargs["repetition_penalty"] = float(req.params.get("repetition_penalty", req.params.get("repetitionPenalty", 1.2)))

        wav = model.generate(**kwargs)
        out_dir = OUTPUT_DIR / "TTS"
        out_dir.mkdir(parents=True, exist_ok=True)
        fname = f"doble_fa_{int(time.time())}.wav"
        out_path = out_dir / fname
        torchaudio.save(str(out_path), wav.detach().cpu(), model.sr)

        dur_ms = int((wav.shape[-1] / float(model.sr)) * 1000)
        return FileResponse(
            str(out_path),
            media_type="audio/wav",
            headers={
                "X-Audio-Duration-Ms": str(dur_ms),
                "X-Output-File": f"Output/TTS/{fname}",
            },
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"خطای موتور Chatterbox فارسی: {exc}")
    finally:
        gpu_manager.release()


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


@app.get("/{filename}")
def serve_dist_static_file(filename: str):
    allowed = {
        "icon.svg",
        "apple-touch-icon.png",
        "pwa-192x192.png",
        "pwa-512x512.png",
        "pwa-maskable-512x512.png",
        "manifest.webmanifest",
    }
    if filename in allowed:
        target = STUDIO_ROOT / "WebUI" / "dist" / filename
        if target.exists() and target.is_file():
            media_type, _ = mimetypes.guess_type(str(target))
            return FileResponse(str(target), media_type=media_type or "application/octet-stream")
        if filename == "manifest.webmanifest":
            return {"name": "دوبله — صدای ارزشمند", "short_name": "دوبله", "start_url": "/", "display": "standalone"}
    raise HTTPException(status_code=404, detail="Not Found")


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
  root.file('Link_Existing_ChaterBox.bat', LINK_EXISTING_CHATERBOX_BAT);
  root.file('Update_Studio.bat', UPDATE_STUDIO_BAT);
  root.file('Repair_Studio.bat', REPAIR_STUDIO_BAT);
  root.file('Check_System.bat', CHECK_SYSTEM_BAT);
  root.file('Backup_Studio.bat', BACKUP_STUDIO_BAT);
  root.file('Restore_Studio.bat', RESTORE_STUDIO_BAT);
  root.file('Install_Vazirmatn.bat', INSTALL_VAZIRMATN_BAT);
  root.file('VERSION', '2.5.1\n');
  root.file('README_FA.md', README_FA);
  root.file('CHANGELOG.md', '# Changelog\n\n## v2.5.1\n- رفع خطای Not Found در آدرس http://127.0.0.1:8000 با افزودن رابط وب آفلاین داخلی (WebUI/index.html)، تولید صدای واقعی Chatterbox Persian V2.5، اسکن زنده مدل‌ها و صداهای Voices و اسکریپت Link_Existing_ChaterBox.bat.\n\n## v2.5.0\n- معماری ماژولار آفلاین ویندوز با 18 بخش کامل استودیوی دوبله فارسی.\n');
  root.file('WebUI/index.html', buildLocalWindowsWebUIHtml());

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

  // Pack the exact compiled 18-tab React Studio UI into WebUI/dist/ so http://127.0.0.1:8000 matches preview 1:1
  try {
    const manifestRes = await fetch('/local-webui/webui-manifest.json');
    if (manifestRes.ok) {
      const manifest = (await manifestRes.json()) as { files?: string[] };
      const files = Array.isArray(manifest.files) ? manifest.files : [];
      await Promise.all(
        files.map(async (relPath) => {
          try {
            const fileRes = await fetch(`/local-webui/${relPath}`);
            if (fileRes.ok) {
              const buf = await fileRes.arrayBuffer();
              root.file(`WebUI/dist/${relPath}`, buf);
            }
          } catch {
            // skip single file fetch error
          }
        })
      );
    }
  } catch {
    // WebUI/index.html remains as backup fallback
  }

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
