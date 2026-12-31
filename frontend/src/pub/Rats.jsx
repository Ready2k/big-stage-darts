// Splat the Rat: the pub's back yard, with rats running round it.
import { INK, SEGMENTS, clockwiseTo, spot } from './geometry'

const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }

export function Rat({ kind }) {
  const thin = kind === 'thin', coat = kind === 'king' ? '#8f7fb8' : thin ? '#a9a39a' : '#8a7a6c'
  return (
    <g {...line}>
      <ellipse cx="0" cy="11" rx={thin ? 13 : 17} ry="4" fill="rgba(0,0,0,.35)" stroke="none" />
      <path d="M-14,5C-24,8 -28,0 -23,-6" fill="none" stroke={INK} strokeWidth="4.6" /><path d="M-14,5C-24,8 -28,0 -23,-6" fill="none" stroke="#e3a4a0" strokeWidth="2" />
      <path d={thin ? 'M-15,6C-15,-3 -5,-7 4,-6C12,-8 21,-2 24,3C19,9 4,10 -6,10C-12,10 -15,9 -15,6Z' : 'M-17,5C-19,-9 -6,-15 5,-11C14,-12 22,-3 25,3C20,10 4,11 -6,11C-13,11 -17,9 -17,5Z'} fill={coat} />
      <path d={thin ? 'M4,-5C2,-13 12,-13 11,-5Z' : 'M5,-9C2,-19 14,-19 13,-8Z'} fill="#e3a4a0" />
      <circle cx="15" cy="-2" r="2" fill="#fff" strokeWidth=".8" /><circle cx="15.6" cy="-2" r=".9" fill={INK} stroke="none" /><circle cx="25" cy="3" r="2.2" fill="#e3a4a0" /><path d="M18,4l8,5M17,6l5,6" strokeWidth="1" />
      {kind === 'king' && <path d="M0,-12L-4,-26L4,-20L8,-29L13,-20L20,-25L17,-11Z" fill="#f0c33c" />}
    </g>
  )
}
const Cat = () => (
  <g {...line}>
    <ellipse cx="0" cy="12" rx="17" ry="4" fill="rgba(0,0,0,.35)" stroke="none" />
    <path d="M-15,8C-26,6 -26,-8 -19,-12" fill="none" strokeWidth="7" /><path d="M-15,8C-26,6 -26,-8 -19,-12" fill="none" stroke="#e58a22" strokeWidth="3.6" />
    <path d="M-16,8C-17,-6 -4,-9 4,-6L14,10C6,13 -12,13 -16,8Z" fill="#e58a22" /><path d="M-10,-4l2,6M-4,-6l2,6" />
    <path d="M1,-7L2,-20L9,-14H15L22,-20L23,-6C22,3 4,4 1,-7Z" fill="#f0a24a" />
    <circle cx="8" cy="-7" r="2" fill="#a6e36a" strokeWidth=".9" /><circle cx="16" cy="-7" r="2" fill="#a6e36a" strokeWidth=".9" /><path d="M12,-3v2M9,1q3,2 6,0M2,-3l-6,-1M22,-3l6,-1" strokeWidth="1" fill="none" />
  </g>
)
const Animal = ({ kind }) => (kind === 'cat' ? <Cat /> : <Rat kind={kind} />)

const RUN = { fat: 84, thin: 140, cat: 112, king: 0 }
const placeOf = (n, kind) => (kind === 'king' ? [0, 4] : spot(n, RUN[kind]))
const Splat = () => <path d="M-22,2C-26,-12 -12,-12 -8,-22C2,-28 6,-14 16,-18C28,-12 18,-2 26,6C22,20 10,12 4,24C-8,26 -8,14 -18,18C-28,14 -22,8 -22,2Z" fill="#c4222e" stroke={INK} strokeWidth="2" opacity=".9" />

export function Yard({ table, moment }) {
  return (
    <g pointerEvents="none">
      {moment.hits?.filter((h) => h.kind !== 'cat').map((h) => { const [x, y] = placeOf(SEGMENTS[h.at], h.kind); return <g key={h.id} transform={`translate(${x} ${-y})`}><Splat /></g> })}
      {table.rats.map((r) => {
        const [x, y] = placeOf(r.n, r.kind), left = r.to !== null && clockwiseTo(r.n, r.to) === y < 0
        const to = r.to !== null && placeOf(r.to, r.kind), way = to && Math.atan2(-(to[1] - y), to[0] - x)
        return (
          <g key={r.id} className="pub-run" style={{ transform: `translate(${x}px, ${-y}px)` }}>
            {to && <g transform={`rotate(${(way * 180) / Math.PI}) translate(27 0)`}><path d="M0,-6L10,0L0,6Z" fill="#f2e6c6" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" /></g>}
            <g transform={`scale(${left ? -1 : 1} 1) scale(${r.kind === 'thin' ? 0.86 : r.kind === 'king' ? 0.9 : 1})`}><Animal kind={r.kind} /></g>
          </g>
        )
      })}
    </g>
  )
}

const KEY = [['fat', 'Fat rat: 1'], ['thin', 'Thin rat: 3, treble ring or further out'], ['king', 'The king, in the bull: 5'], ['cat', 'The cat: 3 off']]
export const RatKey = () => (
  <ul className="flex flex-col gap-2">
    {KEY.map(([kind, text]) => <li key={kind} className="flex items-center gap-3"><svg viewBox="-30 -30 60 46" aria-hidden="true" className="w-12 h-9 shrink-0"><Animal kind={kind} /></svg>{text}</li>)}
    <li className="text-mute">Doubles and trebles count twice. Three splats in one turn: 3 more.</li>
  </ul>
)
