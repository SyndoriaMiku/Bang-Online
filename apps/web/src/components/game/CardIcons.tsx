import type { ReactNode } from 'react';
import type { CardFaceIcon } from './cardFaceLayout';

const INK = 'currentColor';
const PAPER = '#f8f1de';
const RED = '#dc4a1c';
const GREEN = '#2f9a49';

const RANGE_LABELS: Partial<Record<CardFaceIcon, string>> = {
  range1: '1', range2: '2', range3: '3', range4: '4', range5: '5', rangePlus1: '+1', rangeMinus1: '-1',
};

function Frame({ children, size }: { children: ReactNode; size?: 'single' }) {
  return <svg className={`card-formula-svg ${size === 'single' ? 'is-single' : ''}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">{children}</svg>;
}

function Hat({ transform = 'rotate(-7 32 34)' }: { transform?: string }) {
  return <g transform={transform}>
    <path d="M20 42 C21 36 24 29 28 25 C30 23 34 22 38 23 C42 24 44 28 44 33 L44 39 C50 38 56 40 58 44 C60 48 54 51 45 52 C34 53 22 52 14 49 C10 47 11 44 14 43 C16 42 18 42 20 42 Z" fill={INK} />
    <path d="M29 27 C32 25 36 25 39 27 C41 29 42 32 42 35 C38 33 34 33 30 34 C29 32 29 29 29 27 Z" fill={PAPER} />
  </g>;
}

function BlankCard({ x = 20, y = 8, w = 24, h = 48, rotate = 0 }: { x?: number; y?: number; w?: number; h?: number; rotate?: number }) {
  return <g transform={rotate ? `rotate(${rotate} 32 32)` : undefined}>
    <rect x={x} y={y} width={w} height={h} rx="4" fill={PAPER} stroke={INK} strokeWidth="2.6" />
    <rect x={x + 2.8} y={y + 2.8} width={w - 5.6} height={h - 5.6} rx="2.4" fill="none" stroke={INK} strokeWidth="1" opacity=".5" />
  </g>;
}

function Bullet() {
  return <g transform="rotate(-16 32 32)">
    <path d="M37 23 H16 C13.8 23 12 24.8 12 27 V37 C12 39.2 13.8 41 16 41 H37 Z" fill={PAPER} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M37 23 C46 23 54 27 54 32 C54 37 46 41 37 41 Z" fill={PAPER} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
    <path d="M37 21 V43" stroke={INK} strokeWidth="2.2" />
    <path d="M20 24 V40" stroke={INK} strokeWidth="1.4" opacity=".65" />
  </g>;
}

function Cross({ color = RED }: { color?: string }) {
  return <>
    <path d="M13 13 L51 51" stroke={color} strokeWidth="5.5" strokeLinecap="round" />
    <path d="M51 13 L13 51" stroke={color} strokeWidth="5.5" strokeLinecap="round" />
  </>;
}

function Range({ label }: { label: string }) {
  const wide = label.length > 1;
  return <>
    <circle cx="32" cy="32" r="19.5" fill="none" stroke={INK} strokeWidth="2.7" />
    <path d="M8 32 H56 M32 8 V56" stroke={INK} strokeWidth="2.5" />
    <ellipse cx="32" cy="32" rx={wide ? 15 : 9.5} ry="10.5" fill={PAPER} />
    <text x="32" y={wide ? 38 : 39.5} textAnchor="middle" fill={INK} fontFamily="'Segoe UI', Arial, sans-serif" fontSize={wide ? 17 : 22} fontWeight="800">{label}</text>
  </>;
}

export function CardFormulaIcon({ name }: { name: CardFaceIcon }) {
  if (name === 'divider') return <span className="card-formula-divider" aria-hidden="true" />;
  if (name === 'equals') return <Frame><rect x="12" y="22" width="40" height="6" rx="2" fill={INK} /><rect x="12" y="36" width="40" height="6" rx="2" fill={INK} /></Frame>;
  const rangeLabel = RANGE_LABELS[name];
  if (rangeLabel) return <Frame size="single"><Range label={rangeLabel} /></Frame>;
  switch (name) {
    case 'crossedBullet': return <Frame><g opacity=".6"><path d="M32 8 L37 19 L48 15 L44 27 L57 32 L44 37 L48 49 L37 45 L32 56 L27 45 L16 49 L20 37 L7 32 L20 27 L16 15 L27 19 Z" fill="#c9c9c2" /></g><Bullet /><Cross /></Frame>;
    case 'healBullet': return <Frame size="single"><Bullet /><path d="M20 19 V35 M12 27 H28" stroke={GREEN} strokeWidth="4.6" strokeLinecap="round" /></Frame>;
    case 'missedHat': return <Frame size="single"><path d="M7 49 L58 14" stroke={INK} strokeWidth="2.4" strokeLinecap="round" /><Hat /></Frame>;
    case 'target': return <Frame><circle cx="32" cy="32" r="20.5" fill="none" stroke={INK} strokeWidth="2.7" /><path d="M6 32 H58 M32 6 V58" stroke={INK} strokeWidth="2.5" /><g transform="translate(14.5 13.5) scale(.56)"><Hat transform="rotate(-7 32 34)" /></g></Frame>;
    case 'group': return <Frame>
      <g transform="translate(-11 9) scale(.62)"><Hat transform="rotate(-8 32 34)" /></g>
      <g transform="translate(25 11) scale(.62)"><Hat transform="rotate(-6 32 34)" /></g>
      <g transform="translate(7 18) scale(.66)"><Hat transform="rotate(-7 32 34)" /></g>
    </Frame>;
    case 'cardInHand': return <Frame>
      <rect x="25" y="4" width="23" height="38" rx="3.5" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <rect x="28.2" y="7.2" width="16.6" height="31.6" rx="2" fill="none" stroke={INK} strokeWidth="1" opacity=".45" />
      <path d="M25 35 C20.5 35 17.5 37.5 17.5 40.5 C17.5 42.6 19.5 43.6 22.5 43.6" fill={PAPER} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M25 41.5 C20.5 41.5 17.5 44 17.5 47 C17.5 49.2 19.8 50.4 23.2 50.4" fill={PAPER} stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27 47.5 C23 47.5 20 50 20 53.4 C20 57 24.2 59.5 29.4 59.5 L37.5 59.5 C44.5 58.5 48 53 47 46.5 C46.2 41.5 43 38.3 38.5 37 C42.2 39 43.6 42.2 41.8 45 L31.5 45.2 C29 44.2 27.6 41.5 27.6 38 Z" fill={PAPER} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M38 38 C34.5 37 31.8 35.5 30 33.5" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </Frame>;
    case 'crossedCard': return <Frame><BlankCard /><Cross /></Frame>;
    case 'cardPair': return <Frame><BlankCard x={13} y={11} w={23} h={42} rotate={-16} /><BlankCard x={27} y={10} w={23} h={42} rotate={10} /></Frame>;
    case 'heartCard': return <Frame><BlankCard /><path d="M32 45 C26 39 19 34 19 27.5 C19 22.8 23 20.5 27 21.6 C29.4 22.3 31 24 32 26 C33 24 34.6 22.3 37 21.6 C41 20.5 45 22.8 45 27.5 C45 34 38 39 32 45 Z" fill={RED} /></Frame>;
    case 'spadeRangeCard': return <Frame>
      <BlankCard x={20} y={6} w={25} h={52} />
      <text x="32.5" y="27" textAnchor="middle" fill={INK} fontSize="17" fontFamily="Georgia, serif">♠</text>
      <text x="32.5" y="42" textAnchor="middle" fill={INK} fontSize="9.5" fontFamily="Georgia, serif" fontWeight="700">2→9</text>
    </Frame>;
    default: return null;
  }
}
