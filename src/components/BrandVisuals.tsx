import React from 'react';
import { BrandingConfig, ImageSlotConfig, VoiceActor } from '../types/studio';

function objectFitClass(fit: ImageSlotConfig['fit']): string {
  if (fit === 'contain') return 'object-contain';
  if (fit === 'fill') return 'object-fill';
  return 'object-cover';
}

export const StudioLogo: React.FC<{
  branding: BrandingConfig;
  slot: ImageSlotConfig;
  sizePx?: number;
}> = ({ branding, slot, sizePx = 42 }) => {
  if (!branding.showLogo) return null;

  if (branding.logoUrl) {
    return (
      <div
        className="shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[#172336]"
        style={{ width: sizePx, height: sizePx }}
      >
        <img
          src={branding.logoUrl}
          alt={branding.appName}
          referrerPolicy="no-referrer"
          className={`w-full h-full ${objectFitClass(slot.fit)}`}
          style={{
            objectPosition: `${slot.offsetX}% ${slot.offsetY}%`,
            transform: `scale(${slot.zoom})`,
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="shrink-0 overflow-hidden rounded-lg shadow-sm"
      style={{ width: sizePx, height: sizePx }}
      aria-label={branding.appName}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full">
        <defs>
          <linearGradient id="dobleLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={branding.primaryColor || '#0f766e'} />
            <stop offset="55%" stopColor={branding.accentColor || '#0d9488'} />
            <stop offset="100%" stopColor="#0e4a6b" />
          </linearGradient>
          <linearGradient id="dobleLogoGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" rx="22" fill="url(#dobleLogoGrad)" />
        <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.5" />
        <rect x="47" y="25" width="26" height="44" rx="13" fill="#ffffff" />
        <line x1="53" y1="38" x2="67" y2="38" stroke="#0f766e" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="53" y1="47" x2="67" y2="47" stroke="#0f766e" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="53" y1="56" x2="67" y2="56" stroke="#0f766e" strokeWidth="2.6" strokeLinecap="round" />
        <path
          d="M36 57c0 13.5 10.7 24 24 24s24-10.5 24-24"
          fill="none"
          stroke="url(#dobleLogoGold)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <line x1="60" y1="81" x2="60" y2="95" stroke="url(#dobleLogoGold)" strokeWidth="5" strokeLinecap="round" />
        <line x1="45" y1="95" x2="75" y2="95" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export const StudioBanner: React.FC<{
  branding: BrandingConfig;
  slot: ImageSlotConfig;
}> = ({ branding, slot }) => {
  if (!branding.showBanner) return null;

  const heightPx = Math.max(90, Math.min(220, slot.height || 156));

  if (branding.bannerUrl) {
    return (
      <div
        className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#2a3c56] bg-white dark:bg-[#172336] relative"
        style={{ height: heightPx }}
      >
        <img
          src={branding.bannerUrl}
          alt={`${branding.appName} - ${branding.slogan}`}
          referrerPolicy="no-referrer"
          className={`w-full h-full ${objectFitClass(slot.fit)}`}
          style={{
            objectPosition: `${slot.offsetX}% ${slot.offsetY}%`,
            transform: `scale(${slot.zoom})`,
          }}
        />
      </div>
    );
  }

  // Authentic Persian Watercolor Turquoise / Blue / Gold Studio Banner (Section 36)
  return (
    <div
      className="w-full overflow-hidden rounded-xl border border-teal-200/80 dark:border-[#2a3c56] relative select-none"
      style={{ height: heightPx }}
    >
      <svg
        viewBox="0 0 1600 180"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label={`${branding.appName} — ${branding.slogan}`}
      >
        <defs>
          <linearGradient id="wcSky" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e6f7f5" />
            <stop offset="28%" stopColor="#d2f1ef" />
            <stop offset="55%" stopColor="#eef6ff" />
            <stop offset="82%" stopColor="#fef6e4" />
            <stop offset="100%" stopColor="#e0f2fe" />
          </linearGradient>
          <radialGradient id="wcTurq" cx="30%" cy="40%" r="38%">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="wcGold" cx="78%" cy="35%" r="32%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="wcBlue" cx="55%" cy="75%" r="35%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="filmGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#0e4a6b" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id="iranFlagG" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.72" />
            <stop offset="33%" stopColor="#16a34a" stopOpacity="0.72" />
            <stop offset="34%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="66%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="67%" stopColor="#dc2626" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0.72" />
          </linearGradient>
        </defs>

        {/* Soft Persian Watercolor Canvas */}
        <rect width="1600" height="180" fill="url(#wcSky)" />
        <rect width="1600" height="180" fill="url(#wcTurq)" />
        <rect width="1600" height="180" fill="url(#wcGold)" />
        <rect width="1600" height="180" fill="url(#wcBlue)" />

        {/* Subtle flowing Iranian flag ribbon top-right */}
        <path
          d="M1260 0 Q1410 26 1600 8 L1600 44 Q1415 62 1245 30 Z"
          fill="url(#iranFlagG)"
          opacity="0.72"
        />

        {/* Iranian Architecture Silhouettes (Azadi Tower & Milad Tower right, Turquoise Dome left) */}
        <g opacity="0.28" fill="#0f766e">
          {/* Turquoise Dome & Minarets (Left-side heritage silhouette) */}
          <path d="M120 155 Q120 68 188 52 Q256 68 256 155 Z" fill="#0284c7" />
          <rect x="92" y="64" width="14" height="92" rx="4" fill="#0f766e" />
          <rect x="270" y="64" width="14" height="92" rx="4" fill="#0f766e" />
          <path d="M158 155 Q188 106 218 155 Z" fill="#f8fafc" />
        </g>

        {/* Azadi Tower & Milad Tower (Right side) */}
        <g opacity="0.30" fill="#0e4a6b">
          {/* Milad Tower */}
          <rect x="1310" y="42" width="10" height="114" rx="2" />
          <polygon points="1296,54 1334,54 1326,76 1304,76" fill="#0d9488" />
          <rect x="1313" y="16" width="4" height="28" />
          {/* Azadi Tower */}
          <path d="M1395 156 L1428 70 L1476 70 L1509 156 L1481 156 Q1452 106 1423 156 Z" fill="#0f766e" />
          <rect x="1420" y="56" width="64" height="14" rx="3" fill="#b45309" opacity="0.7" />
        </g>

        {/* Soundwave Ribbon across middle */}
        <g stroke="#0d9488" strokeOpacity="0.28" strokeWidth="3" strokeLinecap="round">
          {[320, 336, 352, 368, 384, 400, 416, 432, 448, 1130, 1146, 1162, 1178, 1194, 1210, 1226].map(
            (x, i) => {
              const h = 14 + ((i * 19) % 44);
              return <line key={x} x1={x} y1={90 - h / 2} x2={x} y2={90 + h / 2} />;
            }
          )}
        </g>

        {/* Studio Microphone & Headphones & Clapperboard Illustration (Left-Center) */}
        <g transform="translate(360, 26)">
          {/* Studio Mic */}
          <rect x="52" y="12" width="38" height="68" rx="19" fill="#0f172a" stroke="#d97706" strokeWidth="3" />
          <line x1="60" y1="30" x2="82" y2="30" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="60" y1="42" x2="82" y2="42" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="60" y1="54" x2="82" y2="54" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M36 58 C36 82 50 96 71 96 C92 96 106 82 106 58" fill="none" stroke="#b45309" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="71" y1="96" x2="71" y2="118" stroke="#b45309" strokeWidth="4.5" />
          <line x1="48" y1="118" x2="94" y2="118" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
          {/* Headphones */}
          <path d="M126 98 C126 52 192 52 192 98" fill="none" stroke="#0e4a6b" strokeWidth="6" strokeLinecap="round" />
          <rect x="118" y="88" width="16" height="34" rx="8" fill="#0f766e" />
          <rect x="184" y="88" width="16" height="34" rx="8" fill="#0f766e" />
          {/* Clapperboard */}
          <g transform="translate(-52, 62) rotate(-8)">
            <rect x="0" y="12" width="66" height="46" rx="4" fill="#1e293b" />
            <rect x="0" y="0" width="66" height="14" rx="2" fill="#0f766e" />
            <path d="M10 0 L18 14 M26 0 L34 14 M42 0 L50 14 M58 0 L64 14" stroke="#f8fafc" strokeWidth="4" />
          </g>
        </g>

        {/* Bottom Cinematic Filmstrip */}
        <rect x="0" y="156" width="1600" height="24" fill="url(#filmGrad)" />
        {Array.from({ length: 44 }).map((_, idx) => (
          <rect
            key={idx}
            x={10 + idx * 36}
            y="162"
            width="18"
            height="12"
            rx="2"
            fill="#ffffff"
            opacity="0.32"
          />
        ))}
      </svg>

      {/* Crisp Persian Typography Center Overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
        <div className="flex items-center gap-3">
          <h1
            className="text-3xl md:text-4xl font-extrabold tracking-tight"
            style={{ color: branding.primaryColor || '#0f766e' }}
          >
            {branding.appName}
          </h1>
          <span className="h-6 w-[2px] bg-amber-500/70" aria-hidden="true" />
          <span className="text-lg md:text-2xl font-bold text-slate-800">
            {branding.slogan}
          </span>
        </div>
        <p className="mt-1 text-xs md:text-sm font-medium text-slate-700 ltr-box">
          {branding.subtitle}
        </p>
      </div>
    </div>
  );
};

export const ActorPortrait: React.FC<{
  actor: VoiceActor;
  slot: ImageSlotConfig;
  className?: string;
}> = ({ actor, slot, className = '' }) => {
  const width = Math.max(40, Math.min(220, slot.width));
  const height = Math.max(40, Math.min(220, slot.height));

  if (actor.avatarUrl) {
    return (
      <div
        className={`shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-[#2a3c56] bg-slate-100 dark:bg-[#223249] ${className}`}
        style={{ width, height }}
      >
        <img
          src={actor.avatarUrl}
          alt={actor.name}
          referrerPolicy="no-referrer"
          className={`w-full h-full ${objectFitClass(slot.fit)}`}
          style={{
            objectPosition: `${slot.offsetX}% ${slot.offsetY}%`,
            transform: `scale(${slot.zoom})`,
          }}
        />
      </div>
    );
  }

  const initials = actor.name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join(' ');

  return (
    <div
      className={`shrink-0 overflow-hidden rounded-xl border border-slate-200/80 dark:border-[#2a3c56] flex items-center justify-center relative select-none ${className}`}
      style={{
        width,
        height,
        background: `linear-gradient(135deg, ${actor.avatarColor || '#0f766e'}, #0e4a6b)`,
      }}
      aria-label={actor.name}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full opacity-20 absolute inset-0">
        <circle cx="50" cy="36" r="18" fill="#ffffff" />
        <path d="M18 92 C18 68 82 68 82 92" fill="#ffffff" />
      </svg>
      <span className="relative text-white font-bold text-lg md:text-xl tracking-wide">
        {initials}
      </span>
    </div>
  );
};
