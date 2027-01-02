// Crazy Golf: a hole laid out on the dartboard.
import { useEffect, useRef, useState } from 'react'
import { COLOURS, INK, SEGMENTS, lengths, wedgeOf } from './geometry'
import { Goose } from './Birds'
import { FLOORS } from './skins'

export function MiniGreen({ theme }) {
  const { ground, rim } = FLOORS[theme] ?? FLOORS.pub
  return <><circle r="172" fill={ground[0]} stroke={rim} strokeWidth="4" />{SEGMENTS.map((n, i) => i % 2 === 1 && <path key={n} d={wedgeOf(n)} fill={ground[1]} />)}</>
}

export function SleepingDog() {
  return (
    <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="1" cy="3" rx="22" ry="17" fill="rgba(0,0,0,.28)" stroke="none" />
      <path d="M-19,4C-20,-10 -6,-17 6,-14C18,-11 22,0 17,9C12,17 -4,18 -12,14C-17,12 -19,9 -19,4Z" fill="#c98a4b" />
      <path d="M17,8C23,3 22,-6 15,-9" fill="none" strokeWidth="6" />
      <path d="M17,8C23,3 22,-6 15,-9" fill="none" stroke="#c98a4b" strokeWidth="3" />
      <path d="M-17,2C-18,-6 -11,-10 -5,-8C2,-6 3,3 0,9C-4,14 -14,14 -17,8Z" fill="#d99c5c" />
      <path d="M-6,-8C-1,-13 6,-7 3,1C-1,2 -5,-2 -6,-8Z" fill="#7d4c2e" />
      <path d="M-16,-1C-21,-4 -20,5 -16,7Z" fill="#7d4c2e" />
      <ellipse cx="-9" cy="10" rx="3" ry="2.2" fill={INK} />
      <path d="M-14,2q2,2 4,0M-7,2q2,2 4,0" fill="none" /><text x="-20" y="-16" className="pub-zzz">z</text><text x="-28" y="-24" className="pub-zzz">z</text>
    </g>
  )
}

function SpilledPint({ x, y, r }) {
  return (
    <g transform={`translate(${x} ${-y}) scale(${r / 30})`}>
      <path d="M-29,2C-33,-14 -18,-20 -8,-26C6,-34 20,-24 26,-14C36,0 26,12 18,22C6,34 -8,26 -18,22C-26,18 -27,10 -29,2Z" fill="#f2e6c6" />
      <path d="M-25,2C-28,-11 -15,-16 -7,-21C5,-29 17,-20 22,-12C30,0 22,10 15,18C5,28 -7,22 -15,18C-22,15 -23,8 -25,2Z" fill="#dd9a2b" />
      <path d="M-15,-2C-14,-10 -6,-14 0,-16" stroke="#f6d27a" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <g transform="rotate(28)" stroke={INK} strokeWidth="1.6">
        <path d="M8,-10c0,-9 14,-9 14,0" fill="none" strokeWidth="6.5" /><path d="M8,-10c0,-9 14,-9 14,0" fill="none" stroke="#e8f1f0" strokeWidth="3" />
        <path d="M-1,-11L27,-9V9L-1,11Z" fill="#dff0ee" /><path d="M8,-10V10M17,-9.5V9.5" fill="none" strokeWidth="1" opacity=".5" /><ellipse cx="-1" cy="0" rx="4.5" ry="11" fill="#f6d27a" />
      </g>
    </g>
  )
}

function RockPool({ x, y, r }) {
  return (
    <g transform={`translate(${x} ${-y}) scale(${r / 30})`}>
      <path d="M-30,3C-33,-14 -20,-28 -2,-29C16,-30 31,-18 30,-1C31,16 16,30 -1,29C-17,29 -29,18 -30,3Z" fill="#8d8274" stroke={INK} strokeWidth="1.8" />
      <path d="M-22,3C-25,-10 -14,-21 -1,-21C12,-22 23,-13 22,0C22,12 12,21 -1,21C-13,21 -21,13 -22,3Z" fill="#3a93b8" stroke={INK} strokeWidth="1.2" />
      <path d="M-14,-5q5,-5 10,0t10,0M-10,6q5,-5 10,0t10,0" fill="none" stroke="#bfe6f2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M10,-26l3,6l6,1l-4,4l1,6l-6,-3l-5,3l1,-6l-4,-4l6,-1z" fill="#e8735c" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
    </g>
  )
}

function Slime({ x, y, r }) {
  return (
    <g transform={`translate(${x} ${-y}) scale(${r / 30})`}>
      <path d="M-29,0C-34,-12 -20,-18 -16,-24C-8,-34 4,-26 12,-27C24,-26 24,-14 29,-6C34,6 24,12 20,20C12,32 2,24 -8,28C-20,28 -20,14 -29,0Z" fill="#6fbf3c" stroke={INK} strokeWidth="1.8" />
      <circle cx="-9" cy="-8" r="6" fill="#a6e36a" /><circle cx="9" cy="8" r="8" fill="#8ed455" stroke={INK} strokeWidth="1" /><circle cx="6" cy="5" r="2.4" fill="#fff" opacity=".8" /><circle cx="11" cy="-13" r="4" fill="#a6e36a" />
    </g>
  )
}
const WET = { pub: SpilledPint, seaside: RockPool, haunted: Slime }

const Sand = ({ x, y, r }) => (
  <g transform={`translate(${x} ${-y})`}>
    <circle r={r} fill="#c99a4c" stroke={INK} strokeWidth="1.8" /><circle r={r - 4} fill="#d9ae62" />
    {[-0.5, 0, 0.5].map((k) => <path key={k} d={`M${-r * 0.55},${r * k}q${r * 0.27},${-r * 0.2} ${r * 0.55},0t${r * 0.55},0`} fill="none" stroke="#a87a34" strokeWidth="2" strokeLinecap="round" />)}
  </g>
)

// The two ends of a secret passage, so alike that it is clear they belong together.
const Mouth = ({ x, y }) => (
  <g transform={`translate(${x} ${-y})`}>
    <circle r="17" fill="#8f7fb8" stroke={INK} strokeWidth="1.8" /><circle r="13.5" fill="#0d0914" />
    <path d="M9,-3A9.5,9.5 0 1 0 2,9A6.5,6.5 0 1 0 -2,-4" fill="none" stroke="#b79cf0" strokeWidth="2.2" strokeLinecap="round" className="pub-swirl" />
  </g>
)
const BARS = { pub: ['#8a5a33', '#d9b25e'], seaside: ['#f4ead2', '#d8433a'], haunted: ['#8d8699', '#5e566e'] }

// `balls` is a list of { at, i, quiet }: whose ball lies where. `size` is the cup
// of whoever throws, as [how close drops, the mat]. No `dog` or `goose` while it is off with a ball. `track` is
// a rolled path, and `pipe` the numbers of its stretches underground.
export function Course({ hole, size, dog, goose, balls = [], track, pipe = [] }) {
  const [cup, mat] = size, Wet = WET[hole.theme] ?? SpilledPint, [plank, stripe] = BARS[hole.theme] ?? BARS.pub
  return (
    <g pointerEvents="none">
      {hole.sand?.map(([x, y, r]) => <Sand key={x + ',' + y} x={x} y={y} r={r} />)}
      {hole.pipes?.map(([a, b, c, d]) => <g key={a}><path d={`M${a},${-b}L${c},${-d}`} stroke="#b79cf0" strokeWidth="2" strokeDasharray="1 9" strokeLinecap="round" opacity=".5" /><Mouth x={a} y={b} /><Mouth x={c} y={d} /></g>)}
      {hole.beer.map(([x, y, r]) => <Wet key={x + ',' + y} x={x} y={y} r={r} />)}
      <g transform={`translate(${hole.tee[0]} ${-hole.tee[1]})`}><rect x="-13" y="-13" width="26" height="26" rx="3" fill="#2a5fa0" stroke={INK} strokeWidth="1.8" /><circle r="3" fill="#f2e6c6" /></g>
      <g transform={`translate(${hole.cup[0]} ${-hole.cup[1]})`}>
        <circle r={mat} fill="#f2e6c6" stroke={INK} strokeWidth="1.8" /><circle r={mat - 5} fill="none" stroke="#c4222e" strokeWidth="2.4" />
        <circle r={cup} fill={INK} /><circle r={cup} fill="none" stroke="#b98a3a" strokeWidth="2.4" />
        <path d="M0,0V-52" stroke={INK} strokeWidth="3.4" /><path d="M1,-52L27,-43L1,-34Z" fill="#c4222e" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      {hole.walls.map(([a, b, c, d]) => (
        <g key={`${a},${b},${c}`} strokeLinecap="round">
          <path d={`M${a + 3},${-b + 5}L${c + 3},${-d + 5}`} stroke="rgba(0,0,0,.35)" strokeWidth="13" />
          {[[INK, 13], [plank, 9], [stripe, 2.4]].map(([s, w]) => <path key={w} d={`M${a},${-b}L${c},${-d}`} stroke={s} strokeWidth={w} />)}
        </g>
      ))}
      {track && <path d={track.map(([x, y], i) => `${!i || pipe.includes(i - 1) ? 'M' : 'L'}${x},${-y}`).join('')} fill="none" stroke="#fff" strokeWidth="2.6" strokeDasharray="2 7" strokeLinecap="round" opacity=".85" />}
      {dog && <g className="pub-glide" style={{ transform: `translate(${dog[0]}px, ${-dog[1]}px)` }}><SleepingDog /></g>}
      {goose && <g className="pub-glide" style={{ transform: `translate(${goose[0]}px, ${-goose[1]}px)` }}><Goose left={goose[0] > 0} /></g>}
      {balls.map((b) => (
        <g key={b.i} opacity={b.quiet ? 0.55 : 1} transform={`translate(${b.at[0]} ${-b.at[1]})`}>
          <ellipse cx="2" cy="3" rx="8" ry="6" fill="rgba(0,0,0,.35)" /><circle r="7.5" fill="#fff" stroke={COLOURS[b.i]} strokeWidth="3.4" /><circle r="9.3" fill="none" stroke={INK} strokeWidth="1.2" />
        </g>
      ))}
    </g>
  )
}

// Something along a path, slowing down like a ball or `steady` like a dog. Its
// child gets the place and { leg, left, done }: how many points it has passed,
// whether it faces left, and whether it is there. Remount it (with a key) for another go.
export function Rolling({ path, ms, steady, children }) {
  const [{ ball, ...how }, setBall] = useState({ ball: path[0], leg: 0, left: path[1]?.[0] < path[0][0], done: false })
  const from = useRef(null)
  useEffect(() => {
    const lens = lengths(path), all = lens.reduce((a, b) => a + b, 0)
    let raf = 0
    const step = (t) => {
      from.current ??= t
      const u = Math.min(1, (t - from.current) / ms)
      let go = (steady ? u : 1 - (1 - u) ** 2) * all, i = 0
      while (i < lens.length - 1 && go > lens[i]) go -= lens[i++]
      const k = lens[i] ? Math.min(1, go / lens[i]) : 1, a = path[i], b = path[i + 1] ?? a
      setBall({ ball: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], leg: i, left: b[0] < a[0], done: u >= 1 })
      if (u < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  // The path is worked out anew on every drawing, but it is the same one until a remount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms])
  return children(ball, how)
}
