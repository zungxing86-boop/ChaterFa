/**
 * Generates the self-contained offline RTL Persian Web UI (WebUI/index.html)
 * served directly by Scripts/studio.py at http://127.0.0.1:8000/ on Windows.
 * Works 100% offline with zero external CDN or Node.js required, and connects
 * directly to the local FastAPI endpoints (/api/health, /api/models/scan,
 * /api/voices/list, /api/projects/list, /api/tts/generate, /api/system/open-folder).
 */
export function buildLocalWindowsWebUIHtml(): string {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>دوبله — صدای ارزشمند | استودیوی محلی آفلاین ویندوز</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --muted: #f1f5f9;
      --border: #cbd5e1;
      --text: #0f172a;
      --sub: #475569;
      --primary: #0f766e;
      --primary-hover: #0d9488;
      --ok: #15803d;
      --warn: #b45309;
      --err: #b91c1c;
    }
    html.dark {
      --bg: #0f172a;
      --surface: #172336;
      --muted: #223249;
      --border: #2a3c56;
      --text: #f1f5f9;
      --sub: #94a3b8;
      --primary: #0d9488;
      --primary-hover: #14b8a6;
      --ok: #4ade80;
      --warn: #fbbf24;
      --err: #f87171;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Vazirmatn, Tahoma, 'Segoe UI', sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.7;
      font-size: 14px;
    }
    .ltr { direction: ltr; unicode-bidi: embed; font-family: Consolas, 'Cascadia Code', monospace; }
    .container { max-width: 1280px; margin: 0 auto; padding: 16px; }
    .header {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
    }
    .brand h1 { margin: 0; font-size: 20px; font-weight: 800; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: var(--sub); }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    button, .btn {
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      padding: 8px 14px;
      border-radius: 9px;
      border: 1px solid var(--border);
      background: var(--muted);
      color: var(--text);
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s, border-color 0.15s;
    }
    button:hover, .btn:hover { border-color: var(--primary); }
    .btn-primary {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .btn-primary:hover { background: var(--primary-hover); border-color: var(--primary-hover); }
    .btn-primary:disabled { opacity: 0.6; cursor: wait; }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .tab-btn.active {
      background: var(--primary);
      border-color: var(--primary);
      color: #ffffff;
    }
    .panel { display: none; }
    .panel.active { display: block; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .card h2 { margin: 0 0 10px; font-size: 16px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
    .stat {
      background: var(--muted);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .stat .label { font-size: 11px; color: var(--sub); }
    .stat .val { font-size: 14px; font-weight: 700; margin-top: 2px; }
    textarea, select, input[type="text"], input[type="number"] {
      width: 100%;
      font-family: inherit;
      font-size: 13px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--muted);
      color: var(--text);
    }
    label.field { display: block; margin-bottom: 10px; font-size: 12px; }
    label.field span { display: block; margin-bottom: 4px; font-weight: 600; color: var(--sub); }
    .range-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 2px; }
    input[type="range"] { width: 100%; accent-color: var(--primary); }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 9px 10px; border-bottom: 1px solid var(--border); text-align: right; vertical-align: top; }
    th { background: var(--muted); font-weight: 700; }
    .status-ok { color: var(--ok); font-weight: 700; }
    .status-warn { color: var(--warn); font-weight: 700; }
    .status-err { color: var(--err); font-weight: 700; }
    .notice {
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--muted);
      border-right: 4px solid var(--primary);
      font-size: 12px;
      margin-bottom: 12px;
    }
    .voice-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
    .voice-card {
      background: var(--muted);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .voice-card.selected { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(15,118,110,0.22); }
    audio { width: 100%; height: 34px; }
    pre.log {
      background: #0b1120;
      color: #5eead4;
      padding: 12px;
      border-radius: 10px;
      overflow-x: auto;
      font-size: 12px;
      max-height: 220px;
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <div class="brand">
        <h1>دوبله — صدای ارزشمند (سرور محلی ویندوز)</h1>
        <p id="root-info">در حال اتصال به سرور محلی http://127.0.0.1:8000 ...</p>
      </div>
      <div class="actions">
        <a class="btn" href="/guide" target="_blank">راهنمای جامع آفلاین (HTML)</a>
        <button type="button" onclick="openFolder('Output/TTS')">پوشه خروجی‌ها</button>
        <button type="button" onclick="openFolder('Models')">پوشه مدل‌ها</button>
        <button type="button" onclick="refreshAll()">بروزرسانی زنده</button>
        <button type="button" onclick="toggleTheme()">تغییر تم روشن/تیره</button>
      </div>
    </header>

    <div class="grid-4" style="margin-bottom: 14px;">
      <div class="stat"><div class="label">وضعیت کارت گرافیک (CUDA)</div><div class="val" id="st-gpu">...</div></div>
      <div class="stat"><div class="label">مدل فارسی Chatterbox V2.5</div><div class="val" id="st-persian">...</div></div>
      <div class="stat"><div class="label">بانک صدای دوبلرها (Voices)</div><div class="val" id="st-voices">...</div></div>
      <div class="stat"><div class="label">فضای آزاد دیسک / FFmpeg</div><div class="val" id="st-disk">...</div></div>
    </div>

    <nav class="tabs">
      <button type="button" class="tab-btn active" data-tab="tts">۱. تولید صدای فارسی (Chatterbox V2.5)</button>
      <button type="button" class="tab-btn" data-tab="models">۲. اسکن زنده مدل‌های سیستم</button>
      <button type="button" class="tab-btn" data-tab="voices">۳. بانک صدای دوبلرها (Voices)</button>
      <button type="button" class="tab-btn" data-tab="projects">۴. پروژه‌ها و افکت‌ها</button>
      <button type="button" class="tab-btn" data-tab="system">۵. گزارش سیستم و لاگ</button>
    </nav>

    <!-- Tab 1: Real Persian TTS -->
    <section id="panel-tts" class="panel active">
      <div class="grid-2">
        <div class="card">
          <h2>تولید گفتار فارسی آفلاین با مدل‌های موجود شما</h2>
          <div class="notice">
            این بخش مستقیماً از مدل‌های نصب‌شده در <span class="ltr">Models/Base</span> و <span class="ltr">Models/Persian/t3_fa_expressive.safetensors</span> (با <span class="ltr">language_id=None</span>) و صدای مرجع پوشه <span class="ltr">Voices/</span> استفاده می‌کند.
          </div>
          <label class="field">
            <span>متن فارسی دیالوگ:</span>
            <textarea id="tts-text" rows="5" placeholder="متن فارسی خود را اینجا بنویسید...">سلام! این یک تست واقعی از استودیوی محلی و آفلاین دوبله با مدل فارسی چترباکس روی ویندوز است.</textarea>
          </label>
          <label class="field">
            <span>انتخاب صدای مرجع از پوشه Voices شما:</span>
            <select id="tts-voice"></select>
          </label>
          <div class="grid-2">
            <label class="field">
              <span>دستگاه پردازش:</span>
              <select id="tts-device">
                <option value="cuda">CUDA (کارت گرافیک NVIDIA — پیشنهادی)</option>
                <option value="cpu">CPU (پردازنده مرکزی)</option>
              </select>
            </label>
            <label class="field">
              <span>Seed ثابت (۰ = تصادفی):</span>
              <input type="number" id="tts-seed" value="0" min="0" max="999999" class="ltr" />
            </label>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
            <button type="button" id="btn-generate" class="btn-primary" onclick="generateTTS()">تولید صدای واقعی (WAV)</button>
            <button type="button" onclick="openFolder('Output/TTS')">باز کردن پوشه Output/TTS</button>
          </div>
          <div id="tts-status" style="margin-top:10px; font-size:12px;"></div>
        </div>

        <div class="card">
          <h2>پارامترهای مدل فارسی + خروجی صوتی</h2>
          <div style="margin-bottom:10px;">
            <div class="range-row"><span>شدت احساس (Exaggeration)</span><strong class="ltr" id="v-exag">0.55</strong></div>
            <input type="range" id="p-exag" min="0.1" max="1.5" step="0.05" value="0.55" oninput="document.getElementById('v-exag').textContent=this.value" />
          </div>
          <div style="margin-bottom:10px;">
            <div class="range-row"><span>پایبندی به صدای مرجع (CFG Weight)</span><strong class="ltr" id="v-cfg">0.50</strong></div>
            <input type="range" id="p-cfg" min="0.0" max="1.0" step="0.05" value="0.50" oninput="document.getElementById('v-cfg').textContent=this.value" />
          </div>
          <div style="margin-bottom:10px;">
            <div class="range-row"><span>تنوع لحن (Temperature)</span><strong class="ltr" id="v-temp">0.80</strong></div>
            <input type="range" id="p-temp" min="0.1" max="1.5" step="0.05" value="0.80" oninput="document.getElementById('v-temp').textContent=this.value" />
          </div>
          <div style="margin-bottom:10px;">
            <div class="range-row"><span>Top-P</span><strong class="ltr" id="v-topp">0.95</strong></div>
            <input type="range" id="p-topp" min="0.5" max="1.0" step="0.01" value="0.95" oninput="document.getElementById('v-topp').textContent=this.value" />
          </div>
          <div style="margin-bottom:14px;">
            <div class="range-row"><span>جلوگیری از تکرار (Repetition Penalty)</span><strong class="ltr" id="v-rep">1.20</strong></div>
            <input type="range" id="p-rep" min="1.0" max="2.5" step="0.05" value="1.20" oninput="document.getElementById('v-rep').textContent=this.value" />
          </div>

          <div class="stat" style="margin-top:12px;">
            <div class="label">پخش‌کننده خروجی تولیدشده:</div>
            <audio id="tts-player" controls style="margin-top:8px;"></audio>
            <div id="tts-file-info" class="ltr" style="font-size:11px; color:var(--sub); margin-top:6px;">هنوز صدایی تولید نشده است.</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Tab 2: Live Model Scanner -->
    <section id="panel-models" class="panel">
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <h2 style="margin:0;">اسکن زنده پوشه Models/ روی سیستم شما</h2>
          <button type="button" onclick="loadModels()">اسکن مجدد دیسک</button>
        </div>
        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr>
                <th>نام مدل</th>
                <th>مسیر نسبی</th>
                <th>وضعیت روی دیسک</th>
                <th>حجم یافت‌شده</th>
                <th>فایل‌های ناقص</th>
                <th>اقدام</th>
              </tr>
            </thead>
            <tbody id="models-tbody"></tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Tab 3: Voices Bank -->
    <section id="panel-voices" class="panel">
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
          <h2 style="margin:0;">فایل‌های صدای مرجع یافت‌شده در پوشه Voices/</h2>
          <button type="button" onclick="openFolder('Voices')">باز کردن پوشه Voices</button>
        </div>
        <div id="voices-grid" class="voice-grid"></div>
      </div>
    </section>

    <!-- Tab 4: Projects & SoundEffects -->
    <section id="panel-projects" class="panel">
      <div class="grid-2">
        <div class="card">
          <h2>پروژه‌های دوبله موجود در Projects/</h2>
          <div id="projects-list"></div>
        </div>
        <div class="card">
          <h2>پوشه‌های افکت صوتی موجود در SoundEffects/</h2>
          <div id="sfx-list"></div>
        </div>
      </div>
    </section>

    <!-- Tab 5: System Health -->
    <section id="panel-system" class="panel">
      <div class="card">
        <h2>گزارش کامل سرور محلی و محیط پایتون</h2>
        <pre id="sys-json" class="log ltr">در حال دریافت...</pre>
      </div>
    </section>
  </div>

  <script>
    const state = { voices: [], models: [], selectedVoice: '' };

    function toggleTheme() {
      document.documentElement.classList.toggle('dark');
      localStorage.setItem('doble_local_theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    }
    if (localStorage.getItem('doble_local_theme') === 'dark') document.documentElement.classList.add('dark');

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('panel-' + btn.dataset.tab).classList.add('active');
      });
    });

    async function openFolder(relPath) {
      await fetch('/api/system/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ relative_path: relPath })
      });
    }

    async function loadHealth() {
      const res = await fetch('/api/health');
      const d = await res.json();
      document.getElementById('root-info').textContent = 'مسیر فعال استودیو: ' + (d.studio_root || '') + ' | Python ' + d.python_version;
      document.getElementById('st-gpu').innerHTML = d.cuda_available
        ? '<span class="status-ok">' + d.gpu_name + ' (' + d.vram_total_gb + ' GB)</span>'
        : '<span class="status-warn">CPU Mode (CUDA غیرفعال)</span>';
      document.getElementById('st-disk').innerHTML = d.free_disk_gb + ' GB آزاد | FFmpeg: ' + (d.ffmpeg_available ? '<span class="status-ok">آماده</span>' : '<span class="status-warn">یافت نشد</span>');
      document.getElementById('sys-json').textContent = JSON.stringify(d, null, 2);
    }

    async function loadModels() {
      const res = await fetch('/api/models/scan');
      const d = await res.json();
      state.models = d.models || [];
      const baseOk = state.models.find(m => m.id === 'chatterbox_base')?.installed;
      const faOk = state.models.find(m => m.id === 'chatterbox_persian')?.installed;
      document.getElementById('st-persian').innerHTML = (baseOk && faOk)
        ? '<span class="status-ok">نصب و آماده تولید صدا (100%)</span>'
        : '<span class="status-err">ناقص (تب اسکن مدل‌ها را ببینید)</span>';

      const tbody = document.getElementById('models-tbody');
      tbody.innerHTML = state.models.map(m => \`
        <tr>
          <td><strong>\${m.name_fa}</strong><div class="ltr" style="font-size:11px;color:var(--sub)">\${m.id}</div></td>
          <td class="ltr">\${m.path}</td>
          <td>\${m.installed ? '<span class="status-ok">نصب و سالم ✓</span>' : (m.size_mb > 0 ? '<span class="status-warn">ناقص</span>' : '<span class="status-err">نصب نشده</span>')}</td>
          <td class="ltr">\${m.size_mb > 0 ? m.size_mb.toFixed(1) + ' MB' : '0 MB'}</td>
          <td class="ltr" style="font-size:11px;">\${(m.missing_files || []).length ? m.missing_files.join(', ') : '—'}</td>
          <td><button type="button" onclick="openFolder('\${m.path.replace(/\\\\/g, '/')}')">باز کردن پوشه</button></td>
        </tr>
      \`).join('');
    }

    async function loadVoices() {
      const res = await fetch('/api/voices/list');
      const d = await res.json();
      state.voices = d.voices || [];
      document.getElementById('st-voices').textContent = state.voices.length + ' فایل صدای مرجع آماده';

      const sel = document.getElementById('tts-voice');
      sel.innerHTML = '<option value="">-- بدون صدای مرجع (صدای پیش‌فرض مدل) --</option>' +
        state.voices.map(v => \`<option value="\${v.relative_path}">\${v.name} (\${v.size_kb} KB)</option>\`).join('');
      if (state.voices.length > 0 && !state.selectedVoice) {
        state.selectedVoice = state.voices[0].relative_path;
        sel.value = state.selectedVoice;
      }

      const grid = document.getElementById('voices-grid');
      if (!state.voices.length) {
        grid.innerHTML = '<div class="notice">فایل صوتی (wav/mp3) در پوشه Voices یافت نشد.</div>';
        return;
      }
      grid.innerHTML = state.voices.map(v => \`
        <div class="voice-card \${state.selectedVoice === v.relative_path ? 'selected' : ''}">
          <div><strong>\${v.name}</strong></div>
          <div class="ltr" style="font-size:11px;color:var(--sub)">\${v.relative_path} · \${v.size_kb} KB</div>
          <audio controls preload="none" src="/api/files/stream?path=\${encodeURIComponent(v.relative_path)}"></audio>
          <button type="button" class="btn-primary" onclick="selectVoice('\${v.relative_path.replace(/'/g, "\\\\'")}')">انتخاب به عنوان صدای مرجع TTS</button>
        </div>
      \`).join('');
    }

    function selectVoice(relPath) {
      state.selectedVoice = relPath;
      document.getElementById('tts-voice').value = relPath;
      document.querySelector('[data-tab="tts"]').click();
    }

    async function loadProjects() {
      const res = await fetch('/api/projects/list');
      const d = await res.json();
      const projEl = document.getElementById('projects-list');
      if (!(d.projects || []).length) {
        projEl.innerHTML = '<div class="notice">پروژه‌ای در پوشه Projects یافت نشد.</div>';
      } else {
        projEl.innerHTML = d.projects.map(p => \`
          <div class="stat" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div class="val">\${p.name}</div>
              <div class="label">تعداد دیالوگ‌ها: \${p.dialogue_count} | کلیپ‌های صوتی: \${p.clip_count}</div>
            </div>
            <button type="button" onclick="openFolder('Projects/\${p.name}')">باز کردن پوشه</button>
          </div>
        \`).join('');
      }
      const sfxEl = document.getElementById('sfx-list');
      sfxEl.innerHTML = (d.sound_effects || []).map(s => \`
        <div class="stat" style="margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
          <span><strong class="ltr">\${s.folder}</strong> (\${s.file_count} فایل)</span>
          <button type="button" onclick="openFolder('SoundEffects/\${s.folder}')">باز کردن</button>
        </div>
      \`).join('');
    }

    async function generateTTS() {
      const btn = document.getElementById('btn-generate');
      const status = document.getElementById('tts-status');
      const text = document.getElementById('tts-text').value.trim();
      if (!text) {
        status.innerHTML = '<span class="status-err">لطفاً ابتدا متن فارسی را وارد کنید.</span>';
        return;
      }
      btn.disabled = true;
      status.innerHTML = '<span class="status-warn">در حال بارگذاری مدل فارسی Chatterbox V2.5 و تولید صدا (بار اول ممکن است ۲۰ تا ۴۰ ثانیه طول بکشد)...</span>';

      try {
        const payload = {
          text,
          voice_path: document.getElementById('tts-voice').value || null,
          device: document.getElementById('tts-device').value,
          params: {
            exaggeration: parseFloat(document.getElementById('p-exag').value),
            cfg_weight: parseFloat(document.getElementById('p-cfg').value),
            temperature: parseFloat(document.getElementById('p-temp').value),
            top_p: parseFloat(document.getElementById('p-topp').value),
            repetition_penalty: parseFloat(document.getElementById('p-rep').value),
            seed: parseInt(document.getElementById('tts-seed').value || '0', 10)
          }
        };
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({ detail: res.statusText }));
          throw new Error(errData.detail || 'خطا در تولید صدا');
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const player = document.getElementById('tts-player');
        player.src = url;
        player.play().catch(() => {});
        const savedFile = res.headers.get('X-Output-File') || 'Output/TTS/';
        const durMs = res.headers.get('X-Audio-Duration-Ms') || '';
        document.getElementById('tts-file-info').textContent = 'ذخیره شد در: ' + savedFile + (durMs ? ' (' + (Number(durMs)/1000).toFixed(2) + 's)' : '');
        status.innerHTML = '<span class="status-ok">صدا با موفقیت تولید و ذخیره شد ✓</span>';
      } catch (err) {
        status.innerHTML = '<span class="status-err">خطا: ' + err.message + '</span>';
      } finally {
        btn.disabled = false;
      }
    }

    async function refreshAll() {
      await Promise.all([loadHealth(), loadModels(), loadVoices(), loadProjects()]);
    }
    refreshAll();
  </script>
</body>
</html>`;
}
