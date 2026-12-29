/**
 * The full-bleed artwork behind the hero: dusk over limestone islands, with a
 * stilt house and palms. One inline SVG, so there is no image to download.
 */
export function HeroScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E2A25" />
          <stop offset="0.38" stopColor="#1E5148" />
          <stop offset="0.62" stopColor="#B4694C" />
          <stop offset="0.76" stopColor="#F0A868" />
        </linearGradient>
        <radialGradient id="hero-glow">
          <stop offset="0" stopColor="#FFE3B0" stopOpacity="0.95" />
          <stop offset="0.3" stopColor="#FFB877" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFB877" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hero-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C98258" />
          <stop offset="0.35" stopColor="#3F6B5E" />
          <stop offset="1" stopColor="#0F2E27" />
        </linearGradient>
        <path id="hero-frond" d="M0 0C34 -34 84 -46 140 -22C104 -24 72 -16 46 0C80 -2 108 10 128 32C92 16 44 12 0 0Z" />
      </defs>

      <rect width="1600" height="900" fill="url(#hero-sky)" />
      <circle cx="1130" cy="560" r="420" fill="url(#hero-glow)" />
      <circle cx="1130" cy="560" r="56" fill="#FFF0CF" />

      {/* Limestone islands, back to front */}
      <path fill="#A8654F" opacity="0.6" d="M0 640V566C60 540 92 470 140 462C190 456 206 520 262 536C320 552 352 498 402 494C452 492 470 556 540 574C620 594 690 560 760 580C850 604 900 566 960 584C1040 606 1180 598 1260 566C1310 546 1330 476 1384 468C1440 462 1462 528 1510 540C1550 548 1576 530 1600 520V640Z" />
      <path fill="#4E5B4B" opacity="0.85" d="M0 650V520C36 506 44 430 88 418C136 408 150 474 180 500C214 528 236 498 270 506C318 518 330 590 400 604C470 618 540 622 600 640V650Z" />
      <path fill="#465648" opacity="0.9" d="M1600 650V470C1572 462 1560 396 1512 386C1462 378 1450 452 1420 486C1392 514 1366 500 1334 520C1296 546 1286 604 1220 622C1180 632 1150 636 1120 650Z" />

      <rect y="640" width="1600" height="260" fill="url(#hero-sea)" />
      <g fill="#FFD9A0">
        <rect x="1066" y="652" width="128" height="4" rx="2" opacity="0.7" />
        <rect x="1032" y="672" width="196" height="4" rx="2" opacity="0.5" />
        <rect x="1078" y="694" width="120" height="4" rx="2" opacity="0.4" />
        <rect x="1012" y="720" width="232" height="4" rx="2" opacity="0.25" />
        <rect x="1060" y="750" width="150" height="4" rx="2" opacity="0.18" />
      </g>

      {/* A small boat */}
      <path fill="#12332B" d="M846 676C872 690 926 690 956 674L944 696C920 702 880 702 860 696Z" />
      <path fill="#12332B" d="M898 676V612L936 668Z" />

      {/* Shore with a stilt house */}
      <path fill="#0D2620" d="M1600 900V716C1530 700 1470 716 1400 742C1300 778 1190 792 1080 840C1030 862 1000 880 980 900Z" />
      <g fill="#0A1F1A">
        <path d="M1296 706L1330 650C1372 640 1424 640 1466 650L1500 706Z" />
        <rect x="1316" y="704" width="164" height="50" />
        <path d="M1328 754h8v48h-8zM1388 754h8v48h-8zM1456 754h8v48h-8z" />
      </g>
      <g fill="#FFC27A">
        <rect x="1340" y="716" width="22" height="26" rx="2" />
        <rect x="1376" y="716" width="22" height="26" rx="2" />
        <rect x="1432" y="716" width="22" height="26" rx="2" />
      </g>

      {/* Palms */}
      <g fill="#081A16">
        <Palm x={1540} y={420} height={420} lean={-28} scale={1.5} />
        <Palm x={1238} y={596} height={220} lean={16} scale={0.8} />
      </g>
    </svg>
  )
}

function Palm({ x, y, height, lean, scale }: { x: number; y: number; height: number; lean: number; scale: number }) {
  const width = 9 * scale
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-width / 2} 0Q${lean / 2} ${height / 2} ${lean - width} ${height}H${lean + width}Q${lean / 2 + width} ${height / 2} ${width / 2} 0Z`} />
      <g transform={`scale(${scale})`}>
        {[-8, 34, 74, 118, 160, 200, 238, 306].map((angle) => <use key={angle} href="#hero-frond" transform={`rotate(${angle})`} />)}
      </g>
    </g>
  )
}
