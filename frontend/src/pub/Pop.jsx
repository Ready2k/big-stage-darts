// A word and a few bits that burst out where a dart did something.
import { useEffect, useState } from 'react'
import { step } from '../gameInfo'
import { INK, spot } from './geometry'

const GOLD = '#f0c33c', BEER = '#dd9a2b', WOOD = '#a8703d', WOOL = '#fbf6e8', RED = '#e8483c', BLUE = '#8fc7e8', CREAM = '#f2e6c6'
const UNDER = { [-2]: 'Eagle!', [-1]: 'Birdie!', 0: 'Par!' }
const middle = (posts) => { const p = posts.filter(Boolean); return p.length ? [0, 1].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length) : [0, 0] }

// [word, colour, colour of the bits, where], or null.
function popFor({ mode, moment: m }) {
  const there = m.n && m.n !== 25 ? spot(m.n, 92) : [0, 0]
  switch (mode) {
    case 'Crazy Golf': {
      const at = m.path?.at(-1) ?? [0, 0]
      if (m.end === 'in') return [m.strokes === 1 ? 'Hole in one!' : UNDER[Math.max(-2, m.under)] ?? 'In!', GOLD, GOLD, at]
      return { mat: ['Tap-in!', CREAM, WOOL, at], beer: ['Splash!', BEER, BEER, at], miss: ['Off the table!', RED, null, at], sand: ['Pfff!', CREAM, '#d9ae62', at], goose: ['HONK!', '#f0a93a', WOOL, at], rest: m.path?.length > 2 && !m.pipe ? ['Boing!', CREAM, WOOD, m.path[1]] : null }[m.end]
    }
    case 'The Cellar Job': return m.squawk ? ['SQUAWK!', RED, RED, there] : { hot: ['Hot!', RED, RED, there], warm: ['Warm', BEER, null, there], cold: ['Brrr!', BLUE, WOOL, there], clang: ['CLANG!', RED, GOLD, there], hush: ['Shhh…', CREAM, null, there] }[m.end]
    case 'Barrel Hunt': return { smashed: ['SMASH!', BEER, BEER, there], cracked: ['Crack!', CREAM, WOOD, there], patched: ['Mended!', GOLD, null, there], own: ['Oops! Yours', RED, WOOD, there], clink: ['Clink!', GOLD, null, there], drip: ['Drip, drip…', BLUE, BLUE, there], dry: ['Empty', CREAM, null, there], bull: ['Roll one!', GOLD, GOLD, there], miss: ['Squeak!', CREAM, null, there] }[m.end]
    case 'Hot Potato': return { bang: ['BANG!', RED, null, [0, 0]], passed: ['Gone!', GOLD, null, there], lobbed: ['Catch!', GOLD, WOOD, there], cooled: ['Phew…', BLUE, BLUE, [0, 40]], held: ['Hot! Hot!', RED, null, there], dropped: ['Oops!', RED, null, there] }[m.end]
    case 'Splat the Rat': return { splat: [`SPLAT! ${m.points > 0 ? `+${m.points}` : ''}`, m.trick ? GOLD : RED, RED, there], king: [`The king! +${m.points}`, GOLD, GOLD, there], cat: ['MIAOW!', BEER, null, there], miss: ['Squeak!', CREAM, null, there] }[m.end]
    case 'Tug of War': return { heave: ['HEAVE!', GOLD, GOLD, there], pull: [`Pull ${m.pull}!`, WOOL, null, there], slip: ['Whoops!', RED, WOOD, there], burn: ['Rope burn', CREAM, null, there] }[m.end]
    case 'Shove a Pint': return m.tally ? ['Time!', GOLD, null, m.mat] : { crash: ['CRASH!', RED, BEER, m.at], shoved: ['Clonk!', CREAM, BEER, m.at], 'bang-on': ['5!', GOLD, GOLD, m.at], on: [`+${m.worth}`, WOOL, null, m.at], miss: ['CRASH!', RED, BEER, [0, 0]] }[m.end]
    default: {
      if (m.stolen) return ['HONK!', '#f0a93a', WOOL, m.stolen.from]
      const at = middle(m.posts ?? [])
      if (m.end === 'post') return m.ran ? ['Baa!', WOOL, null, m.posts.at(-1)] : null
      return { pen: [`+${m.points}${m.times > 1 ? `, ×${m.times}!` : ''}`, GOLD, WOOL, at], ram: ['CRASH!', RED, WOOD, at], empty: ['Nobody in!', CREAM, null, at], gap: ['A gap!', CREAM, null, at], gone: ['Over the hedge!', RED, null, at] }[m.end]
    }
  }
}

const LASTS = 1900
const BITS = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6 + (i % 3) * 0.2, r = 44 + (i % 4) * 13; return [Math.cos(a) * r, Math.sin(a) * r] })

// `held` while the dart is still being acted out: the word waits for it.
export default function Pop({ game, held }) {
  const [seen, setSeen] = useState(step(game))
  const [pop, setPop] = useState(null)
  if (!held && step(game) !== seen) {
    const what = step(game) > seen && game.moment.end ? popFor(game) : null
    setSeen(step(game))
    setPop(what && { what, id: step(game) })
  }
  useEffect(() => {
    if (!pop) return undefined
    const timer = setTimeout(() => setPop(null), LASTS)
    return () => clearTimeout(timer)
  }, [pop])
  if (!pop) return null
  const [word, colour, bits, [x, y]] = pop.what, long = word.length > 9
  // Kept off the edge, where half of a word would be cut off.
  const far = long ? 90 : 135, px = Math.max(-far, Math.min(far, x)), py = Math.max(-150, Math.min(150, -y))
  return (
    <g key={pop.id} pointerEvents="none" aria-hidden="true">
      {bits && <g transform={`translate(${x} ${-y})`}>{BITS.map(([dx, dy], i) => <rect key={i} x="-4" y="-4" width={i % 2 ? 9 : 6} height={i % 2 ? 5 : 8} rx="2" fill={bits} stroke={INK} strokeWidth="1.2" className="pub-bit" style={{ '--x': `${dx}px`, '--y': `${dy}px` }} />)}</g>}
      <g transform={`translate(${px} ${py})`}><text className="pub-word" textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize={long ? 34 : 44} fill={colour} stroke={INK} strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">{word}</text></g>
    </g>
  )
}
