// The Cellar Job: the landlord, his safe, and what the darts have told.
import { MiniDial, Num } from './dial'
import { INK, SEGMENTS, spot, wedgeOf } from './geometry'

export function SafeMarks({ tries }) {
  return (
    <g pointerEvents="none">
      {Array.from({ length: 20 }, (_, i) => <circle key={i} r="3.6" cy="-189" transform={`rotate(${i * 18 + 9})`} fill="#a9b3b8" stroke="#1b2124" strokeWidth="1.6" />)}
      {tries.map((t) => {
        const [x, y] = spot(t.n, 134)
        return <g key={t.n} transform={`translate(${x} ${-y})`}><text className="pub-heat" y="5">{t.heat}</text>{t.turn !== 0 && <text className="pub-heat" style={{ fontSize: 22 }} y="24">{t.turn > 0 ? '↻' : '↺'}</text>}</g>
      })}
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

export function Landlord({ noise, wakes, outcome }) {
  const u = noise / wakes, up = outcome === 'woken', stirs = u > 0.7
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 -14 120 88" aria-hidden="true" className="w-32 shrink-0 overflow-visible">
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <rect x="4" y="34" width="112" height="36" rx="5" fill="#8a5a33" /><rect x="10" y="26" width="52" height="24" rx="9" fill="#f2e6c6" />
          <g className="pub-glide" style={{ transform: up ? 'translate(0px, -12px)' : 'none' }}>
            <circle cx="40" cy="28" r="19" fill="#f0c8a0" /><path d="M21,24C20,4 60,4 59,24C50,15 32,15 21,24Z" fill="#c4222e" />
            <path d="M56,14C68,12 72,20 70,28" fill="none" strokeWidth="8" /><path d="M56,14C68,12 72,20 70,28" fill="none" stroke="#c4222e" strokeWidth="4.5" /><circle cx="70" cy="30" r="5" fill="#f2e6c6" />
            {up ? <><circle cx="33" cy="27" r="4" fill="#fff" /><circle cx="47" cy="27" r="4" fill="#fff" /><circle cx="33" cy="27" r="1" fill={INK} /><circle cx="47" cy="27" r="1" fill={INK} /><path d="M29,19l8,3M51,19l-8,3" /></>
              : <><path d="M29,27q4,3 8,0" fill="none" />{stirs ? <circle cx="47" cy="27" r="3" fill="#fff" /> : <path d="M43,27q4,3 8,0" fill="none" />}</>}
            <path d="M28,38C32,32 38,33 40,36C42,33 48,32 52,38C46,41 34,41 28,38Z" fill="#6b4328" />
          </g>
          <path d="M48,46C70,40 100,42 112,48V70H44Z" fill="#17784a" /><path d="M48,46C70,40 100,42 112,48V54C96,49 70,47 46,53Z" fill="#f2e6c6" />
        </g>
        {!up && !stirs && <><text x="74" y="16" className="pub-zzz" style={{ fontSize: 19 }}>z</text><text x="86" y="6" className="pub-zzz" style={{ fontSize: 19 }}>z</text></>}
      </svg>
      <div className="flex-1 min-w-0">
        <b className="heading block">{up ? 'He’s up!' : stirs ? 'He’s stirring' : 'The landlord’s asleep'}</b>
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
