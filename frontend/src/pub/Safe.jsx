// The Cellar Job: the landlord, his safe, and what the darts have told.
import { MiniDial, Num } from './dial'
import { Parrot } from './Birds'
import { Sleeping } from './Sleepers'
import { SEGMENTS, spot, wedgeOf } from './geometry'
import { PLACES } from './rules'

export function SafeMarks({ tries, parrot }) {
  const perch = parrot && spot(parrot, 126)
  return (
    <g pointerEvents="none">
      {Array.from({ length: 20 }, (_, i) => <circle key={i} r="3.6" cy="-189" transform={`rotate(${i * 18 + 9})`} fill="#a9b3b8" stroke="#1b2124" strokeWidth="1.6" />)}
      {tries.map((t) => {
        const [x, y] = spot(t.n, 134)
        return <g key={t.n} transform={`translate(${x} ${-y})`}><text className="pub-heat" y="5">{t.heat}</text>{t.turn !== 0 && <text className="pub-heat" style={{ fontSize: 22 }} y="24">{t.turn > 0 ? '↻' : '↺'}</text>}</g>
      })}
      {perch && <g className="pub-glide" style={{ transform: `translate(${perch[0]}px, ${-perch[1]}px)` }}><g transform="translate(0 -9) scale(1.15)"><Parrot /></g></g>}
      {[0, 60, 120].map((a) => <path key={a} d="M0,-26V26" transform={`rotate(${a})`} stroke="#1b2124" strokeWidth="1.2" opacity=".35" />)}
    </g>
  )
}

export function Code({ code, found, length, over, className = '' }) {
  return (
    <div role="img" aria-label={`${found} of ${length} numbers found`} className={`flex gap-2 ${className}`}>
      {Array.from({ length }, (_, i) => (
        <b key={`${i}${i < found}`} className={`${i < found ? 'pub-slot ' : ''}flex-1 max-w-20 min-w-0 h-14 grid place-items-center rounded-md border-2 font-score text-4xl ${
          i < found ? 'bg-[#e0bd62] border-[#e0bd62] text-ink' : `bg-[#20272b] ${i === found && !over ? 'border-[#e0bd62] text-[#e0bd62]' : 'border-[#59636a] text-[#a9b3b8]'}`}`}>
          {code[i] ?? '?'}
        </b>
      ))}
    </div>
  )
}

export function Landlord({ table: { noise, wakes, outcome, place } }) {
  const u = noise / wakes, up = outcome === 'woken', stirs = u > 0.7
  return (
    <div className="flex items-center gap-4">
      <Sleeping place={place} up={up} stirs={stirs} className="w-32 shrink-0 overflow-visible" />
      <div className="flex-1 min-w-0">
        <b className="heading block">{up ? 'Wide awake!' : stirs ? 'Stirring…' : `The ${PLACES[place].who}’s asleep`}</b>
        <span role="meter" aria-label="Noise" aria-valuemin="0" aria-valuemax={wakes} aria-valuenow={Math.min(noise, wakes)} className="block h-4 my-1 rounded-md bg-[#20272b] overflow-hidden">
          <i className={`block h-full transition-[width] duration-500 ${stirs ? 'bg-treble' : 'bg-[#e39a2d]'}`} style={{ width: `${Math.min(100, u * 100)}%` }} />
        </span>
        <span>Noise {Math.min(noise, wakes)} of {wakes}</span>
      </div>
    </div>
  )
}

export function CouldBe({ can }) {
  return (
    <MiniDial label={`It could still be ${can.join(', ')}`} className="max-w-64">
      <circle r="172" fill="#20272b" />
      {can.map((n) => <path key={n} d={wedgeOf(n)} fill="#c9a24a" stroke="#1b2124" />)}
      {SEGMENTS.map((n) => <Num key={n} n={n} r={138} size={30} fill={can.includes(n) ? '#1b2124' : '#8b979c'} />)}
    </MiniDial>
  )
}
