import { DubDialogue } from '../types/studio';

const WINDOWS_FORBIDDEN = /[<>:"/\\|?*\x00-\x1F]/;
const WINDOWS_RESERVED = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;

export function validateWindowsProjectName(name: string): { valid: boolean; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: 'نام پروژه الزامی است.' };
  }
  if (trimmed.length > 80) {
    return { valid: false, error: 'نام پروژه نباید بیشتر از ۸۰ کاراکتر باشد.' };
  }
  if (trimmed.includes('..') || WINDOWS_FORBIDDEN.test(trimmed)) {
    return {
      valid: false,
      error: 'نام پروژه شامل کاراکتر غیرمجاز ویندوز (< > : " / \\ | ? *) یا مسیر نسبی است.',
    };
  }
  if (WINDOWS_RESERVED.test(trimmed)) {
    return { valid: false, error: 'این نام توسط سیستم‌عامل ویندوز رزرو شده است.' };
  }
  if (trimmed.endsWith('.') || trimmed.endsWith(' ')) {
    return { valid: false, error: 'نام پروژه در ویندوز نباید با نقطه یا فاصله تمام شود.' };
  }
  return { valid: true };
}

export function normalizePersianText(input: string): string {
  return input
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c+/g, '\u200c')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeFilenameSegment(input: string): string {
  const cleaned = input
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .trim();
  return cleaned || 'Unknown';
}

export function formatMsToTimestamp(ms: number, separator: '.' | ',' = '.'): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3600000);
  const mins = Math.floor((clamped % 3600000) / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}${separator}${String(millis).padStart(3, '0')}`;
}

export function formatMsToAssTime(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3600000);
  const mins = Math.floor((clamped % 3600000) / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const centis = Math.floor((clamped % 1000) / 10);
  return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(
    centis
  ).padStart(2, '0')}`;
}

/**
 * Exact Section 20 naming standard:
 * HH-MM-SS-mmm - ActorName - ID.wav
 * Example: 00-00-03-020 - William - 000001.wav
 */
export function buildDubOutputFilename(startMs: number, actorName: string, id: string): string {
  const clamped = Math.max(0, Math.round(startMs));
  const hours = Math.floor(clamped / 3600000);
  const mins = Math.floor((clamped % 3600000) / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;
  const timePart = `${String(hours).padStart(2, '0')}-${String(mins).padStart(2, '0')}-${String(
    secs
  ).padStart(2, '0')}-${String(millis).padStart(3, '0')}`;
  const safeActor = sanitizeFilenameSegment(actorName || 'Speaker');
  return `${timePart} - ${safeActor} - ${id}.wav`;
}

export function computeDialogueFingerprint(parts: {
  text: string;
  dubberId: string;
  emotionId: string;
  modelId: string;
  paramsJson: string;
}): string {
  const raw = `${parts.text}|${parts.dubberId}|${parts.emotionId}|${parts.modelId}|${parts.paramsJson}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

function parseAssTimeToMs(str: string): number {
  const m = str.trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[.:](\d{1,3})$/);
  if (!m) return 0;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const s = parseInt(m[3], 10);
  const fracRaw = m[4];
  const ms =
    fracRaw.length === 2
      ? parseInt(fracRaw, 10) * 10
      : fracRaw.length === 1
      ? parseInt(fracRaw, 10) * 100
      : parseInt(fracRaw.slice(0, 3), 10);
  return h * 3600000 + min * 60000 + s * 1000 + ms;
}

function parseSrtVttTimeToMs(str: string): number {
  const cleaned = str.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = parseInt(parts[0], 10) || 0;
    const m = parseInt(parts[1], 10) || 0;
    const [sStr, msStr = '0'] = parts[2].split('.');
    const s = parseInt(sStr, 10) || 0;
    const ms = parseInt(msStr.padEnd(3, '0').slice(0, 3), 10) || 0;
    return h * 3600000 + m * 60000 + s * 1000 + ms;
  }
  if (parts.length === 2) {
    const m = parseInt(parts[0], 10) || 0;
    const [sStr, msStr = '0'] = parts[1].split('.');
    const s = parseInt(sStr, 10) || 0;
    const ms = parseInt(msStr.padEnd(3, '0').slice(0, 3), 10) || 0;
    return m * 60000 + s * 1000 + ms;
  }
  return 0;
}

export function cleanAssDisplayTags(raw: string): string {
  return raw
    .replace(/\{[^}]*\}/g, '') // remove ASS override tags {\pos...}, {\i1}, etc.
    .replace(/\\N|\\n/g, ' ')
    .replace(/\\h/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanSrtHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedSubtitleResult {
  format: 'ASS' | 'SRT' | 'VTT';
  dialogues: DubDialogue[];
  actors: string[];
  warnings: string[];
}

export function parseSubtitleContent(
  content: string,
  fileName: string,
  defaultDubberId: string
): ParsedSubtitleResult {
  const warnings: string[] = [];
  const lower = fileName.toLowerCase();
  const normalizedContent = content.replace(/^\uFEFF/, '');

  const isAss = lower.endsWith('.ass') || lower.endsWith('.ssa') || /\[Events\]/i.test(normalizedContent);
  const isVtt = lower.endsWith('.vtt') || /^WEBVTT/i.test(normalizedContent.trim());

  const dialogues: DubDialogue[] = [];

  if (isAss) {
    const lines = normalizedContent.split(/\r?\n/);
    let inEvents = false;
    let formatCols: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('[')) {
        inEvents = /^\[Events\]$/i.test(line);
        continue;
      }
      if (!inEvents) continue;

      if (/^Format:/i.test(line)) {
        formatCols = line
          .slice(7)
          .split(',')
          .map((c) => c.trim().toLowerCase());
        continue;
      }

      // Section 17: Ignore Comment: lines
      if (/^Comment:/i.test(line)) continue;

      if (/^Dialogue:/i.test(line)) {
        if (formatCols.length === 0) {
          formatCols = [
            'layer',
            'start',
            'end',
            'style',
            'name',
            'marginl',
            'marginr',
            'marginv',
            'effect',
            'text',
          ];
          warnings.push('سرتیتر Format در بخش [Events] یافت نشد؛ ساختار استاندارد ASS استفاده شد.');
        }

        const body = line.slice(9).trim();
        const textColIdx = formatCols.indexOf('text');
        const colCount = formatCols.length;
        const fields: string[] = [];
        let cursor = 0;

        for (let i = 0; i < colCount; i++) {
          if (i === textColIdx || i === colCount - 1) {
            fields.push(body.slice(cursor));
            break;
          }
          const commaPos = body.indexOf(',', cursor);
          if (commaPos === -1) {
            fields.push(body.slice(cursor));
            cursor = body.length;
          } else {
            fields.push(body.slice(cursor, commaPos));
            cursor = commaPos + 1;
          }
        }

        const getField = (names: string[]) => {
          for (const n of names) {
            const idx = formatCols.indexOf(n);
            if (idx !== -1 && fields[idx] !== undefined) return fields[idx].trim();
          }
          return '';
        };

        const startMs = parseAssTimeToMs(getField(['start']));
        const endMs = parseAssTimeToMs(getField(['end']));
        const actorRaw = getField(['name', 'actor']);
        const style = getField(['style']);
        const effect = getField(['effect']);
        const layer = parseInt(getField(['layer']), 10) || 0;
        const rawText = getField(['text']);
        const cleanText = cleanAssDisplayTags(rawText);

        if (!cleanText) continue;

        const actor = actorRaw || 'بدون_اکتور';
        if (!actorRaw) {
          warnings.push(`ردیف زمان ${formatMsToTimestamp(startMs)} فاقد نام اکتور است (انتساب دستی).`);
        }

        const seq = dialogues.length + 1;
        const id = String(seq).padStart(6, '0');
        dialogues.push({
          id,
          index: seq,
          startMs,
          endMs: Math.max(endMs, startMs + 350),
          actor,
          dubberId: defaultDubberId,
          rawText,
          cleanText,
          style,
          layer,
          effect,
          emotionId: 'neutral',
          status: 'pending',
          outputFilename: buildDubOutputFilename(startMs, actor, id),
        });
      }
    }

    // Sort chronologically & reassign stable IDs while marking overlaps
    dialogues.sort((a, b) => a.startMs - b.startMs);
    dialogues.forEach((d, idx) => {
      d.index = idx + 1;
      d.id = String(idx + 1).padStart(6, '0');
      d.outputFilename = buildDubOutputFilename(d.startMs, d.actor, d.id);
      if (idx > 0 && d.startMs < dialogues[idx - 1].endMs) {
        d.overlapWarning = true;
      }
    });

    const actors = Array.from(new Set(dialogues.map((d) => d.actor)));
    return { format: 'ASS', dialogues, actors, warnings: warnings.slice(0, 8) };
  }

  // SRT or VTT parser
  const blocks = normalizedContent
    .replace(/^WEBVTT[^\n]*\n?/i, '')
    .split(/\r?\n\r?\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim());
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;

    const [startRaw, endRawPart] = lines[timeIdx].split('-->');
    const endRaw = endRawPart.trim().split(/\s+/)[0];
    const startMs = parseSrtVttTimeToMs(startRaw);
    const endMs = parseSrtVttTimeToMs(endRaw);
    const rawText = lines.slice(timeIdx + 1).join('\n').trim();
    let cleanText = cleanSrtHtmlTags(rawText);
    if (!cleanText) continue;

    // Extract explicit actor prefix if provided (e.g. "[speaker:William] سلام" or "William: سلام")
    let actor = 'بدون_اکتور';
    const bracketMatch = cleanText.match(/^\[(?:speaker:)?([^\]]+)\]\s*(.+)$/i);
    const colonMatch = cleanText.match(/^([A-Za-z0-9_\u0600-\u06FF ]{2,24})[:：]\s*(.+)$/);
    if (bracketMatch) {
      actor = bracketMatch[1].trim();
      cleanText = bracketMatch[2].trim();
    } else if (colonMatch) {
      actor = colonMatch[1].trim();
      cleanText = colonMatch[2].trim();
    }

    const seq = dialogues.length + 1;
    const id = String(seq).padStart(6, '0');
    dialogues.push({
      id,
      index: seq,
      startMs,
      endMs: Math.max(endMs, startMs + 350),
      actor,
      dubberId: defaultDubberId,
      rawText,
      cleanText,
      emotionId: 'neutral',
      status: 'pending',
      outputFilename: buildDubOutputFilename(startMs, actor, id),
    });
  }

  dialogues.sort((a, b) => a.startMs - b.startMs);
  dialogues.forEach((d, idx) => {
    d.index = idx + 1;
    d.id = String(idx + 1).padStart(6, '0');
    d.outputFilename = buildDubOutputFilename(d.startMs, d.actor, d.id);
    if (idx > 0 && d.startMs < dialogues[idx - 1].endMs) {
      d.overlapWarning = true;
    }
  });

  const actors = Array.from(new Set(dialogues.map((d) => d.actor)));
  if (actors.includes('بدون_اکتور')) {
    warnings.push('در برخی ردیف‌های SRT/VTT نام اکتور مشخص نشده بود؛ می‌توانید در بخش انتساب تعیین کنید.');
  }

  return {
    format: isVtt ? 'VTT' : 'SRT',
    dialogues,
    actors,
    warnings,
  };
}

export function exportDialoguesToSRT(dialogues: DubDialogue[]): string {
  return dialogues
    .map(
      (d, idx) =>
        `${idx + 1}\n${formatMsToTimestamp(d.startMs, ',')} --> ${formatMsToTimestamp(
          d.endMs,
          ','
        )}\n${d.actor && d.actor !== 'بدون_اکتور' ? `${d.actor}: ` : ''}${d.cleanText}\n`
    )
    .join('\n');
}

export function exportDialoguesToVTT(dialogues: DubDialogue[]): string {
  const body = dialogues
    .map(
      (d) =>
        `${formatMsToTimestamp(d.startMs, '.')} --> ${formatMsToTimestamp(d.endMs, '.')}\n${
          d.cleanText
        }\n`
    )
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

export function exportDialoguesToASS(dialogues: DubDialogue[], title = 'Doble Studio'): string {
  const header = `[Script Info]
Title: ${title}
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Vazirmatn,54,&H00FFFFFF,&H000088EF,&H00121212,&H64000000,0,0,0,0,100,100,0,0,1,2,1,2,20,20,30,178

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const rows = dialogues
    .map(
      (d) =>
        `Dialogue: ${d.layer ?? 0},${formatMsToAssTime(d.startMs)},${formatMsToAssTime(
          d.endMs
        )},${d.style || 'Default'},${d.actor},0,0,0,${d.effect || ''},${d.cleanText}`
    )
    .join('\n');
  return header + rows + '\n';
}

export function exportDialoguesToCSV(dialogues: DubDialogue[]): string {
  const header = 'ID,Start,End,Actor,DubberID,Emotion,Status,Filename,Text';
  const rows = dialogues.map((d) =>
    [
      d.id,
      formatMsToTimestamp(d.startMs),
      formatMsToTimestamp(d.endMs),
      `"${d.actor.replace(/"/g, '""')}"`,
      d.dubberId,
      d.emotionId,
      d.status,
      `"${d.outputFilename}"`,
      `"${d.cleanText.replace(/"/g, '""')}"`,
    ].join(',')
  );
  return '\uFEFF' + [header, ...rows].join('\n');
}
