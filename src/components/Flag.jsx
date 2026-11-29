// Small simplified flags drawn as SVG, so they look the same on every system (emoji flags
// do not show on Windows). They are decoration beside a country name or currency code.
const bars = (...colors) => colors.map((c, i) => <rect key={c + i} y={(16 / colors.length) * i} width="24" height={16 / colors.length} fill={c} />)
const star = (x, y, r, fill) => (
  <path fill={fill} d={Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const d = i % 2 ? r * 0.42 : r
    return `${i ? 'L' : 'M'}${(x + d * Math.cos(a)).toFixed(2)} ${(y + d * Math.sin(a)).toFixed(2)}`
  }).join('') + 'Z'} />
)
const unionJack = (
  <>
    <rect width="24" height="16" fill="#012169" />
    <path d="M0 0L24 16M24 0L0 16" stroke="#fff" strokeWidth="3.2" />
    <path d="M0 0L24 16M24 0L0 16" stroke="#c8102e" strokeWidth="1.3" />
    <path d="M12 0V16M0 8H24" stroke="#fff" strokeWidth="5" />
    <path d="M12 0V16M0 8H24" stroke="#c8102e" strokeWidth="3" />
  </>
)
const serrated = (color, field, points) => (
  <>
    <rect width="24" height="16" fill={field} />
    <path fill={color} d={`M0 0H7${Array.from({ length: points }, (_, i) => `L10 ${(16 / points) * (i + 0.5)}L7 ${(16 / points) * (i + 1)}`).join('')}H0Z`} />
  </>
)

const FLAGS = {
  IN: <>{bars('#ff9933', '#fff', '#138808')}<circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth="0.7" /><circle cx="12" cy="8" r="0.5" fill="#000080" /></>,
  AE: <>{bars('#00732f', '#fff', '#000')}<rect width="6.5" height="16" fill="#f00" /></>,
  SA: <><rect width="24" height="16" fill="#006c35" /><path d="M6 6h12M7 8h9" stroke="#fff" strokeWidth="1.1" /><path d="M6 11.5h12" stroke="#fff" strokeWidth="0.9" /></>,
  QA: serrated('#fff', '#8a1538', 9),
  OM: <>{bars('#fff', '#db161b', '#008000')}<rect width="7" height="16" fill="#db161b" /></>,
  KW: <>{bars('#007a3d', '#fff', '#ce1126')}<path d="M0 0L6.5 5.33V10.67L0 16Z" fill="#000" /></>,
  SG: <>{bars('#ed2939', '#fff')}<circle cx="5.5" cy="4" r="2.6" fill="#fff" /><circle cx="6.6" cy="4" r="2.4" fill="#ed2939" />{star(8, 2.8, 0.9, '#fff')}{star(9.6, 4.4, 0.9, '#fff')}{star(7, 5.4, 0.9, '#fff')}</>,
  GB: unionJack,
  DE: bars('#000', '#d00', '#ffce00'),
  EU: <><rect width="24" height="16" fill="#039" />{Array.from({ length: 12 }, (_, i) => <g key={i}>{star(12 + 5 * Math.sin((Math.PI / 6) * i), 8 - 5 * Math.cos((Math.PI / 6) * i), 1.1, '#fc0')}</g>)}</>,
  US: <>{bars('#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234')}<rect width="11" height="8.6" fill="#3c3b6e" />{[2, 4.3, 6.6].map(y => [2, 4.4, 6.8, 9.2].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.55" fill="#fff" />))}</>,
  CA: <><rect width="24" height="16" fill="#fff" /><rect width="6" height="16" fill="#d80621" /><rect x="18" width="6" height="16" fill="#d80621" /><path fill="#d80621" d="M12 3l1.1 2.2 1.4-.7-.5 3 1.7-1.5.4 1.1 1.7-.3-.9 2.3.8.6-3 2.2.4 1.1-2.8-.5V14h-.6v-1.5l-2.8.5.4-1.1-3-2.2.8-.6-.9-2.3 1.7.3.4-1.1 1.7 1.5-.5-3 1.4.7Z" /></>,
  AU: <><rect width="24" height="16" fill="#012169" /><g transform="scale(0.5)">{unionJack}</g>{star(6, 12.2, 2, '#fff')}{star(18, 3, 1.1, '#fff')}{star(15.5, 7, 1.1, '#fff')}{star(20.5, 6.2, 1.1, '#fff')}{star(18, 12.8, 1.1, '#fff')}</>,
}

export default function Flag({ code, className = '' }) {
  return (
    <svg viewBox="0 0 24 16" width="18" height="12" aria-hidden="true" data-flag={code} className={`shrink-0 !w-[18px] !h-3 rounded-[2px] ring-1 ring-black/10 ${className}`}>
      {FLAGS[code] || <rect width="24" height="16" fill="#d0d5dd" />}
    </svg>
  )
}
