// Shove a Pint: the top of the bar, seen from above.
import { COLOURS, INK } from './geometry'

export const Pint = ({ colour }) => (
  <g stroke={INK} strokeLinejoin="round">
    <circle cx="2" cy="4" r="13" fill="rgba(0,0,0,.35)" stroke="none" /><path d="M10,-6C24,-8 24,8 10,6" fill="none" strokeWidth="6.4" /><path d="M10,-6C24,-8 24,8 10,6" fill="none" stroke={colour} strokeWidth="3.4" />
    <circle r="13" fill={colour} strokeWidth="1.8" /><circle r="8" fill="#b8701c" strokeWidth="1.2" /><path transform="scale(.78)" d="M-7,0C-9,-6 -3,-8 0,-6C4,-9 9,-4 7,0C9,5 3,8 0,6C-4,8 -9,5 -7,0Z" fill="#fff6dc" strokeWidth="1" />
  </g>
)

const NAMES = ['#3b3230', '#f2e6c6', '#3b3230']
export function BarTop({ table, act }) {
  const shown = act?.moment.tally ? act.moment : table        // the round that has just ended is looked at first
  const [mx, my] = shown.mat, { rings, worth } = table
  return (
    <g pointerEvents="none">
      <circle r="158" fill="none" stroke="rgba(20,10,4,.55)" strokeWidth="3" strokeDasharray="3 7" />
      <g transform={`translate(${mx} ${-my})`}>
        {[2, 1, 0].map((i) => <circle key={i} r={rings[i]} fill={NAMES[i]} stroke={INK} strokeWidth="1.8" />)}
        {worth.map((v, i) => { const y = i ? (rings[i] + rings[i - 1]) / 2 : 0; return <text key={v} y={y + 6} textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize="18" fill={i === 1 ? '#3b3230' : '#f2e6c6'}>{v}</text> })}
      </g>
      {shown.pints.map((p) => <g key={p.id} className="pub-run" style={{ transform: `translate(${p.x}px, ${-p.y}px)` }}><Pint colour={COLOURS[p.who]} /></g>)}
    </g>
  )
}
