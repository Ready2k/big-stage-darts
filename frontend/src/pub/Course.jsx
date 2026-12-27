// Crazy Golf: a hole laid out on the dartboard.
import { useEffect, useRef, useState } from 'react'
import { COLOURS, INK, SEGMENTS, lengths, wedgeOf } from './geometry'
import { GREENS } from './skins'

export const MiniGreen = () => <><circle r="172" fill={GREENS[0]} stroke="#6d4326" strokeWidth="4" />{SEGMENTS.map((n, i) => i % 2 === 1 && <path key={n} d={wedgeOf(n)} fill={GREENS[1]} />)}</>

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

// `balls` is a list of { at, i, quiet }: whose ball lies where. `size` is the cup
// of whoever throws, as [how close drops, the mat]. No `dog` while it runs about. `track` is a rolled path.
export function Course({ hole, size, dog, balls = [], track }) {
  const [cup, mat] = size
  return (
    <g pointerEvents="none">
      {hole.beer.map(([x, y, r]) => <SpilledPint key={x + ',' + y} x={x} y={y} r={r} />)}
      <g transform={`translate(${hole.tee[0]} ${-hole.tee[1]})`}><rect x="-13" y="-13" width="26" height="26" rx="3" fill="#2a5fa0" stroke={INK} strokeWidth="1.8" /><circle r="3" fill="#f2e6c6" /></g>
      <g transform={`translate(${hole.cup[0]} ${-hole.cup[1]})`}>
        <circle r={mat} fill="#f2e6c6" stroke={INK} strokeWidth="1.8" /><circle r={mat - 5} fill="none" stroke="#c4222e" strokeWidth="2.4" />
        <circle r={cup} fill={INK} /><circle r={cup} fill="none" stroke="#b98a3a" strokeWidth="2.4" />
        <path d="M0,0V-52" stroke={INK} strokeWidth="3.4" /><path d="M1,-52L27,-43L1,-34Z" fill="#c4222e" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      {hole.walls.map(([a, b, c, d]) => (
        <g key={`${a},${b},${c}`} strokeLinecap="round">
          <path d={`M${a + 3},${-b + 5}L${c + 3},${-d + 5}`} stroke="rgba(0,0,0,.35)" strokeWidth="13" />
          {[[INK, 13], ['#8a5a33', 9], ['#d9b25e', 2.4]].map(([s, w]) => <path key={w} d={`M${a},${-b}L${c},${-d}`} stroke={s} strokeWidth={w} />)}
        </g>
      ))}
      {track && <path d={'M' + track.map(([x, y]) => `${x},${-y}`).join('L')} fill="none" stroke="#fff" strokeWidth="2.6" strokeDasharray="2 7" strokeLinecap="round" opacity=".85" />}
      {dog && <g className="pub-glide" style={{ transform: `translate(${dog[0]}px, ${-dog[1]}px)` }}><SleepingDog /></g>}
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
