// The dartboard dressed up as something else, for the party games. Everything is
// in mm from the bull, but with y pointing down as SVG has it, so a place on the
// board (x, y) is drawn at (x, -y).
import { useRef } from 'react'
import { DART_TIP_Y, DartShape } from '../art/Caricature'
import { SEGMENTS, spot, wedgeOf } from './geometry'

// Where a click landed, in mm.
const placeOf = (e, svg) => {
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  return [q.x, -q.y]
}

export function Num({ n, r = 189, size = 22, ...rest }) {
  const [x, y] = spot(n, r)
  return <text x={x} y={-y + size * 0.34} fontSize={size} fontWeight="700" fontFamily="var(--font-score)" textAnchor="middle" {...rest}>{n}</text>
}

// `skin` is how the board is dressed: { paint(n, i), rings(n, i), wire, rim, edge,
// ink, bull, bullseye, numberOf(n) }. What lies on it goes between it and the
// numbers, as children. `darts` are from toBoardDarts(); `onPick` gets mm.
export function Dial({ skin, darts = [], onPick, label, children }) {
  const { paint, rings, wire = 'rgba(242,230,198,.35)', rim, edge = '#2c1a0f', ink = '#f2e6c6', bull, bullseye, numberOf } = skin
  const ref = useRef(null)
  return (
    <svg ref={ref} viewBox="-212 -212 424 424" role="img" aria-label={label} className={`w-full h-full block ${onPick ? 'cursor-crosshair' : ''}`}
      onClick={onPick ? (e) => onPick(...placeOf(e, ref.current)) : undefined}>
      <circle r="210" fill={edge} /><circle r="205" fill={rim} /><circle r="173" fill={edge} />
      {SEGMENTS.map((n, i) => (
        <g key={n}>
          <path d={wedgeOf(n)} fill={paint(n, i)} />
          {rings && <><path d={wedgeOf(n, 99, 107)} fill={rings(n, i)} /><path d={wedgeOf(n, 162, 170)} fill={rings(n, i)} /></>}
          <path d={wedgeOf(n)} fill="none" stroke={wire} strokeWidth=".9" />
        </g>
      ))}
      {[99, 107, 162].map((r) => <circle key={r} r={r} fill="none" stroke={wire} strokeWidth=".9" />)}
      <circle r="15.9" fill={bull} stroke={wire} /><circle r="6.35" fill={bullseye} stroke={wire} />
      {children}
      {SEGMENTS.map((n) => <Num key={n} n={n} fill={numberOf?.(n) || ink} />)}
      {darts.map((d) => (
        <g key={d.id} transform={`translate(${d.x} ${-d.y})`} opacity={d.picked === false ? 0.35 : 1} pointerEvents="none">
          {d.picked && <circle r="13" fill="none" stroke="#f2e6c6" strokeWidth="3" />}
          <g transform={`rotate(${d.rot})`}><g className={d.still ? undefined : 'pub-dart'}><g transform={`scale(.8) translate(0 ${-DART_TIP_Y})`}><DartShape look={d.look} /></g></g></g>
        </g>
      ))}
    </svg>
  )
}

// A small board without darts, for phones. `onTap` gets mm.
export function MiniDial({ label, onTap, className = '', children }) {
  const ref = useRef(null)
  return (
    <svg ref={ref} viewBox="-174 -174 348 348" role={onTap ? 'group' : 'img'} aria-label={label} className={`block w-full max-w-sm mx-auto ${className}`}
      onClick={onTap ? (e) => onTap(...placeOf(e, ref.current)) : undefined}>{children}</svg>
  )
}
