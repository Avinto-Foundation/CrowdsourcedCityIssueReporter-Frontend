import { useId } from 'react'

interface ValleyIllustrationProps {
  /** Text read out by screen readers. Leave empty when the illustration is decorative. */
  title?: string
  className?: string
  /** How the drawing fills its box: 'meet' shows all of it, 'slice' fills and crops. */
  fit?: 'meet' | 'slice'
}

// Houses along the valley floor: x position, width, height, colour index.
const HOUSES: [number, number, number, number][] = [
  [0, 26, 34, 0], [24, 20, 46, 1], [42, 28, 30, 2], [68, 22, 40, 0], [88, 30, 28, 3],
  [196, 24, 38, 1], [218, 30, 30, 0], [246, 22, 44, 2], [266, 28, 32, 3], [292, 18, 26, 1],
  [424, 26, 36, 2], [448, 32, 30, 0], [470, 20, 42, 1],
]
const HOUSE_COLOURS = ['#C98D73', '#E2CDB8', '#B95D45', '#D8B79C']
const FLAG_COLOURS = ['#5B7FA6', '#F8F5EF', '#B95D45', '#8A9A83', '#E3B04B']

/**
 * The Kathmandu Valley drawn in the site's colours: Himalayan peaks, green
 * hills, a five-tier pagoda in the style of Bhaktapur's Nyatapola, a stupa
 * with prayer flags in the style of Boudhanath, and brick houses.
 */
export function ValleyIllustration({ title, className, fit = 'meet' }: ValleyIllustrationProps) {
  const id = useId().replace(/:/g, '')
  const titleId = `${id}-title`

  // Prayer flags hang along two lines from the stupa's spire.
  const flags = (x1: number, y1: number, x2: number, y2: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = (i + 1) / 10
      const x = x1 + (x2 - x1) * t
      const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 10
      return <path key={`${x2}-${i}`} d={`M${x - 4} ${y} h8 l-4 9 z`} fill={FLAG_COLOURS[i % FLAG_COLOURS.length]} />
    })

  return (
    <svg
      viewBox="0 0 480 360"
      preserveAspectRatio={`xMidYMid ${fit}`}
      className={className}
      role={title ? 'img' : undefined}
      aria-labelledby={title ? titleId : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title id={titleId}>{title}</title>}
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFEDE9" />
          <stop offset="1" stopColor="#F8F5EF" />
        </linearGradient>
        <pattern id={`${id}-bricks`} width="24" height="10" patternUnits="userSpaceOnUse">
          <rect width="24" height="10" fill="#E8D9C8" />
          <path d="M0 9.5 H24 M12 0 V5 M0 5 H24 M6 5 V10 M18 5 V10" stroke="#D9C4AE" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Sky and sun */}
      <rect width="480" height="360" fill={`url(#${id}-sky)`} />
      <circle cx="392" cy="78" r="30" fill="#F4C7B6" />
      <circle cx="392" cy="78" r="44" fill="#F4C7B6" opacity="0.35" />

      {/* Birds */}
      <path d="M96 70 q6 -6 12 0 q6 -6 12 0 M132 88 q5 -5 10 0 q5 -5 10 0" stroke="#6C6258" strokeWidth="1.6" fill="none" strokeLinecap="round" />

      {/* Himalayan peaks with snow */}
      <path d="M0 170 L46 128 L78 150 L122 104 L160 140 L196 118 L238 150 L282 96 L322 136 L360 114 L404 146 L446 120 L480 140 V200 H0 Z" fill="#DCE3D6" />
      <path d="M106 119 L122 104 L138 119 L130 116 L122 122 L114 115 Z M266 111 L282 96 L298 111 L290 108 L282 115 L274 108 Z M348 125 L360 114 L372 125 L365 122 L360 127 L354 121 Z" fill="#FFFFFF" />

      {/* Hills */}
      <path d="M0 196 C60 170 110 182 160 196 C214 176 276 170 330 192 C380 178 430 180 480 192 V260 H0 Z" fill="#B9C8AF" />
      <path d="M0 226 C70 204 130 212 196 230 C258 212 330 208 392 226 C430 216 460 216 480 222 V270 H0 Z" fill="#8A9A83" />
      <g fill="#6F8467">
        <circle cx="40" cy="222" r="9" /><circle cx="54" cy="218" r="7" /><circle cx="420" cy="220" r="8" /><circle cx="434" cy="224" r="6" />
      </g>

      {/* Houses */}
      {HOUSES.map(([x, w, h, c]) => (
        <g key={x}>
          <rect x={x} y={300 - h} width={w} height={h} fill={HOUSE_COLOURS[c]} />
          <rect x={x - 2} y={300 - h - 4} width={w + 4} height="5" fill="#99452F" />
          <rect x={x + w / 2 - 4} y={300 - h + 8} width="8" height="7" fill="#6C4A3A" />
          {h > 32 && <rect x={x + w / 2 - 4} y={300 - h + 22} width="8" height="7" fill="#6C4A3A" />}
        </g>
      ))}

      {/* Five-tier pagoda */}
      <g>
        <rect x="104" y="288" width="92" height="12" fill="#C98D73" />
        <rect x="114" y="276" width="72" height="12" fill="#D8B79C" />
        <rect x="124" y="264" width="52" height="12" fill="#C98D73" />
        <path d="M144 300 h12 v-36 h-12 z" fill="#B95D45" opacity="0.5" />
        <rect x="132" y="236" width="36" height="28" fill="#8E3F2B" />
        <path d="M112 242 H188 L170 224 H130 Z" fill="#B95D45" />
        <rect x="136" y="210" width="28" height="16" fill="#8E3F2B" />
        <path d="M120 216 H180 L165 200 H135 Z" fill="#B95D45" />
        <rect x="139" y="188" width="22" height="14" fill="#8E3F2B" />
        <path d="M127 193 H173 L161 180 H139 Z" fill="#B95D45" />
        <rect x="142" y="168" width="16" height="14" fill="#8E3F2B" />
        <path d="M132 173 H168 L158 161 H142 Z" fill="#B95D45" />
        <rect x="144" y="150" width="12" height="13" fill="#8E3F2B" />
        <path d="M136 155 H164 L155 144 H145 Z" fill="#B95D45" />
        <path d="M147 144 h6 l-1 -6 h-4 z M149 138 h2 v-8 h-2 z" fill="#E3B04B" />
        <path d="M112 242 H188 M120 216 H180 M127 193 H173 M132 173 H168 M136 155 H164" stroke="#99452F" strokeWidth="2" />
      </g>

      {/* Stupa with prayer flags */}
      <g>
        <path d="M360 178 L304 262" stroke="#6C6258" strokeWidth="1" />
        <path d="M360 178 L416 262" stroke="#6C6258" strokeWidth="1" />
        {flags(360, 178, 304, 262)}
        {flags(360, 178, 416, 262)}
        <rect x="300" y="288" width="120" height="12" fill="#E2D5C5" />
        <rect x="310" y="278" width="100" height="10" fill="#F2ECE2" />
        <path d="M318 278 A42 42 0 0 1 402 278 Z" fill="#FFFFFF" stroke="#E2D5C5" strokeWidth="1.5" />
        <rect x="346" y="222" width="28" height="16" fill="#F2ECE2" />
        {/* Watchful eyes with eyebrows and the curled nose, as painted on Boudhanath */}
        <path d="M349.5 227 q4 -2.5 8 0 M362.5 227 q4 -2.5 8 0" stroke="#302824" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M350 231 q3.5 -2.5 7 0 q-3.5 2.5 -7 0 Z M363 231 q3.5 -2.5 7 0 q-3.5 2.5 -7 0 Z" fill="#FFFFFF" stroke="#302824" strokeWidth="1" />
        <circle cx="353.5" cy="231" r="1.2" fill="#5B7FA6" />
        <circle cx="366.5" cy="231" r="1.2" fill="#5B7FA6" />
        <path d="M360 232 c-1.6 1.2 -0.4 2.6 0.6 2.2 c1 -0.4 0.4 -1.8 -0.6 -1.2" stroke="#B95D45" strokeWidth="1" fill="none" strokeLinecap="round" />
        <path d="M348 222 H372 L364 188 H356 Z" fill="#E3B04B" />
        <path d="M350 214 H370 M352 206 H368 M354 198 H366" stroke="#C48F2C" strokeWidth="1.5" />
        <path d="M350 188 H370 L360 178 Z" fill="#E3B04B" />
        <path d="M360 178 V168" stroke="#C48F2C" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Brick-paved square */}
      <rect y="300" width="480" height="60" fill={`url(#${id}-bricks)`} />
      <rect y="300" width="480" height="3" fill="#D9C4AE" />

      {/* Trees in the foreground */}
      <g>
        <rect x="22" y="300" width="5" height="22" fill="#6C4A3A" />
        <circle cx="24" cy="292" r="16" fill="#6F8467" />
        <circle cx="34" cy="300" r="11" fill="#8A9A83" />
        <rect x="453" y="300" width="5" height="22" fill="#6C4A3A" />
        <circle cx="455" cy="294" r="15" fill="#6F8467" />
        <circle cx="444" cy="302" r="10" fill="#8A9A83" />
      </g>
    </svg>
  )
}
