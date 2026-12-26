export function TropicalMotif({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Fronds, layered back to front */}
      <path
        d="M200 360C180 280 150 220 70 190C140 190 190 220 215 270C205 200 215 140 270 90C240 160 235 220 250 270C280 210 330 185 380 190C320 210 285 250 270 300C250 330 225 350 200 360Z"
        fill="#2E7D5B"
        opacity="0.9"
      />
      <path
        d="M200 360C210 290 230 230 300 195C240 205 205 235 190 280C195 220 180 165 130 125C165 185 175 240 165 285C140 235 95 215 50 215C100 230 135 265 150 305C165 335 182 352 200 360Z"
        fill="#163A2E"
      />
      {/* Hibiscus-style bloom */}
      <g transform="translate(200 150)">
        <circle r="10" fill="#F0624A" />
        <path d="M0 -6C14 -20 30 -14 30 0C30 14 14 20 0 6C-14 20 -30 14 -30 0C-30 -14 -14 -20 0 -6Z" fill="#F0624A" opacity="0.85" />
        <path d="M-6 0C-20 14 -14 30 0 30C14 30 20 14 6 0C20 -14 14 -30 0 -30C-14 -30 -20 -14 -6 0Z" fill="#F0624A" opacity="0.6" />
      </g>
    </svg>
  )
}
