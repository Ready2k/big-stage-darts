// Barrel Hunt: every number is a bay of the cellar.
import { MiniDial, Num } from './dial'
import { COLOURS, INK, SEGMENTS, at, spot, wedgeOf } from './geometry'
import { BAY } from './skins'

export function Barrel({ state, colour }) {
  if (state === 'smashed') return (
    <g stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M-19,6C-20,-4 -8,-4 -4,-8C6,-12 18,-4 18,5C17,14 -16,16 -19,6Z" fill="#dd9a2b" />
      <path d="M-14,-9l22,6l-2,6l-22,-6zM-10,9l20,-9l3,5l-20,9zM2,-14l6,1l-4,18l-6,-1z" fill="#8a5a33" /><path d="M-16,2l7,-3" stroke={colour} strokeWidth="3.5" />
    </g>
  )
  return (
    <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M-11,-18C-5,-20 5,-20 11,-18C17,-7 17,7 11,18C5,20 -5,20 -11,18C-17,7 -17,-7 -11,-18Z" fill="#a8703d" />
      <path d="M-5,-19C-7,-7 -7,7 -5,19M5,-19C7,-7 7,7 5,19" fill="none" strokeWidth="1" />
      <path d="M-14,-10C-5,-7 5,-7 14,-10M-14,10C-5,13 5,13 14,10" fill="none" strokeWidth="6" /><path d="M-14,-10C-5,-7 5,-7 14,-10M-14,10C-5,13 5,13 14,10" fill="none" stroke={colour} strokeWidth="3.2" />
      {state === 'cracked' && <><path d="M-3,-7l5,5l-5,3l6,6" fill="none" strokeWidth="2.4" /><path d="M3,7C8,12 6,20 2,20C-3,20 -2,12 3,7Z" fill="#f0b43c" strokeWidth="1.2" /></>}
    </g>
  )
}
const Drops = () => <g fill="#8fc7e8" stroke={INK} strokeWidth="1.2"><path d="M-6,-12C0,-3 0,4 -6,4C-12,4 -12,-3 -6,-12Z" /><path d="M7,-3C12,5 12,11 7,11C2,11 2,5 7,-3Z" /></g>
const Clink = () => <g stroke={INK} strokeWidth="1.2"><circle r="8" fill="#e0bd62" /><path d="M-3,-3.5v7M3,-3.5v7" strokeWidth="2" /><path d="M-14,-7l-5,-4M-15,1h-6M14,-7l5,-4M15,1h6" stroke="#f6d27a" strokeWidth="2.6" strokeLinecap="round" /></g>
const Dry = () => <path d="M-7,-7L7,7M7,-7L-7,7" stroke="rgba(242,230,198,.5)" strokeWidth="3" strokeLinecap="round" />

// How far out each barrel is drawn when players share a bay.
// Where a pin stands: behind the treble ring or in front of it.
const pinAt = (far) => (far ? 136 : 72)
const SEATS = [139, 78, 48, 118, 62, 34]

export function Found({ table }) {
  return (
    <g pointerEvents="none">
      {SEGMENTS.map((n) => {
        const here = table.found.filter((f) => f.n === n), sign = table.tapped[n]
        const place = (r, k = 0) => { const [x, y] = spot(n, r); return `translate(${x} ${-y}) scale(${here.length > 1 && k ? 0.6 : 0.95})` }
        // It clinked: the little barrel is at the other end of this one.
        if (!here.length && sign?.startsWith('clink')) {
          const near = sign === 'clink-far'
          return <g key={n}><path d={near ? wedgeOf(n, 16, 99) : wedgeOf(n, 107, 170)} fill="rgba(224,189,98,.32)" stroke="#e0bd62" strokeWidth="2" strokeDasharray="4 4" /><g transform={place(pinAt(!near))}><Clink /></g></g>
        }
        if (!here.length) return sign && <g key={n} transform={place(134)}>{sign === 'drip' ? <Drops /> : <Dry />}</g>
        return here.map((f, k) => <g key={`${n}-${f.who}`} transform={f.pin ? place(pinAt(f.far), 1).replace(/scale.*/, 'scale(.62)') : place(here.length > 1 ? SEATS[k] : 134, k)}><Barrel state={f.state} colour={COLOURS[f.who]} /></g>)
      })}
    </g>
  )
}

const KEY = [['Leaking: one more hit', <Barrel key="a" state="cracked" colour="#e3b04b" />], ['Smashed', <Barrel key="b" state="smashed" colour="#e3b04b" />],
  ['Clink! A little one, at the lit end', <Clink key="e" />], ['Dripping next door', <Drops key="c" />], ['Nothing here or next door', <Dry key="d" />]]
export const Key = () => (
  <ul className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-4 gap-y-2">
    {KEY.map(([text, icon]) => <li key={text} className="flex items-center gap-2"><svg viewBox="-22 -24 44 48" aria-hidden="true" className="w-8 h-9 shrink-0">{icon}</svg>{text}</li>)}
  </ul>
)

// One player's own barrels. With `onPlace` a number can be tapped to roll barrel `held` there.
export function MyCellar({ barrels, colour, held, onPlace }) {
  const baysOf = (b) => b.state.map((state, i) => ({ n: at(b.start + i), state, r: b.pin ? pinAt(b.far) : 134, small: b.pin }))
  const lit = onPlace ? baysOf(barrels[held]).map((b) => b.n) : [], pin = onPlace && barrels[held].pin
  return (
    <MiniDial label={`Your barrels: ${barrels.map((b) => baysOf(b).map((x) => x.n).join(' and ')).join('; ')}`}>
      {SEGMENTS.map((n, i) => (
        <g key={n} {...(onPlace && { role: 'button', tabIndex: 0, 'aria-label': `Roll it to ${n}`, onClick: () => onPlace(n, pin ? barrels[held].far : undefined), className: 'cursor-pointer',
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlace(n, pin ? barrels[held].far : undefined) } } })}>
          {pin ? [[true, 103, 170], [false, 16, 103]].map(([far, a, b]) => <path key={b} d={wedgeOf(n, a, b)} onClick={(e) => { e.stopPropagation(); onPlace(n, far) }} fill={lit.includes(n) && far === barrels[held].far ? '#a89a86' : BAY[(i + far) % 2]} stroke="#15181b" />)
            : <path d={wedgeOf(n)} fill={lit.includes(n) ? '#a89a86' : BAY[i % 2]} stroke="#15181b" />}
          <Num n={n} r={pin ? 158 : 84} size={pin ? 20 : 25} fill="#f2e6c6" pointerEvents="none" />
        </g>
      ))}
      <g pointerEvents="none">{barrels.flatMap(baysOf).map((s) => { const [x, y] = spot(s.n, s.r); return <g key={s.n} transform={`translate(${x} ${-y}) scale(${s.small ? 0.7 : 1.15})`}><Barrel state={s.state} colour={colour} /></g> })}</g>
    </MiniDial>
  )
}
