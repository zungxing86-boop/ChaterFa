import {
  DEFAULT_AI_MODELS,
  ERROR_TROUBLESHOOTING_GUIDE,
  PARAMETER_DOCS,
} from './studioDefaults';

export interface GuideCodeBlock {
  title: string;
  language: 'powershell' | 'batch' | 'python' | 'json' | 'bash' | 'text';
  description?: string;
  code: string;
}

export interface GuideStep {
  heading: string;
  body: string;
  bullets?: string[];
  codeBlocks?: GuideCodeBlock[];
  tip?: string;
}

export interface GuideCategoryTab {
  id: string;
  label: string;
  shortTitle: string;
  summary: string;
  steps: GuideStep[];
}

export const MANUAL_GUIDE_TABS: GuideCategoryTab[] = [
  {
    id: 'your_chaterbox',
    label: '۰. فایل‌های موجود شما و رفع Not Found',
    shortTitle: 'تحلیل E:\\Ai_model\\Ai_Soft\\ChaterBox و رفع خطای Not Found',
    summary:
      'تحلیل دقیق فایل‌های موجود شما در E:\\Ai_model\\Ai_Soft\\ChaterBox، علت نمایش خطای {"detail":"Not Found"} در آدرس http://127.0.0.1:8000 و روش اتصال مستقیم بدون دانلود مجدد.',
    steps: [
      {
        heading: '۱) علت دقیق خطای {"detail":"Not Found"} و رفع کامل آن',
        body: 'در نسخه اولیه فایل Scripts\\studio.py فقط مسیر API (/api/health) تعریف شده بود و مسیر اصلی صفحه (/) و رابط وب WebUI/index.html وجود نداشت؛ بنابراین وقتی Start_Studio.bat آدرس http://127.0.0.1:8000 را باز می‌کرد، FastAPI پاسخ {"detail":"Not Found"} برمی‌گرداند. در نسخه جدید بسته ZIP ویندوز (v2.5.1) این مشکل کاملاً برطرف شده و با اجرای Start_Studio.bat صفحه کامل استودیوی فارسی آفلاین به همراه موتور واقعی Chatterbox Persian V2.5، اسکن زنده مدل‌ها و پخش بانک صدای Voices بالا می‌آید.',
        bullets: [
          'مسیر http://127.0.0.1:8000 اکنون فایل WebUI/index.html (یا WebUI/dist/index.html در صورت بیلد React) را باز می‌کند.',
          'مسیر http://127.0.0.1:8000/guide فایل راهنمای جامع آفلاین را مستقیم در مرورگر نشان می‌دهد.',
          'فایل Start_Studio.bat اکنون ۲ ثانیه صبر می‌کند تا سرور بالا بیاید و بعد مرورگر را باز می‌کند.',
          'فایل Install_Studio.bat جدید دیگر به PyTorch/CUDA و Chatterbox نصب‌شده در Apps\\venv دست نمی‌زند و فقط در صورت نبود fastapi/uvicorn آن‌ها را نصب می‌کند.',
        ],
      },
      {
        heading: '۲) وضعیت دقیق فایل‌هایی که هم‌اکنون در E:\\Ai_model\\Ai_Soft\\ChaterBox دارید',
        body: 'بر اساس لیست فایل‌های شما (all.txt)، بخش اصلی و سنگین استودیو (مدل پایه + مدل فارسی + محیط مجازی پایتون + کش PKUSeg + بانک صدای دوبلرها + پروژه Film01) همین الان ۱۰۰٪ کامل و آماده استفاده است و نیازی به دانلود مجدد ندارید:',
        bullets: [
          '✅ Models\\Base\\ — کاملاً آماده (۶ فایل کامل: s3gen.pt 1GB، t3_mtl23ls_v2.safetensors 2.1GB، ve.pt، conds.pt، grapheme_mtl_merged_expanded_v1.json، Cangjie5_TC.json)',
          '✅ Models\\Persian\\ — کاملاً آماده (t3_fa_expressive.safetensors 2.1GB + persian_tts_engine.py)',
          '✅ Apps\\venv\\ — محیط پایتون 3.10 با PyTorch/Chatterbox نصب‌شده (نیاز به نصب مجدد PyTorch نیست)',
          '✅ Cache\\PKUSeg\\spacy_ontonotes\\ — کاملاً دانلودشده و آماده کار آفلاین',
          '✅ Voices\\ — بیش از ۲۵ نمونه صدای دوبلر فارسی (حسین نصیری، سعید شیخ زاده، زهرا علیزاده، شهرام ایرانمنش، علی علیزاده، محمدرضا پورعزیز، مهدی آقابیگی، مهدی سلطانی، Actor01..06 و ...)',
          '✅ Projects\\Film01\\ — پروژه موجود شامل dialogues.json و کلیپ‌های Clips\\',
          '✅ Settings\\Branding\\ و Settings\\Portraits\\ و SoundEffects\\ (۱۴ پوشه افکت) — کاملاً آماده',
          '⚠️ پوشه‌های خالی (اختیاری برای مراحل بعدی): Models\\Whisper\\، Models\\VoiceConversion\\ و پوشه‌های Diarization/Emotion/Noise/Separation هنوز مدلی ندارند.',
          '🧹 پوشه اضافه قابل حذف: پوشه E:\\Ai_model\\Ai_Soft\\ChaterBox\\%ROOT% اشتباهاً قبلاً ساخته شده و می‌توانید بدون هیچ خطری حذفش کنید.',
        ],
      },
      {
        heading: '۳) روش پیشنهادی اجرا بدون کپی و بدون آسیب به نسخه قبلی (با Link_Existing_ChaterBox.bat)',
        body: 'کافی است نسخه جدید «دانلود بسته ویندوز (ZIP)» را از نوار بالای همین برنامه دانلود و در یک پوشه جدید (مثلاً E:\\Ai_model\\Ai_Soft\\Doble_Web_Studio) استخراج کنید و سپس ۳ فایل زیر را به ترتیب اجرا نمایید:',
        codeBlocks: [
          {
            title: 'مراحل سریع اجرا در پوشه جدید با اتصال صفر-کپی به فایل‌های فعلی شما',
            language: 'batch',
            description: '۱. بسته ZIP جدید را در E:\\Ai_model\\Ai_Soft\\Doble_Web_Studio استخراج کنید و به ترتیب اجرا کنید:',
            code: `:: مرحله ۱: اتصال Models, Voices, Projects, SoundEffects, Cache و Apps\\venv بدون اشغال فضای اضافه
Link_Existing_ChaterBox.bat

:: مرحله ۲: بررسی نصب بودن fastapi و uvicorn بدون تغییر در PyTorch/Chatterbox شما
Install_Studio.bat

:: مرحله ۳: اجرای سرور محلی و باز شدن خودکار استودیوی وب روی http://127.0.0.1:8000
Start_Studio.bat`,
          },
          {
            title: 'یا: پاکسازی پوشه اضافی %ROOT% در ChaterBox فعلی (اختیاری)',
            language: 'powershell',
            description: 'پوشه %ROOT% یک پوشه اشتباهی از اجرای قبلی است و حذف آن هیچ آسیبی به مدل‌ها یا پروژه‌ها نمی‌زند:',
            code: `Remove-Item -LiteralPath "E:\\Ai_model\\Ai_Soft\\ChaterBox\\%ROOT%" -Recurse -Force`,
          },
        ],
        tip: 'اگر فایل‌های ZIP جدید را مستقیم روی E:\\Ai_model\\Ai_Soft\\ChaterBox استخراج کرده بودید، کافی است فقط پوشه‌های WebUI، Core، Documentation و فایل‌های Scripts\\studio.py، Start_Studio.bat و Install_Studio.bat را از ZIP جدید جایگزین کنید تا خطای Not Found فوراً برطرف شود (بدون اینکه به Models، Voices، Projects یا Settings دست بخورد).',
      },
    ],
  },
  {
    id: 'manual_add',
    label: '۱. افزودن دستی مدل‌های دانلودشده',
    shortTitle: 'نصب دستی بدون دانلود مجدد',
    summary:
      'اگر مدل‌ها را قبلاً دانلود کرده‌اید (مثلاً در درایو E یا کش HuggingFace)، با روش‌های زیر بدون یک مگابایت دانلود مجدد آن‌ها را به سامانه متصل کنید.',
    steps: [
      {
        heading: 'روش اول: کپی یا انتقال مستقیم به پوشه استاندارد Models/',
        body: 'ساده‌ترین و مطمئن‌ترین روش برای قابلیت انتقال (Portable) بین درایوهای E و F این است که فایل‌های هر مدل را دقیقاً در زیرپوشه استاندارد خودش در کنار فایل‌های برنامه قرار دهید.',
        bullets: [
          'مدل پایه Chatterbox → Models/Base/',
          'مدل فارسی Chatterbox Expressive V2.5 → Models/Persian/',
          'ویسپر فارسی توربو INT8 → Models/Whisper/Persian-Turbo-INT8/',
          'ویسپر لارج V3 → Models/Whisper/Large-v3/',
          'ویسپر لارج V3 توربو → Models/Whisper/Large-v3-Turbo/',
          'تفکیک گوینده Pyannote Community-1 → Models/Diarization/Community-1/',
          'تحلیل احساس صدا → Models/Emotion/Emotion2vec/ و Models/Emotion/Persian-HuBERT/',
          'حذف نویز DeepFilterNet3 → Models/Noise/DeepFilterNet3/',
          'جداسازی صدای فیلم → Models/Separation/CDX23/ و Models/Separation/TIGER/',
        ],
        codeBlocks: [
          {
            title: 'ساخت خودکار تمام پوشه‌های مدل‌ها در PowerShell ویندوز',
            language: 'powershell',
            description: 'این دستور را داخل پوشه اصلی استودیو (مثلاً E:\\Ai_model\\Ai_Soft\\ChaterBox) اجرا کنید:',
            code: `$dirs = @(
  "Models\\Base",
  "Models\\Persian",
  "Models\\Whisper\\Persian-Turbo-INT8",
  "Models\\Whisper\\Large-v3",
  "Models\\Whisper\\Large-v3-Turbo",
  "Models\\Diarization\\Community-1",
  "Models\\Emotion\\Emotion2vec",
  "Models\\Emotion\\Persian-HuBERT",
  "Models\\VoiceConversion",
  "Models\\Noise\\DeepFilterNet3",
  "Models\\Separation\\CDX23",
  "Models\\Separation\\TIGER",
  "Models\\Registry",
  "Tools\\FFmpeg\\bin"
)
foreach ($d in $dirs) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
Write-Host "همه پوشه‌های استاندارد مدل با موفقیت ساخته شدند." -ForegroundColor Green`,
          },
        ],
      },
      {
        heading: 'روش دوم (حرفه‌ای بدون اشغال فضای اضافه): اتصال با Directory Junction (mklink /J)',
        body: 'اگر مدل‌های حجیم (چند گیگابایتی) همین الان در پوشه دیگری روی درایو E یا D ذخیره شده‌اند و نمی‌خواهید کپی تکراری بسازید، با دستور mklink /J در CMD (بدون نیاز به دسترسی Administrator) آن‌ها را به مسیر Models/ متصل کنید.',
        codeBlocks: [
          {
            title: 'اتصال پوشه مدل‌های قبلی بدون کپی کردن فایل‌ها (CMD)',
            language: 'batch',
            description: 'مسیر سمت راست را به مسیر فعلی مدل‌های دانلودشده خودتان تغییر دهید (ابتدا پوشه مقصد خالی باشد یا حذف شده باشد):',
            code: `:: مثال اتصال مدل پایه و فارسی Chatterbox
rmdir /S /Q "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Base" 2>nul
mklink /J "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Base" "E:\\MyDownloadedModels\\chatterbox-base"

rmdir /S /Q "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Persian" 2>nul
mklink /J "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Persian" "E:\\MyDownloadedModels\\Chatterbox-Persian-Expressive"

:: مثال اتصال مدل Faster-Whisper فارسی
rmdir /S /Q "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Whisper\\Persian-Turbo-INT8" 2>nul
mklink /J "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Whisper\\Persian-Turbo-INT8" "E:\\MyDownloadedModels\\faster-whisper-persian-int8"`,
          },
        ],
        tip: 'در صورت انتقال کل پوشه ChaterBox به کامپیوتر دیگر، به جای Junction فایل‌های واقعی را کپی کنید تا مستقل و Portable باشد.',
      },
      {
        heading: 'روش سوم: استخراج مدل از کش قدیمی HuggingFace (C:\\Users\\...\\.cache\\huggingface)',
        body: 'اگر قبلاً مدل‌ها توسط پایتون در کش ویندوز دانلود شده‌اند، فایل‌های اصلی داخل پوشه snapshots/<hash>/ قرار دارند. با اسکریپت PowerShell زیر می‌توانید فایل‌های واقعی (نه میان‌بر شکسته) را به پوشه Models/ منتقل کنید:',
        codeBlocks: [
          {
            title: 'کپی سالم فایل‌های مدل از کش قدیمی HuggingFace به Models/',
            language: 'powershell',
            code: `# مثال: پیدا کردن و کپی کردن مدل ResembleAI/chatterbox از کش قدیمی
$hfCache = "$env:USERPROFILE\\.cache\\huggingface\\hub\\models--ResembleAI--chatterbox\\snapshots"
$latestSnapshot = Get-ChildItem $hfCache -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($latestSnapshot) {
    Copy-Item -Path "$($latestSnapshot.FullName)\\*" -Destination "E:\\Ai_model\\Ai_Soft\\ChaterBox\\Models\\Base\\" -Recurse -Force
    Write-Host "مدل با موفقیت از کش استخراج شد!" -ForegroundColor Cyan
} else {
    Write-Host "مدل در کش پیش‌فرض یافت نشد." -ForegroundColor Yellow
}`,
          },
        ],
      },
      {
        heading: 'اسکریپت بررسی سلامت همه مدل‌های نصب‌شده (قبل از اجرا)',
        body: 'پس از قرار دادن مدل‌ها، این اسکریپت پایتون دقیقاً چک می‌کند کدام فایل‌ها سالم و کامل هستند و کدام فایل کم است:',
        codeBlocks: [
          {
            title: 'اسکریپت بررسی کامل فایل‌های ضروری مدل‌ها (verify_models.py)',
            language: 'python',
            code: `from pathlib import Path

REQUIRED = {
    "Models/Base": [
        "ve.pt", "t3_mtl23ls_v2.safetensors", "s3gen.pt",
        "grapheme_mtl_merged_expanded_v1.json", "conds.pt", "Cangjie5_TC.json"
    ],
    "Models/Persian": ["t3_fa_expressive.safetensors", "persian_tts_engine.py"],
    "Models/Whisper/Persian-Turbo-INT8": ["model.bin", "config.json", "tokenizer.json", "vocabulary.json"],
    "Models/Whisper/Large-v3": ["model.bin", "config.json", "tokenizer.json"],
    "Models/Whisper/Large-v3-Turbo": ["model.bin", "config.json", "tokenizer.json"],
    "Models/Diarization/Community-1": ["config.yaml", "pytorch_model.bin"],
    "Models/Noise/DeepFilterNet3": ["config.ini"],
}

root = Path(".").resolve()
for folder, files in REQUIRED.items():
    p = root / folder
    missing = [f for f in files if not (p / f).exists()]
    if not missing:
        print(f"[OK]      {folder} (کامل و آماده اجرای آفلاین)")
    else:
        print(f"[MISSING] {folder} -> فایل‌های ناقص: {', '.join(missing)}")`,
          },
        ],
      },
    ],
  },
  {
    id: 'tts_chatterbox',
    label: '۲. مدل‌های گفتار فارسی (Chatterbox)',
    shortTitle: 'Chatterbox Base + Persian V2.5',
    summary:
      'نحوه قرارگیری دقیق فایل‌های مدل پایه و وزن فارسی V2.5، بارگذاری آفلاین با from_local، حفظ واترمارک Perth و حل مشکل Setuptools و Cangjie.',
    steps: [
      {
        heading: 'فایل‌های دقیق مورد نیاز در Models/Base و Models/Persian',
        body: 'مدل فارسی Chatterbox Expressive V2.5 به تنهایی اجرا نمی‌شود؛ ابتدا باید هسته پایه ResembleAI/chatterbox بارگذاری شود و سپس وزن فارسی روی آن اعمال گردد.',
        bullets: [
          'پوشه Models/Base/ باید شامل ۶ فایل باشد: ve.pt · t3_mtl23ls_v2.safetensors · s3gen.pt · grapheme_mtl_merged_expanded_v1.json · conds.pt · Cangjie5_TC.json',
          'پوشه Models/Persian/ باید شامل فایل‌های مخزن ramin-mahmoodi/Chatterbox-Persian-Expressive باشد: t3_fa_expressive.safetensors · persian_tts_engine.py · requirements.txt',
          'فایل Cangjie5_TC.json حتماً داخل Models/Base/ باشد تا در حالت قطع اینترنت خطای دانلود ندهد.',
        ],
      },
      {
        heading: 'کد استاندارد بارگذاری آفلاین Chatterbox فارسی (بدون بارگذاری مجدد برای هر دیالوگ)',
        body: 'مدل را فقط یک‌بار هنگام شروع یا اولین درخواست در حافظه GPU بارگذاری کنید و برای تمام دیالوگ‌ها از همان نمونه آماده استفاده نمایید:',
        codeBlocks: [
          {
            title: 'Engines/TTS/chatterbox_fa_loader.py (بارگذاری آفلاین با from_local و language_id=None)',
            language: 'python',
            code: `import os
from pathlib import Path
import torch
from safetensors.torch import load_file

# فعال‌سازی اجباری حالت آفلاین پیش از ایمپورت مدل‌ها
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"

from chatterbox.mtl_tts import ChatterboxMultilingualTTS

class PersianChatterboxEngine:
    def __init__(self, studio_root: Path, device: str = "cuda"):
        self.base_dir = studio_root / "Models" / "Base"
        self.fa_weights = studio_root / "Models" / "Persian" / "t3_fa_expressive.safetensors"
        self.device = device if (device == "cuda" and torch.cuda.is_available()) else "cpu"
        self.model = None

    def load(self):
        if self.model is not None:
            return self.model
        # ۱. بارگذاری آفلاین مدل پایه از پوشه محلی
        self.model = ChatterboxMultilingualTTS.from_local(
            ckpt_dir=str(self.base_dir),
            device=self.device,
        )
        # ۲. اعمال وزن‌های فارسی V2.5 روی بخش T3
        if self.fa_weights.exists():
            state = load_file(str(self.fa_weights), device=self.device)
            self.model.t3.load_state_dict(state, strict=False)
        return self.model

    def synthesize(self, text: str, ref_wav_path: str, exaggeration=0.55, cfg_weight=0.50, temperature=0.60):
        model = self.load()
        # نکته کلیدی بخش ۱۱: استفاده از language_id=None برای مدل فارسی
        wav = model.generate(
            text=text,
            audio_prompt_path=ref_wav_path,
            language_id=None,
            exaggeration=exaggeration,
            cfg_weight=cfg_weight,
            temperature=temperature,
        )
        return wav, model.sr  # 24000 Hz`,
          },
        ],
      },
      {
        heading: 'حل قطعی خطای Perth NoneType و pkg_resources (بدون حذف واترمارک)',
        body: 'طبق مشخصات سخت‌افزاری بخش ۲، نسخه PyTorch 2.6.0+cu124، NumPy 1.25.2 و Chatterbox 0.1.7 را تغییر ندهید و فقط نسخه سازگار Setuptools 80.9.0 را نگه دارید:',
        codeBlocks: [
          {
            title: 'تثبیت نسخه Setuptools برای Perth در محیط اصلی (CMD / PowerShell)',
            language: 'powershell',
            code: `Apps\\venv\\Scripts\\pip.exe install setuptools==80.9.0 --no-deps
Apps\\venv\\Scripts\\python.exe -c "import torch, perth, pkg_resources; print('PyTorch:', torch.__version__, '| CUDA:', torch.cuda.is_available(), '| Perth OK')"`,
          },
        ],
      },
    ],
  },
  {
    id: 'stt_whisper',
    label: '۳. مدل‌های صوت به متن (Faster-Whisper)',
    shortTitle: 'Faster-Whisper CTranslate2',
    summary:
      'نصب دستی ۳ مدل پیشنهادی ویسپر (Persian Turbo INT8، Large-v3، Large-v3-Turbo) در محیط ایزوله و کد اجرای آفلاین روی RTX 3060 Ti.',
    steps: [
      {
        heading: 'ساختار دقیق فایل‌های هر مدل Whisper',
        body: 'موتور Faster-Whisper از فرمت CTranslate2 استفاده می‌کند. اگر مدل‌ها را قبلاً دانلود کرده‌اید، مطمئن شوید فایل model.bin (نه pytorch_model.bin) داخل پوشه قرار دارد:',
        bullets: [
          'Models/Whisper/Persian-Turbo-INT8/ → سبک‌ترین و سریع‌ترین برای فارسی محاوره‌ای فیلم (~820 MB)',
          'Models/Whisper/Large-v3/ → بیشترین دقت چندزبانه (~3.1 GB)',
          'Models/Whisper/Large-v3-Turbo/ → تعادل عالی سرعت و دقت چندزبانه (~1.6 GB)',
          'فایل‌های ضروری هر پوشه: model.bin · config.json · tokenizer.json · vocabulary.json · preprocessor_config.json',
        ],
      },
      {
        heading: 'ایجاد محیط مستقل Whisper (برای جلوگیری از تداخل با NumPy 1.25.2)',
        body: 'برای آنکه وابستگی‌های CTranslate2 و faster-whisper نسخه PyTorch/NumPy موتور Chatterbox را خراب نکنند، آن را در Apps/Whisper/venv نصب کنید:',
        codeBlocks: [
          {
            title: 'ساخت venv ایزوله Faster-Whisper در ویندوز',
            language: 'powershell',
            code: `D:\\Python310\\python.exe -m venv Apps\\Whisper\\venv
Apps\\Whisper\\venv\\Scripts\\pip.exe install faster-whisper ctranslate2`,
          },
          {
            title: 'Engines/STT/whisper_offline.py (اجرای ۱۰۰٪ آفلاین روی GPU یا CPU)',
            language: 'python',
            code: `from pathlib import Path
from faster_whisper import WhisperModel

def transcribe_persian_offline(audio_path: str, model_dir: str, use_gpu: bool = True):
    device = "cuda" if use_gpu else "cpu"
    compute_type = "int8_float16" if use_gpu else "int8"

    # local_files_only=True تضمین می‌کند هیچ درخواستی به اینترنت ارسال نشود
    model = WhisperModel(
        str(Path(model_dir).resolve()),
        device=device,
        compute_type=compute_type,
        local_files_only=True,
    )
    segments, info = model.transcribe(
        audio_path,
        language="fa",
        task="transcribe",   # پیش‌فرض Transcribe نه Translate (بخش ۲۴)
        beam_size=5,
        vad_filter=True,
        word_timestamps=True,
    )
    results = []
    for seg in segments:
        results.append({
            "start": round(seg.start, 3),
            "end": round(seg.end, 3),
            "text": seg.text.strip(),
        })
    return results`,
          },
        ],
      },
    ],
  },
  {
    id: 'complementary_models',
    label: '۴. گوینده، احساس، نویز، جداسازی و FFmpeg',
    shortTitle: 'Pyannote · SER · DeepFilter · CDX23',
    summary:
      'آموزش نصب دستی و ایزوله موتورهای مکمل (تفکیک گوینده، تحلیل احساس، حذف نویز، جداسازی موسیقی فیلم و FFmpeg) بدون تداخل کتابخانه‌ها.',
    steps: [
      {
        heading: '۱. تفکیک خودکار گویندگان (Pyannote Speaker Diarization Community-1)',
        body: 'اگر قبلاً فایل‌های Pyannote را دانلود کرده‌اید، فایل config.yaml و وزن‌ها را در Models/Diarization/Community-1/ قرار دهید و مسیر داخل config.yaml را به مسیر نسبی/محلی اشاره دهید تا در حالت قطع اینترنت بدون نیاز به توکن اجرا شود.',
        codeBlocks: [
          {
            title: 'اجرای آفلاین Pyannote در محیط Apps/Diarization/venv',
            language: 'python',
            code: `import torch
from pyannote.audio import Pipeline

# بارگذاری مستقیم از فایل config.yaml محلی (بدون اینترنت و بدون ارسال توکن)
pipeline = Pipeline.from_pretrained("Models/Diarization/Community-1/config.yaml")
if torch.cuda.is_available():
    pipeline.to(torch.device("cuda"))

diarization = pipeline("Input/Audio/scene.wav", min_speakers=1, max_speakers=4)
for turn, _, speaker in diarization.itertracks(yield_label=True):
    print(f"{turn.start:.2f}s -> {turn.end:.2f}s | {speaker}")`,
          },
        ],
      },
      {
        heading: '۲. تحلیل احساس صدا (Emotion2vec+ و HuBERT Persian SER)',
        body: 'وزن‌های Emotion2vec+ را در Models/Emotion/Emotion2vec/ و مدل فارسی HuBERT را در Models/Emotion/Persian-HuBERT/ قرار دهید:',
        codeBlocks: [
          {
            title: 'بارگذاری آفلاین HuBERT Persian SER',
            language: 'python',
            code: `from transformers import pipeline

ser = pipeline(
    "audio-classification",
    model="Models/Emotion/Persian-HuBERT",
    local_files_only=True,
    device=0,  # 0 = GPU, -1 = CPU
)
print(ser("Input/Audio/dialogue_01.wav"))`,
          },
        ],
      },
      {
        heading: '۳. حذف نویز (DeepFilterNet3) و جداسازی صدای فیلم (MVSEP CDX23 / TIGER-DnR)',
        body: 'برای هر موتور یک venv جداگانه بسازید تا هیچ تداخلی با Chatterbox ایجاد نشود:',
        codeBlocks: [
          {
            title: 'نصب ایزوله محیط‌های حذف نویز و جداسازی + تست FFmpeg محلی',
            language: 'powershell',
            code: `# محیط ایزوله حذف نویز DeepFilterNet3
D:\\Python310\\python.exe -m venv Apps\\NoiseReduction\\venv
Apps\\NoiseReduction\\venv\\Scripts\\pip.exe install deepfilternet

# اجرای حذف نویز آفلاین از پوشه محلی مدل
Apps\\NoiseReduction\\venv\\Scripts\\deepFilter.exe -m Models\\Noise\\DeepFilterNet3 Input\\Audio\\noisy.wav -o Output\\NoiseReduction\\

# تست سلامت FFmpeg محلی (باید فایل‌های ffmpeg.exe و ffprobe.exe در Tools\\FFmpeg\\bin باشند)
Tools\\FFmpeg\\bin\\ffmpeg.exe -version`,
          },
        ],
      },
    ],
  },
  {
    id: 'offline_windows',
    label: '۵. اجرای کاملاً آفلاین و انتقال بین درایوها',
    shortTitle: 'متغیرهای آفلاین و اسکریپت‌های BAT',
    summary:
      'تنظیم ۹ متغیر حیاتی آفلاین ویندوز، جلوگیری از ذخیره فایل حجیم در درایو C، و نحوه انتقال بدون دردسر از درایو E به F یا سیستم دیگر.',
    steps: [
      {
        heading: '۹ متغیر محیطی اجباری برای اجرای واقعی بدون اینترنت (بخش ۶)',
        body: 'تنظیم تنها HF_HUB_OFFLINE کافی نیست؛ باید تمام کش‌های HuggingFace، Torch، Pip، Temp و PKUSeg به پوشه نسبی Cache/ هدایت شوند. در فایل Start_Studio.bat همه این متغیرها خودکار تنظیم می‌شوند:',
        codeBlocks: [
          {
            title: 'Start_Studio.bat کامل و قابل انتقال (با مسیر نسبی %~dp0)',
            language: 'batch',
            code: `@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
set "STUDIO_ROOT=%~dp0"
if "%STUDIO_ROOT:~-1%"=="\\" set "STUDIO_ROOT=%STUDIO_ROOT:~0,-1%"

:: هدایت تمام کش‌ها به داخل پوشه برنامه (جلوگیری از پر شدن درایو C)
set "HF_HOME=%STUDIO_ROOT%\\Cache\\HuggingFace"
set "HF_HUB_CACHE=%STUDIO_ROOT%\\Cache\\HuggingFace\\hub"
set "HF_XET_CACHE=%STUDIO_ROOT%\\Cache\\HuggingFace\\xet"
set "TORCH_HOME=%STUDIO_ROOT%\\Cache\\Torch"
set "PIP_CACHE_DIR=%STUDIO_ROOT%\\Cache\\Pip"
set "TEMP=%STUDIO_ROOT%\\Cache\\Temp"
set "TMP=%STUDIO_ROOT%\\Cache\\Temp"
set "PKUSEG_HOME=%STUDIO_ROOT%\\Cache\\PKUSeg"

:: قفل حالت کاملاً آفلاین
set "HF_HUB_OFFLINE=1"
set "TRANSFORMERS_OFFLINE=1"
set "PATH=%STUDIO_ROOT%\\Tools\\FFmpeg\\bin;%PATH%"

set "PY_EXE=%STUDIO_ROOT%\\Apps\\venv\\Scripts\\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=D:\\Python310\\python.exe"

echo Starting Doble Local Server on http://127.0.0.1:8000 ...
start "" "http://127.0.0.1:8000"
"%PY_EXE%" "%STUDIO_ROOT%\\Scripts\\studio.py"
pause`,
          },
        ],
      },
      {
        heading: 'نحوه ساخت Wheelhouse برای نصب کاملاً آفلاین روی سیستم بدون اینترنت',
        body: 'اگر می‌خواهید در آینده روی یک ویندوز کاملاً بدون اینترنت محیط‌های پایتون را دوباره بسازید، یک‌بار فایل‌های .whl را در پوشه Wheelhouse/ دانلود کنید:',
        codeBlocks: [
          {
            title: 'ذخیره بسته‌های پایتون در Wheelhouse و نصب آفلاین بعدی',
            language: 'powershell',
            code: `# یک‌بار با اینترنت (دانلود whl ها داخل Wheelhouse):
pip download fastapi uvicorn pydantic soundfile librosa setuptools==80.9.0 numpy==1.25.2 -d Wheelhouse

# نصب کاملاً آفلاین روی سیستم مقصد بدون اینترنت:
Apps\\venv\\Scripts\\pip.exe install --no-index --find-links=Wheelhouse fastapi uvicorn pydantic soundfile librosa setuptools==80.9.0 numpy==1.25.2`,
          },
        ],
      },
      {
        heading: 'آزمون واقعی آفلاین (قطع کامل اینترنت)',
        body: 'پس از چیدن مدل‌ها، کابل شبکه یا Wi-Fi را کاملاً قطع کنید و موارد زیر را بسنجید:',
        bullets: [
          'اجرای Start_Studio.bat بدون هیچ خطای ConnectionError یا Cangjie/PKUSeg',
          'بارگذاری فونت فارسی وزیرمتن بدون نیاز به اینترنت (در نسخه وب فعلی به صورت محلی باندل شده است)',
          'تولید یک دیالوگ فارسی کوتاه با Chatterbox و خروجی WAV 24000 Hz',
          'انتقال پوشه ChaterBox از درایو E به F و اجرای مجدد بدون تغییر هیچ کد یا مسیر',
        ],
      },
    ],
  },
  {
    id: 'registry_github',
    label: '۶. رجیستری مدل‌ها و آپلود در گیت‌هاب (ChaterFa)',
    shortTitle: 'models.json و ارسال به GitHub',
    summary:
      'ساختار استاندارد فایل رجیستری Models/Registry/models.json و دستورات دقیق قرار دادن سورس پروژه در مخزن گیت‌هاب ChaterFa بدون آپلود فایل‌های گیگابایتی مدل.',
    steps: [
      {
        heading: 'فایل .gitignore ضروری پیش از آپلود به گیت‌هاب (ChaterFa)',
        body: 'گیت‌هاب اجازه آپلود فایل‌های بالای ۱۰۰ مگابایت را نمی‌دهد؛ بنابراین قبل از Push کردن به مخزن ChaterFa مطمئن شوید پوشه‌های Models، Cache، Apps/venv و خروجی‌های حجیم در .gitignore قرار دارند:',
        codeBlocks: [
          {
            title: 'قوانین ضروری فایل .gitignore برای پروژه دوبله',
            language: 'text',
            code: `# محیط‌های پایتون و نود
node_modules/
dist/
Apps/*/venv/
Apps/venv/
__pycache__/
*.pyc

# مدل‌های حجیم، کش و خروجی‌های صوتی/تصویری
Models/Base/*.pt
Models/Base/*.safetensors
Models/Persian/*.safetensors
Models/Whisper/**/*.bin
Models/Diarization/**/*.bin
Models/Emotion/**/*.pt
Models/Emotion/**/*.bin
Models/Noise/**/*.ckpt*
Models/Separation/**/*.ckpt
Models/Separation/**/*.pt
Cache/
Output/
Wheelhouse/
Backups/
Tools/FFmpeg/bin/*.exe`,
          },
        ],
      },
      {
        heading: 'دستورات کامل آپلود پروژه به مخزن ChaterFa در گیت‌هاب',
        body: 'پس از ساخت مخزن خالی به نام ChaterFa در حساب گیت‌هاب خود، دستورات زیر را در پوشه پروژه اجرا کنید:',
        codeBlocks: [
          {
            title: 'ارسال اولیه کد به مخزن ChaterFa (PowerShell / Git Bash)',
            language: 'bash',
            code: `git init
git add .
git commit -m "Initial release: Doble Persian AI Dubbing Studio (ChaterFa)"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ChaterFa.git
git push -u origin main`,
          },
        ],
      },
      {
        heading: 'ساختار ثبت مدل جدید در Models/Registry/models.json',
        body: 'اگر مدل سفارشی جدیدی (مثلاً نسخه جدیدتر Whisper یا یک مدل فارسی دیگر) دانلود کرده‌اید، کافی است آبجکت آن را به فایل Models/Registry/models.json اضافه کنید:',
        codeBlocks: [
          {
            title: 'نمونه افزودن مدل سفارشی به Models/Registry/models.json',
            language: 'json',
            code: `{
  "id": "custom_whisper_fa",
  "nameFa": "مدل سفارشی ویسپر فارسی",
  "nameEn": "Custom Faster-Whisper Persian",
  "category": "STT",
  "version": "1.0",
  "localPath": "Models/Whisper/Custom/",
  "requiredFiles": [
    "model.bin",
    "config.json",
    "tokenizer.json",
    "vocabulary.json"
  ],
  "supportsGpu": true,
  "supportsCpu": true
}`,
          },
        ],
      },
    ],
  },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a 100% self-contained, single-file offline HTML5 web guide with
 * categorized interactive tabs, light/dark theme switch, searchable parameter & error tables,
 * and 1-click copy buttons on every code block.
 */
export function buildStandaloneOfflineGuideHtml(): string {
  const modelRowsHtml = DEFAULT_AI_MODELS.map(
    (m) => `
      <tr>
        <td><strong>${escapeHtml(m.nameFa)}</strong><br><span class="ltr muted">${escapeHtml(m.nameEn)}</span></td>
        <td class="ltr">${escapeHtml(m.localPath)}</td>
        <td class="ltr">${m.requiredFiles.map((f) => escapeHtml(f)).join('<br>')}</td>
        <td class="ltr">${escapeHtml(m.downloadSize)}</td>
        <td>${escapeHtml(m.manualGuideFa)}</td>
      </tr>`
  ).join('\n');

  const paramRowsHtml = PARAMETER_DOCS.map(
    (p) => `
      <tr class="searchable-param">
        <td><strong>${escapeHtml(p.nameFa)}</strong><br><span class="ltr accent">${escapeHtml(p.nameEn)}</span></td>
        <td class="ltr">${escapeHtml(p.defaultRange)}</td>
        <td>${escapeHtml(p.functionFa)}</td>
        <td>${escapeHtml(p.increaseDecreaseFa)}</td>
        <td>${escapeHtml(p.dubbingUseFa)}<br><span class="warn">خطا: ${escapeHtml(p.commonErrorFa)}</span></td>
      </tr>`
  ).join('\n');

  const errorCardsHtml = ERROR_TROUBLESHOOTING_GUIDE.map(
    (e, idx) => `
      <div class="err-card searchable-err" data-search="${escapeHtml(
        `${e.code} ${e.topicFa} ${e.causeFa} ${e.solutionFa}`
      ).toLowerCase()}">
        <div class="err-head">
          <div>
            <span class="ltr accent strong">${escapeHtml(e.code)}</span>
            <span class="sep">·</span>
            <strong>${escapeHtml(e.topicFa)}</strong>
          </div>
          <span class="sev sev-${e.severity === 'بحرانی' ? 'crit' : e.severity === 'بالا' ? 'high' : 'med'}">اهمیت: ${escapeHtml(e.severity)}</span>
        </div>
        <div class="err-grid">
          <div><strong>علت:</strong> ${escapeHtml(e.causeFa)}</div>
          <div><strong>راهکار:</strong> ${escapeHtml(e.solutionFa)}</div>
        </div>
        <details>
          <summary>جزئیات فنی و دستور رفع خطا</summary>
          <div class="tech-box ltr">${escapeHtml(e.techDetails)}</div>
          ${
            e.cmdFix
              ? `<div class="code-wrap"><div class="code-top"><span class="ltr">CMD / PowerShell</span><button class="copy-btn" data-copy="err_${idx}">کپی دستور</button></div><pre id="err_${idx}" class="ltr"><code>${escapeHtml(e.cmdFix)}</code></pre></div>`
              : ''
          }
        </details>
      </div>`
  ).join('\n');

  const guideTabsButtonsHtml = [
    ...MANUAL_GUIDE_TABS.map(
      (t, i) =>
        `<button class="tab-btn ${i === 0 ? 'active' : ''}" data-tab="${t.id}">${escapeHtml(t.label)}</button>`
    ),
    `<button class="tab-btn" data-tab="models_checklist">۷. چک‌لیست فایل‌های ۱۲ مدل</button>`,
    `<button class="tab-btn" data-tab="params_ref">۸. مرجع ۱۸ پارامتر</button>`,
    `<button class="tab-btn" data-tab="errors_ref">۹. رفع ۲۱ خطای رایج</button>`,
  ].join('\n');

  let codeCounter = 0;
  const guidePanelsHtml = MANUAL_GUIDE_TABS.map(
    (t, i) => `
      <section class="panel ${i === 0 ? 'active' : ''}" id="tab-${t.id}">
        <div class="card hero-card">
          <h2>${escapeHtml(t.label)}</h2>
          <p class="muted">${escapeHtml(t.summary)}</p>
        </div>
        ${t.steps
          .map(
            (st) => `
          <div class="card">
            <h3>${escapeHtml(st.heading)}</h3>
            <p>${escapeHtml(st.body)}</p>
            ${
              st.bullets
                ? `<ul>${st.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                : ''
            }
            ${
              st.codeBlocks
                ? st.codeBlocks
                    .map((cb) => {
                      const cid = `code_${++codeCounter}`;
                      return `
                      <div class="code-wrap">
                        <div class="code-top">
                          <span>${escapeHtml(cb.title)} <small class="ltr muted">(${cb.language})</small></span>
                          <button class="copy-btn" data-copy="${cid}">کپی کد</button>
                        </div>
                        ${cb.description ? `<div class="code-desc">${escapeHtml(cb.description)}</div>` : ''}
                        <pre id="${cid}" class="ltr"><code>${escapeHtml(cb.code)}</code></pre>
                      </div>`;
                    })
                    .join('')
                : ''
            }
            ${st.tip ? `<div class="tip-box"><strong>نکته:</strong> ${escapeHtml(st.tip)}</div>` : ''}
          </div>`
          )
          .join('')}
      </section>`
  ).join('\n');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>راهنمای جامع آفلاین و نصب دستی مدل‌ها — دوبله | صدای ارزشمند</title>
  <style>
    :root {
      --bg: #edf2f7; --panel: #ffffff; --panel2: #f1f5f9;
      --accent: #0d9488; --primary: #0f766e; --text: #334155;
      --muted: #64748b; --border: #cbd5e1;
    }
    .dark {
      --bg: #0b1423; --panel: #172336; --panel2: #223249;
      --accent: #14b8a6; --primary: #0f766e; --text: #e2e8f0;
      --muted: #94a3b8; --border: #2a3c56;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: "Vazirmatn", "Segoe UI", Tahoma, sans-serif;
      background: var(--bg); color: var(--text); font-size: 14px; line-height: 1.75;
    }
    .ltr { direction: ltr; unicode-bidi: isolate; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
    .muted { color: var(--muted); }
    .accent { color: var(--accent); }
    .strong { font-weight: 700; }
    .warn { color: #d97706; font-size: 12px; }
    header {
      background: var(--panel); border-bottom: 1px solid var(--border);
      position: sticky; top: 0; z-index: 20;
    }
    .wrap { width: 96%; max-width: 1380px; margin: 0 auto; padding: 14px 12px; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; }
    .brand { font-size: 17px; font-weight: 800; color: var(--primary); }
    .dark .brand { color: #2dd4bf; }
    .btn {
      height: 36px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--panel2); color: var(--text); cursor: pointer; font-family: inherit; font-size: 12px; font-weight: 600;
    }
    .btn:hover { border-color: var(--accent); }
    .tabs {
      display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px;
      background: var(--panel); padding: 12px; border-radius: 12px; border: 1px solid var(--border);
    }
    .tab-btn {
      height: 36px; padding: 0 14px; border-radius: 8px; border: 1px solid transparent;
      background: var(--panel2); color: var(--text); cursor: pointer; font-family: inherit; font-size: 12px; font-weight: 600;
    }
    .tab-btn.active { background: var(--primary); color: #fff; }
    .panel { display: none; }
    .panel.active { display: block; }
    .card {
      background: var(--panel); border: 1px solid var(--border); border-radius: 12px;
      padding: 18px; margin-bottom: 14px;
    }
    .hero-card { background: linear-gradient(135deg, rgba(15,118,110,0.08), rgba(13,148,136,0.03)); }
    h2 { margin: 0 0 6px; font-size: 18px; }
    h3 { margin: 0 0 8px; font-size: 15px; color: var(--primary); }
    .dark h3 { color: #2dd4bf; }
    ul { padding-right: 20px; margin: 8px 0; }
    li { margin-bottom: 5px; }
    .code-wrap { margin: 12px 0; border-radius: 10px; overflow: hidden; border: 1px solid #334155; background: #0f172a; }
    .code-top {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 8px 12px; background: #1e293b; color: #e2e8f0; font-size: 12px; font-weight: 600;
    }
    .code-desc { padding: 8px 12px; background: #162235; color: #cbd5e1; font-size: 12px; border-bottom: 1px solid #334155; }
    pre { margin: 0; padding: 14px; overflow-x: auto; color: #5eead4; font-size: 12.5px; line-height: 1.65; }
    .copy-btn {
      height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid #475569;
      background: #0f766e; color: #fff; cursor: pointer; font-family: inherit; font-size: 11px;
    }
    .copy-btn:hover { background: #0d9488; }
    .tip-box {
      margin-top: 10px; padding: 10px 14px; border-radius: 8px;
      background: var(--panel2); border: 1px solid var(--border); font-size: 12.5px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { padding: 10px; border-bottom: 1px solid var(--border); text-align: right; vertical-align: top; }
    th { background: var(--panel2); font-weight: 700; }
    .table-scroll { overflow-x: auto; }
    .search-input {
      width: 100%; max-width: 380px; height: 36px; padding: 0 12px; border-radius: 8px;
      border: 1px solid var(--border); background: var(--panel2); color: var(--text); font-family: inherit; margin-bottom: 12px;
    }
    .err-card { padding: 12px 0; border-bottom: 1px solid var(--border); }
    .err-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
    .err-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px; font-size: 13px; margin-bottom: 6px; }
    .sev { font-size: 11px; font-weight: 700; }
    .sev-crit { color: #dc2626; } .sev-high { color: #d97706; } .sev-med { color: var(--muted); }
    .tech-box { padding: 8px 10px; border-radius: 6px; background: var(--panel2); font-size: 12px; margin: 8px 0; }
    details summary { cursor: pointer; font-size: 12px; font-weight: 600; color: var(--accent); }
    footer { text-align: center; padding: 18px; font-size: 12px; color: var(--muted); }
  </style>
</head>
<body>
  <header>
    <div class="wrap header-inner">
      <div class="brand">دوبله — صدای ارزشمند | راهنمای جامع آفلاین، نصب دستی مدل‌ها و کدهای اجرایی</div>
      <button class="btn" id="themeToggle">تغییر تم روشن / تاریک</button>
    </div>
  </header>

  <main class="wrap">
    <nav class="tabs" aria-label="تب‌های راهنما">
      ${guideTabsButtonsHtml}
    </nav>

    ${guidePanelsHtml}

    <section class="panel" id="tab-models_checklist">
      <div class="card">
        <h2>۷. چک‌لیست دقیق مسیر و فایل‌های ضروری ۱۲ مدل هوش مصنوعی</h2>
        <p class="muted">مدل‌هایی که قبلاً دانلود کرده‌اید را دقیقاً در ستون «مسیر محلی» قرار دهید و نام فایل‌ها را با ستون «فایل‌های ضروری» تطبیق دهید.</p>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>مدل</th>
                <th>مسیر محلی (نسبی)</th>
                <th>فایل‌های ضروری</th>
                <th>حجم تقریبی</th>
                <th>توضیح نصب دستی</th>
              </tr>
            </thead>
            <tbody>${modelRowsHtml}</tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="panel" id="tab-params_ref">
      <div class="card">
        <h2>۸. مرجع کامل ۱۸ پارامتر تولید گفتار، زیرنویس و مسترینگ</h2>
        <input type="text" class="search-input" id="paramSearch" placeholder="جستجو در نام پارامتر (مثل Exaggeration، CFG، LUFS)..." />
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>پارامتر</th>
                <th>مقدار / محدوده</th>
                <th>عملکرد</th>
                <th>اثر افزایش و کاهش</th>
                <th>کاربرد دوبله و خطا</th>
              </tr>
            </thead>
            <tbody>${paramRowsHtml}</tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="panel" id="tab-errors_ref">
      <div class="card">
        <h2>۹. راهنمای رفع ۲۱ خطای شناخته‌شده</h2>
        <input type="text" class="search-input" id="errSearch" placeholder="جستجوی نام خطا (مثل CUDA، Perth، FFmpeg، Cangjie)..." />
        <div id="errList">${errorCardsHtml}</div>
      </div>
    </section>
  </main>

  <footer>دوبله — صدای ارزشمند | نسخه راهنمای مستقل آفلاین (بدون نیاز به اینترنت و سرور)</footer>

  <script>
    const tabs = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.panel');
    tabs.forEach(btn => {
      btn.addEventListener('click', () => {
        tabs.forEach(b => b.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById('tab-' + btn.dataset.tab);
        if (target) target.classList.add('active');
      });
    });

    document.getElementById('themeToggle').addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
    });

    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pre = document.getElementById(btn.dataset.copy);
        if (!pre) return;
        navigator.clipboard.writeText(pre.innerText).then(() => {
          const old = btn.textContent;
          btn.textContent = 'کپی شد ✓';
          setTimeout(() => btn.textContent = old, 1800);
        });
      });
    });

    const errSearch = document.getElementById('errSearch');
    if (errSearch) {
      errSearch.addEventListener('input', e => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('.searchable-err').forEach(el => {
          el.style.display = el.dataset.search.includes(q) ? '' : 'none';
        });
      });
    }

    const paramSearch = document.getElementById('paramSearch');
    if (paramSearch) {
      paramSearch.addEventListener('input', e => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('.searchable-param').forEach(el => {
          el.style.display = el.innerText.toLowerCase().includes(q) ? '' : 'none';
        });
      });
    }
  </script>
</body>
</html>`;
}

export function downloadStandaloneOfflineGuideHtml(): void {
  const html = buildStandaloneOfflineGuideHtml();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Doble_Comprehensive_Guide_FA.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
