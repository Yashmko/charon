/* Approved editorial illustration geometry from Charon_Studio.txt; only data semantics are adapted. */
import type { ReactNode } from 'react';
import type { Policy } from '../core/report';

/** Decorative glyph selection only; the producer's classification string is shown verbatim. */
function visualCategory(classification: string): string {
  if (classification === 'API1') return 'BOLA';
  if (classification === 'API3') return 'BOPLA';
  if (classification === 'API5') return 'BFLA';
  if (classification === 'INTERNAL-MISSING-AUTHORIZATION') return 'Internal Authz';
  return classification;
}
const SEVERITY_CODES: Record<string, string> = { critical: 'CRIT', high: 'HIGH', medium: 'MED', low: 'LOW', info: 'INFO' };
interface GlyphProps {
  variant?: 'cover' | 'finding' | 'report'; classification?: string; severity?: string;
  spine?: string; metricValue?: number | null; sevBreakdown?: Record<string, number> | null; mini?: boolean;
}
interface PlateProps extends GlyphProps {
  size?: 'cover' | 'hero' | 'inspector' | 'card' | 'compact'; labelTop?: string;
  title?: string; sublabel?: string; isSample?: boolean; className?: string;
}

function getPlateSpineColor(variant: string, severity: string, metricValue: number | null | undefined, isSample: boolean) {
  if (variant === 'cover') return '#e05632';
  if (variant === 'report') {
    if (metricValue === 0) return '#2f6d3b';
    return isSample ? '#b8761a' : '#e05632';
  }
  switch (severity) {
    case 'critical': return '#c63125';
    case 'high': return '#d95d28';
    case 'medium': return '#b88820';
    case 'low': return '#2c6c9c';
    default: return '#6b6960';
  }
}


export function CharonMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="24" height="24" fill="#e05632" />
      <path d="M19 8H8V20H19" stroke="#faf9f4" strokeWidth="2.5" strokeLinecap="square" />
      <circle cx="17.5" cy="14" r="2.6" fill="#1a1a18" />
    </svg>
  );
}

export function SpecStamp({ children, size = 'md', tone }: { children: ReactNode; size?: 'sm' | 'md'; tone?: string }) {
  const cls = size === 'sm' ? 'px-2 py-0.5 text-xs font-medium' : 'px-3 py-1 text-sm font-medium';
  return (
    <span
      className={`ch-spec-box inline-flex items-center whitespace-nowrap ${cls}`}
      style={tone ? { borderColor: tone, color: tone } : undefined}
    >
      {children}
    </span>
  );
}

/* Bespoke geometric technical diagram rendered inside archival plates */
export function AuthzGeometricGlyph({
  variant = 'finding',
  classification = 'BOLA',
  severity = 'info',
  spine = '#d9532f',
  metricValue = null,
  sevBreakdown = null,
  mini = false,
}: GlyphProps) {
  classification = visualCategory(classification);
  const ink = '#171715';
  const paper = '#f5f2e8';

  if (variant === 'cover') {
    return (
      <svg viewBox="0 0 220 190" preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <line x1="12" y1="100" x2="208" y2="100" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.28" />
        <line x1="118" y1="14" x2="118" y2="176" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.28" />
        <path d="M12 22 L12 12 L22 12" fill="none" stroke={ink} strokeWidth="1.2" opacity="0.55" />
        <path d="M198 12 L208 12 L208 22" fill="none" stroke={ink} strokeWidth="1.2" opacity="0.55" />
        <path d="M12 168 L12 178 L22 178" fill="none" stroke={ink} strokeWidth="1.2" opacity="0.55" />
        <circle cx="118" cy="100" r="68" fill="none" stroke={spine} strokeWidth="1.8" strokeDasharray="7 5" />
        <circle cx="118" cy="100" r="56" fill={ink} />
        <circle cx="118" cy="100" r="44" fill="none" stroke="#363631" strokeWidth="1" />
        <circle cx="118" cy="100" r="32" fill="none" stroke="#45453f" strokeWidth="1" strokeDasharray="3 3" />
        <circle cx="118" cy="100" r="19" fill={paper} />
        <circle cx="118" cy="100" r="5" fill={ink} />
        <path d="M 65 117 A 56 56 0 0 1 118 44" fill="none" stroke="#78b57c" strokeWidth="4" />
        <line x1="118" y1="100" x2="180" y2="44" stroke={spine} strokeWidth="4" strokeLinecap="square" />
        <circle cx="180" cy="44" r="7" fill={spine} />
        <circle cx="180" cy="44" r="2.5" fill="#faf9f4" />
        <circle cx="62" cy="142" r="5.5" fill="#faf9f4" stroke={ink} strokeWidth="2" />
        <line x1="66" y1="138" x2="104" y2="109" stroke="#faf9f4" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.65" />
        <line x1="20" y1="172" x2="96" y2="172" stroke={ink} strokeWidth="1" opacity="0.6" />
        <line x1="20" y1="168" x2="20" y2="176" stroke={ink} strokeWidth="1" opacity="0.6" />
        <line x1="58" y1="170" x2="58" y2="174" stroke={ink} strokeWidth="1" opacity="0.6" />
        <line x1="96" y1="168" x2="96" y2="176" stroke={ink} strokeWidth="1" opacity="0.6" />
        <circle cx="200" cy="172" r="2.5" fill={ink} opacity="0.55" />
      </svg>
    );
  }

  if (variant === 'report') {
    const isZero = metricValue === 0;
    const total = sevBreakdown
      ? Object.values(sevBreakdown).reduce((a, b) => a + b, 0)
      : (metricValue == null ? 0 : metricValue);
    const segColors: Record<string, string> = {
      critical: '#c63125',
      high: '#d95d28',
      medium: '#b88820',
      low: '#2c6c9c',
      info: '#6b6960',
      other: '#928f85',
    };

    if (mini) {
      const miniR = 20;
      const miniCirc = 2 * Math.PI * miniR;
      let miniOff = 0;
      const miniSegs = sevBreakdown && total > 0
        ? ['critical', 'high', 'medium', 'low', 'info', 'other']
            .filter((k) => (sevBreakdown[k] ?? 0) > 0)
            .map((k) => {
              const len = ((sevBreakdown[k] ?? 0) / total) * miniCirc;
              const seg = {
                key: k,
                color: segColors[k],
                dasharray: `${Math.max(len - 2, 1.5)} ${miniCirc}`,
                dashoffset: -miniOff,
              };
              miniOff += len;
              return seg;
            })
        : [];
      return (
        <svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <circle cx="32" cy="32" r={miniR} fill="none" stroke="#d5d1c3" strokeWidth="6" />
          {isZero ? (
            <circle cx="32" cy="32" r={miniR} fill="none" stroke="#2f6d3b" strokeWidth="6" />
          ) : miniSegs.length > 0 ? (
            <g transform="rotate(-90 32 32)">
              {miniSegs.map((seg) => (
                <circle
                  key={seg.key}
                  cx="32"
                  cy="32"
                  r={miniR}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="6"
                  strokeDasharray={seg.dasharray}
                  strokeDashoffset={seg.dashoffset}
                />
              ))}
            </g>
          ) : (
            <circle cx="32" cy="32" r={miniR} fill="none" stroke={spine} strokeWidth="6" strokeDasharray="16 8" />
          )}
          <circle cx="32" cy="32" r="10.5" fill={ink} />
          <circle cx="32" cy="32" r="3" fill={paper} />
        </svg>
      );
    }

    const r = 50;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const segments = sevBreakdown && total > 0
      ? ['critical', 'high', 'medium', 'low', 'info', 'other']
          .filter((k) => (sevBreakdown[k] ?? 0) > 0)
          .map((k) => {
            const len = ((sevBreakdown[k] ?? 0) / total) * circ;
            const seg = {
              key: k,
              color: segColors[k],
              dasharray: `${Math.max(len - 3, 2)} ${circ}`,
              dashoffset: -offset,
            };
            offset += len;
            return seg;
          })
      : [];

    return (
      <svg viewBox="0 0 180 156" preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <line x1="16" y1="80" x2="164" y2="80" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.25" />
        <line x1="90" y1="14" x2="90" y2="146" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.25" />
        <circle cx="90" cy="80" r="61" fill="none" stroke={ink} strokeWidth="0.9" opacity="0.3" strokeDasharray={isZero ? undefined : '4 4'} />
        <circle cx="90" cy="80" r="50" fill="none" stroke="#d5d1c3" strokeWidth="9" />
        {isZero ? (
          <circle cx="90" cy="80" r="50" fill="none" stroke="#2f6d3b" strokeWidth="9" />
        ) : segments.length > 0 ? (
          <g transform="rotate(-90 90 80)">
            {segments.map((seg) => (
              <circle
                key={seg.key}
                cx="90"
                cy="80"
                r="50"
                fill="none"
                stroke={seg.color}
                strokeWidth="9"
                strokeDasharray={seg.dasharray}
                strokeDashoffset={seg.dashoffset}
              />
            ))}
          </g>
        ) : (
          <circle cx="90" cy="80" r="50" fill="none" stroke={spine} strokeWidth="9" strokeDasharray="24 12" />
        )}
        <circle cx="90" cy="80" r="35" fill={ink} />
        <text x="90" y="87" textAnchor="middle" fontSize="22" fontWeight="600" fill={paper} fontFamily="ui-monospace, monospace">
          {metricValue !== null ? String(metricValue).padStart(2, '0') : 'V2'}
        </text>
        <text x="90" y="102" textAnchor="middle" fontSize="6.5" fontWeight="600" letterSpacing="1.4" fill="#c6c3b7" fontFamily="ui-monospace, monospace">
          {isZero ? 'EMPTY' : 'FINDINGS'}
        </text>
        <line x1="12" y1="142" x2="26" y2="142" stroke={ink} strokeWidth="1.2" opacity="0.65" />
        <line x1="19" y1="135" x2="19" y2="149" stroke={ink} strokeWidth="1.2" opacity="0.65" />
      </svg>
    );
  }

  const box = mini ? '0 0 64 64' : '0 0 156 118';

  if (classification === 'BOLA') {
    if (mini) {
      return (
        <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <circle cx="19" cy="34" r="11" fill="none" stroke={ink} strokeWidth="2.5" />
          <circle cx="19" cy="34" r="4" fill={spine} />
          <circle cx="46" cy="34" r="12" fill={ink} />
          <circle cx="46" cy="34" r="4.5" fill={paper} />
          <line x1="22" y1="34" x2="43" y2="34" stroke={spine} strokeWidth="3.2" />
        </svg>
      );
    }
    return (
      <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <line x1="10" y1="59" x2="146" y2="59" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.28" />
        <circle cx="38" cy="59" r="24" fill="none" stroke={ink} strokeWidth="2.2" strokeDasharray="5 3" />
        <circle cx="38" cy="59" r="8" fill={spine} />
        <circle cx="114" cy="59" r="30" fill={ink} />
        <circle cx="114" cy="59" r="18" fill="none" stroke="#3d3d37" strokeWidth="1" />
        <circle cx="114" cy="59" r="9" fill={paper} />
        <line x1="74" y1="18" x2="74" y2="48" stroke={ink} strokeWidth="2" />
        <line x1="74" y1="70" x2="74" y2="100" stroke={ink} strokeWidth="2" />
        <line x1="46" y1="59" x2="105" y2="59" stroke={spine} strokeWidth="4.2" strokeLinecap="square" />
        <circle cx="105" cy="59" r="4" fill={spine} />
        <line x1="10" y1="106" x2="24" y2="106" stroke={ink} strokeWidth="1" opacity="0.5" />
        <line x1="17" y1="99" x2="17" y2="113" stroke={ink} strokeWidth="1" opacity="0.5" />
      </svg>
    );
  }

  if (classification === 'BOPLA') {
    if (mini) {
      return (
        <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <rect x="10" y="12" width="19" height="17" fill={ink} />
          <rect x="33" y="12" width="19" height="17" fill="none" stroke={ink} strokeWidth="2.2" />
          <rect x="10" y="33" width="19" height="17" fill="none" stroke={ink} strokeWidth="2.2" />
          <rect x="33" y="33" width="19" height="17" fill={spine} />
        </svg>
      );
    }
    return (
      <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <rect x="24" y="16" width="108" height="86" fill="none" stroke={ink} strokeWidth="1.8" />
        <line x1="24" y1="42" x2="132" y2="42" stroke={ink} strokeWidth="1" opacity="0.35" />
        <rect x="34" y="24" width="38" height="12" fill={ink} />
        <rect x="78" y="24" width="44" height="12" fill="#d6d2c4" />
        <rect x="34" y="50" width="26" height="42" fill={ink} opacity="0.88" />
        <rect x="66" y="50" width="26" height="18" fill="none" stroke={ink} strokeWidth="1.4" />
        <rect x="66" y="74" width="26" height="18" fill="#d6d2c4" />
        <rect x="98" y="48" width="42" height="44" fill={spine} />
        <rect x="106" y="56" width="26" height="28" fill="none" stroke="#faf9f4" strokeWidth="1.8" strokeDasharray="3 2" />
        <circle cx="119" cy="70" r="4.5" fill="#faf9f4" />
        <path d="M12 20 L8 20 L8 98 L12 98" fill="none" stroke={ink} strokeWidth="1" opacity="0.5" />
      </svg>
    );
  }

  if (classification === 'BFLA') {
    if (mini) {
      return (
        <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <rect x="10" y="38" width="44" height="14" fill={ink} />
          <line x1="8" y1="29" x2="56" y2="29" stroke={ink} strokeWidth="2" strokeDasharray="4 3" />
          <rect x="20" y="10" width="24" height="13" fill={spine} />
          <line x1="32" y1="38" x2="32" y2="18" stroke={spine} strokeWidth="3.2" />
        </svg>
      );
    }
    return (
      <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <rect x="22" y="74" width="112" height="26" fill={ink} />
        <circle cx="48" cy="87" r="5" fill={paper} />
        <line x1="16" y1="58" x2="68" y2="58" stroke={ink} strokeWidth="2.4" />
        <line x1="94" y1="58" x2="140" y2="58" stroke={ink} strokeWidth="2.4" />
        <line x1="68" y1="58" x2="94" y2="58" stroke={spine} strokeWidth="1.5" strokeDasharray="3 3" />
        <rect x="38" y="16" width="80" height="28" fill="none" stroke={ink} strokeWidth="2" />
        <rect x="86" y="22" width="26" height="16" fill={spine} />
        <line x1="81" y1="86" x2="81" y2="29" stroke={spine} strokeWidth="4.2" strokeLinecap="square" />
        <polygon points="73,34 81,20 89,34" fill={spine} />
        <line x1="12" y1="108" x2="32" y2="108" stroke={ink} strokeWidth="1" opacity="0.5" />
      </svg>
    );
  }

  if (classification === 'Internal Authz') {
    if (mini) {
      return (
        <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <rect x="9" y="14" width="18" height="36" fill="none" stroke={ink} strokeWidth="2.2" />
          <line x1="32" y1="8" x2="32" y2="56" stroke={ink} strokeWidth="2.5" strokeDasharray="5 3" />
          <rect x="37" y="14" width="18" height="36" fill={ink} />
          <line x1="18" y1="32" x2="46" y2="32" stroke={spine} strokeWidth="3.5" />
        </svg>
      );
    }
    return (
      <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
        <rect x="18" y="20" width="46" height="78" fill="none" stroke={ink} strokeWidth="1.6" />
        <circle cx="41" cy="59" r="9" fill={spine} />
        <line x1="78" y1="10" x2="78" y2="108" stroke={ink} strokeWidth="2.2" strokeDasharray="6 4" />
        <rect x="92" y="20" width="46" height="78" fill={ink} />
        <line x1="102" y1="42" x2="128" y2="42" stroke={paper} strokeWidth="2" opacity="0.7" />
        <line x1="102" y1="54" x2="122" y2="54" stroke={paper} strokeWidth="2" opacity="0.7" />
        <line x1="102" y1="66" x2="128" y2="66" stroke={paper} strokeWidth="2" opacity="0.7" />
        <line x1="48" y1="59" x2="100" y2="59" stroke={spine} strokeWidth="4" strokeDasharray={severity === 'info' ? '4 3' : undefined} />
        <circle cx="100" cy="59" r="4" fill={paper} />
      </svg>
    );
  }

  if (mini) {
    return (
      <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
        <circle cx="32" cy="32" r="20" fill={ink} />
        <circle cx="32" cy="32" r="10" fill="none" stroke={spine} strokeWidth="3" strokeDasharray="4 3" />
        <circle cx="32" cy="32" r="4" fill={paper} />
      </svg>
    );
  }
  return (
    <svg viewBox={box} preserveAspectRatio="xMidYMid meet" className="w-full h-auto max-h-full block">
      <circle cx="78" cy="59" r="40" fill={ink} />
      <circle cx="78" cy="59" r="27" fill="none" stroke={spine} strokeWidth="3" strokeDasharray="6 4" />
      <circle cx="78" cy="59" r="10" fill={paper} />
      <line x1="16" y1="59" x2="140" y2="59" stroke={ink} strokeWidth="0.6" strokeDasharray="2 4" opacity="0.28" />
    </svg>
  );
}

export function SeverityPips({ severity = 'info', spine = '#68675f' }: { severity?: string; spine?: string }) {
  const filled = severity === 'critical' ? 5
    : severity === 'high' ? 4
    : severity === 'medium' ? 3
    : severity === 'low' ? 2
    : severity === 'info' ? 1 : 0;
  return (
    <span className="inline-flex items-center gap-[2px] shrink-0" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className="w-[5px] h-[5px]"
          style={idx < filled
            ? { backgroundColor: spine }
            : { backgroundColor: 'transparent', border: '1px solid rgba(23,23,21,0.28)' }}
        />
      ))}
    </span>
  );
}

export function EditorialPlate({
  variant = 'finding',
  size = 'cover',
  labelTop = 'CHARON',
  title = '',
  sublabel = '',
  severity = 'info',
  classification = 'BOLA',
  metricValue = null,
  sevBreakdown = null,
  isSample = false,
  className = '',
}: PlateProps) {
  const spine = getPlateSpineColor(variant, severity, metricValue, isSample);
  const spineInk = ['#e05632', '#b8761a', '#d95d28', '#b88820'].includes(spine)
    ? '#171715' : '#faf9f4';
  const spineWord = variant === 'cover'
    ? 'CHARON · V2'
    : variant === 'report'
      ? (isSample ? 'SAMPLE' : 'REPORT')
      : classification;

  if (size === 'compact') {
    return (
      <div
        className={`w-[50px] h-[62px] shrink-0 flex border overflow-hidden select-none ch-plate-frame-sm ${className}`}
        style={{ borderColor: 'var(--ch-plate-border)', backgroundColor: 'var(--ch-plate-paper)' }}
        aria-hidden="true"
      >
        <div className="w-[10px] h-full shrink-0 flex flex-col justify-between items-center py-1.5" style={{ backgroundColor: spine }}>
          <span className="w-1.5 h-1.5 bg-[#faf9f4]" />
          <span className="w-[1.5px] h-3 bg-[#faf9f4] opacity-70" />
        </div>
        <div className="flex-1 flex flex-col justify-between p-1.5 min-w-0">
          <div className="text-[8px] charon-mono font-bold uppercase tracking-wider truncate text-center" style={{ color: 'var(--ch-plate-ink)' }}>
            {variant === 'report' ? (metricValue !== null ? String(metricValue).padStart(2, '0') : 'V2') : (SEVERITY_CODES[severity] ?? 'OTHER')}
          </div>
          <div className="w-full h-7">
            <AuthzGeometricGlyph
              variant={variant}
              classification={classification}
              severity={severity}
              spine={spine}
              metricValue={metricValue}
              sevBreakdown={sevBreakdown}
              mini
            />
          </div>
        </div>
      </div>
    );
  }

  const isHero = size === 'hero';
  const isInspector = size === 'inspector';
  const isCard = size === 'card';

  const spineWidth = isHero
    ? 'w-[30px] sm:w-[40px] lg:w-[46px]'
    : isInspector
      ? 'w-[28px]'
      : isCard
        ? 'w-[22px]'
        : 'w-[30px] sm:w-[34px]';
  const aspectCls = isHero
    ? 'aspect-[4/4.7]'
    : isInspector
      ? 'aspect-[4/4.6]'
      : isCard
        ? 'aspect-[4/3.15]'
        : 'aspect-[4/4.7]';

  return (
    <div
      className={`w-full ${aspectCls} flex border overflow-hidden select-none ch-plate-frame ${className}`}
      style={{ borderColor: 'var(--ch-plate-border)', backgroundColor: 'var(--ch-plate-paper)' }}
      aria-hidden="true"
    >
      <div
        className={`${spineWidth} h-full shrink-0 flex flex-col justify-between items-center ${isHero ? 'py-3.5 sm:py-5' : 'py-3'}`}
        style={{ backgroundColor: spine, borderRight: '1px solid rgba(23,23,21,0.18)' }}
      >
        <span className={`${isHero ? 'w-2 h-2 sm:w-3 sm:h-3' : 'w-2 h-2'} bg-[#faf9f4]`} />
        <span
          className={`${isHero ? 'text-[8px] sm:text-[10px]' : 'text-[8px]'} charon-mono font-bold uppercase tracking-[0.22em] text-[#faf9f4] whitespace-nowrap`}
          style={{ color: spineInk, writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          {spineWord}
        </span>
        <span className={`${isHero ? 'w-2 sm:w-3' : 'w-2'} h-[1.5px] bg-[#faf9f4] opacity-75`} />
      </div>

      <div className={`flex-1 flex flex-col justify-between min-w-0 min-h-0 ${isHero ? 'p-3.5 sm:p-5 lg:p-6' : isInspector ? 'p-3.5' : isCard ? 'p-2.5' : 'p-3.5 sm:p-4'}`}>
        <div className="space-y-1 min-w-0">
          <div
            className={`flex items-center justify-between gap-2 charon-mono uppercase tracking-[0.12em] ${isHero ? 'text-[8.5px] sm:text-[10px] pb-1.5 sm:pb-2 border-b' : 'text-[8.5px]'}`}
            style={{ color: 'var(--ch-plate-muted)', borderColor: 'rgba(23,23,21,0.18)' }}
          >
            <span className="truncate">{labelTop}</span>
            <span className="shrink-0 font-bold" style={{ color: 'var(--ch-plate-ink)' }}>
              {variant === 'cover' ? 'V2' : variant === 'report' ? (isSample ? 'SMP' : 'RPT') : (SEVERITY_CODES[severity] ?? 'OTHER')}
            </span>
          </div>

          {title && !isCard && (
            <div
              className={`font-medium tracking-[-0.025em] leading-[1.12] ch-wrap-anywhere ${
                isHero ? 'text-[17px] sm:text-[22px] lg:text-[25px] pt-1.5 sm:pt-2' : isInspector ? 'text-[13px] ch-clamp-2' : 'text-[15px] sm:text-[17px] ch-clamp-2 pt-0.5'
              }`}
              style={{ color: 'var(--ch-plate-ink)' }}
            >
              {title}
            </div>
          )}

          {sublabel && !isCard && (
            <div className={`charon-mono truncate ${isHero ? 'text-[9.5px] sm:text-[11px] pt-0.5 sm:pt-1' : 'text-[9px] pt-0.5'}`} style={{ color: 'var(--ch-plate-muted)' }}>
              {sublabel}
            </div>
          )}
        </div>

        <div className={`flex-1 min-h-0 flex items-center justify-center overflow-hidden ${isHero ? 'py-2 sm:py-3' : isCard ? 'py-1' : 'py-2'}`}>
          <AuthzGeometricGlyph
            variant={variant}
            classification={classification}
            severity={severity}
            spine={spine}
            metricValue={metricValue}
            sevBreakdown={sevBreakdown}
          />
        </div>

        {isHero && (
          <div className="pt-2 border-t flex items-center justify-between text-[8px] sm:text-[9px] charon-mono uppercase tracking-[0.1em]" style={{ borderColor: 'rgba(23,23,21,0.18)', color: 'var(--ch-plate-muted)' }}>
            <span>Local viewer</span>
            <span>Format v2 · JSON</span>
          </div>
        )}

        {variant === 'finding' && (isInspector || isCard) && (
          <div className="pt-1.5 border-t flex items-center justify-between gap-2 text-[8px] charon-mono uppercase tracking-[0.08em]" style={{ borderColor: 'rgba(23,23,21,0.16)', color: 'var(--ch-plate-muted)' }}>
            <span className="truncate">{classification}</span>
            <SeverityPips severity={severity} spine={spine} />
          </div>
        )}
      </div>
    </div>
  );
}

export function CategoryGlyph({ classification, size = 34 }: { classification: string; size?: number }) {
  const displayCategory = visualCategory(classification);
  const spine = displayCategory === 'BOLA' ? '#c63125'
    : displayCategory === 'BOPLA' ? '#d95d28'
    : displayCategory === 'BFLA' ? '#b88820'
    : '#2c6c9c';
  return (
    <div
      style={{ width: size, height: size, borderColor: 'var(--ch-plate-border)', backgroundColor: 'var(--ch-plate-paper)' }}
      className="shrink-0 border p-1 flex items-center justify-center"
      aria-hidden="true"
    >
      <AuthzGeometricGlyph variant="finding" classification={classification} spine={spine} mini />
    </div>
  );
}

/** Decorative schematic based only on the declared policy, not inferred ownership or enforcement. */
export function PolicyBoundaryGlyph({ policy, hasSharedExchange }: { policy: Policy; hasSharedExchange: boolean }) {
  const roleRestricted = policy.access === 'role-restricted';
  const accent = hasSharedExchange ? '#b88820' : '#275931';
  return (
    <div className="w-12 h-12 shrink-0 border flex flex-col items-center justify-center gap-0.5 select-none"
      style={{ backgroundColor: 'var(--ch-plate-paper)', borderColor: 'var(--ch-plate-border)', borderLeft: `3px solid ${accent}`, borderRadius: 'var(--ch-radius-tight)' }} aria-hidden="true">
      <svg viewBox="0 0 40 26" className="w-8 h-5">
        <line x1="4" y1="14" x2="36" y2="14" stroke="#171715" strokeWidth="1.6" strokeDasharray={roleRestricted ? '3 3' : undefined} />
        <rect x="13" y="4" width="14" height="7" fill={accent} />
        <circle cx="20" cy="20" r="3.5" fill="#171715" />
      </svg>
      <span className="text-[7px] charon-mono font-bold uppercase tracking-wider" style={{ color: 'var(--ch-plate-ink)' }}>
        {roleRestricted ? 'ROLE' : policy.access === 'public' ? 'OPEN' : 'DECL'}
      </span>
    </div>
  );
}

export function CompareFlowDiagram({ baselineCount, currentCount, newCount, changedCount, notObservedCount, unchangedCount }: {
  baselineCount: number; currentCount: number; newCount: number; changedCount: number;
  notObservedCount: number; unchangedCount: number;
}) {
  const retained = unchangedCount + changedCount;
  const totalSlots = Math.max(notObservedCount + retained + newCount, 1);
  const delta = currentCount - baselineCount;
  const deltaLabel = delta > 0 ? `+${delta} net` : delta < 0 ? `${delta} net` : '±0 net';
  const deltaColor = delta > 0 ? 'var(--ch-sev-critical)' : delta < 0 ? 'var(--ch-obs-fg)' : 'var(--ch-text-secondary)';

  return (
    <div className="ch-sheet ch-plate-frame-sm p-4 sm:p-5">
      <div className="grid grid-cols-1 md:grid-cols-[150px_1fr_150px] items-center gap-4">
        <div className="flex items-center md:flex-col md:items-start justify-between gap-1">
          <span className="text-[11px] charon-mono font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--ch-text-muted)' }}>01 · Baseline</span>
          <span className="text-[22px] font-medium charon-num" style={{ color: 'var(--ch-text-primary)' }}>
            {baselineCount} <span className="text-[12px] font-normal" style={{ color: 'var(--ch-text-muted)' }}>findings</span>
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="h-[1px] flex-1" style={{ backgroundColor: 'var(--ch-rule-default)' }} aria-hidden="true" />
            <SpecStamp size="sm" tone={deltaColor}>{deltaLabel}</SpecStamp>
            <div className="h-[1px] flex-1" style={{ backgroundColor: 'var(--ch-rule-default)' }} aria-hidden="true" />
          </div>
          <div className="flex items-center gap-1 h-4 w-full border p-0.5" style={{ borderColor: 'var(--ch-plate-border)', backgroundColor: 'var(--ch-plate-paper)' }}>
            {notObservedCount > 0 && (
              <div style={{ width: `${(notObservedCount / totalSlots) * 100}%`, backgroundColor: '#b88820' }} title={`Not seen in current: ${notObservedCount}`} className="h-full" />
            )}
            {unchangedCount > 0 && (
              <div style={{ width: `${(unchangedCount / totalSlots) * 100}%`, backgroundColor: '#4e8f52' }} title={`Unchanged: ${unchangedCount}`} className="h-full" />
            )}
            {changedCount > 0 && (
              <div style={{ width: `${(changedCount / totalSlots) * 100}%`, backgroundColor: '#d95d28' }} title={`Changed: ${changedCount}`} className="h-full" />
            )}
            {newCount > 0 && (
              <div style={{ width: `${(newCount / totalSlots) * 100}%`, backgroundColor: '#c63125' }} title={`New in current: ${newCount}`} className="h-full" />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] charon-mono" style={{ color: 'var(--ch-text-secondary)' }}>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 inline-block" style={{ backgroundColor: '#b88820' }} />{notObservedCount} absent</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 inline-block" style={{ backgroundColor: '#4e8f52' }} />{unchangedCount} same</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 inline-block" style={{ backgroundColor: '#d95d28' }} />{changedCount} changed</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 inline-block" style={{ backgroundColor: '#c63125' }} />{newCount} new</span>
          </div>
        </div>

        <div className="flex items-center md:flex-col md:items-end justify-between gap-1">
          <span className="text-[11px] charon-mono font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--ch-text-muted)' }}>02 · Current</span>
          <span className="text-[22px] font-medium charon-num" style={{ color: 'var(--ch-text-primary)' }}>
            {currentCount} <span className="text-[12px] font-normal" style={{ color: 'var(--ch-text-muted)' }}>findings</span>
          </span>
        </div>
      </div>
    </div>
  );
}
