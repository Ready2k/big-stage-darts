// Woolly Jumpers: the dartboard is a field, and three darts are the fence.
import { Num } from './dial'
import { INK, SEGMENTS, runLength, wedgeOf } from './geometry'
import { Duck, Goose } from './Birds'
import { groundOf } from './skins'

export const MiniField = ({ land }) => <><circle r="172" fill={groundOf(land).ground[0]} stroke={groundOf(land).rim} strokeWidth="4" />{SEGMENTS.map((n, i) => i % 2 === 1 && <path key={n} d={wedgeOf(n)} fill={groundOf(land).ground[1]} />)}<circle r="15.9" fill="#5b93b8" /></>

const FLEECE = 'M-13,1C-17,-4 -12,-11 -7,-9C-6,-14 2,-15 4,-10C9,-13 15,-8 12,-3C16,1 12,8 7,7C5,12 -3,12 -5,8C-10,10 -15,6 -13,1Z'
export function Sheep({ kind, happy }) {
  const wool = { white: '#fbf6e8', black: '#3a3636', ram: '#d8c7a0' }[kind], face = kind === 'white' ? '#3a3230' : kind === 'black' ? '#1d1a1a' : '#7b5a3c'
  return (
    <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="13" rx="13" ry="4" fill="rgba(0,0,0,.25)" stroke="none" />
      <path d="M-6,7V14M-1,8V15M5,8V15M9,6V13" strokeWidth="2.6" />
      <path d={FLEECE} fill={wool} />
      <g transform="translate(12 -5)">
        <path d="M-5,-5C-3,-9 5,-8 6,-2C7,4 4,8 1,8C-3,8 -6,1 -5,-5Z" fill={face} />
        {kind === 'ram' ? <><path d="M-3,-6C-12,-12 -14,2 -6,2C-2,2 -3,-3 -6,-3" fill="none" strokeWidth="5" /><path d="M-3,-6C-12,-12 -14,2 -6,2C-2,2 -3,-3 -6,-3" fill="none" stroke="#efe0b4" strokeWidth="2.4" /></>
          : <path d="M-5,-4C-10,-6 -11,-1 -7,0" fill={face} />}
        {happy ? <path d="M0,-2q1.6,-2 3,0" fill="none" stroke="#fff" /> : <><circle cx="1.5" cy="-2" r="1.9" fill="#fff" strokeWidth=".6" /><circle cx="2" cy="-1.8" r=".7" fill={INK} stroke="none" /></>}
      </g>
    </g>
  )
}

// Where the sheepdog can run, while somebody picks: from anywhere, or from `first`.
export const RunMarks = ({ first, reach }) => (
  <g pointerEvents="none">
    {SEGMENTS.map((n) => {
      const fill = n === first ? 'rgba(242,230,198,.85)' : first === null || runLength(first, n) <= reach ? 'rgba(242,230,198,.28)' : 'rgba(10,20,8,.5)'
      return <path key={n} d={wedgeOf(n, 107, 170)} fill={fill} stroke="rgba(30,60,20,.5)" />
    })}
  </g>
)
export const FieldNumbers = () => <g pointerEvents="none" stroke="#21401b" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">{SEGMENTS.map((n) => <Num key={n} n={n} r={154} size={24} fill="#f2e6c6" />)}</g>

const Post = ({ at: [x, y] }) => <path d={`M${x},${-y + 3}v-17`} stroke={INK} strokeWidth="8" strokeLinecap="round" />
const Rail = ({ from, to }) => [4, -5].map((up) => (
  <g key={up} strokeLinecap="round"><path d={`M${from[0]},${-from[1] - 7 + up}L${to[0]},${-to[1] - 7 + up}`} stroke={INK} strokeWidth="5.4" /><path d={`M${from[0]},${-from[1] - 7 + up}L${to[0]},${-to[1] - 7 + up}`} stroke="#c99a5f" strokeWidth="2.8" /></g>
))

const Mud = ({ at: [x, y, r] }) => (
  <g transform={`translate(${x} ${-y}) scale(${r / 30})`}>
    <path d="M-30,2C-35,-12 -20,-20 -10,-25C4,-33 16,-22 25,-15C36,-4 27,12 19,21C6,32 -8,25 -19,21C-28,17 -28,10 -30,2Z" fill="#6b4a2b" stroke={INK} strokeWidth="1.6" />
    <path d="M-20,0C-20,-10 -8,-16 2,-17C14,-15 20,-6 17,4C10,16 -6,16 -14,12C-19,9 -20,5 -20,0Z" fill="#7d5836" /><path d="M-9,-6q5,-4 10,0M-2,6q6,-4 11,0" fill="none" stroke="#4e341c" strokeWidth="2.4" strokeLinecap="round" />
  </g>
)
const Pond = ({ at: [x, y, r] }) => (
  <g transform={`translate(${x} ${-y})`}>
    <circle r={r} fill="#c9b27a" stroke={INK} strokeWidth="1.8" /><circle r={r - 5} fill="#4b9cc4" /><path d="M-20,-6q6,-6 12,0t12,0t12,0M-14,10q6,-6 12,0t12,0" fill="none" stroke="#bfe6f2" strokeWidth="2.4" strokeLinecap="round" />
    {[-0.7, 0.4, 2.4].map((a) => <path key={a} d={`M${Math.cos(a) * r},${Math.sin(a) * r}l-3,-13M${Math.cos(a) * r},${Math.sin(a) * r}l3,-16`} stroke="#3f7a42" strokeWidth="3" strokeLinecap="round" />)}
  </g>
)
const FLAKES = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, d = 34 + ((i * 47) % 120); return [Math.cos(a) * d, Math.sin(a) * d] })
// What lies in the field, under everything else.
export const Land = ({ table: { land, mud = [], pond } }) => (
  <g pointerEvents="none">
    {mud.map((m) => <Mud key={m.join()} at={m} />)}{pond && <Pond at={pond} />}
    {land === 'snow' && FLAKES.map(([x, y], i) => <path key={i} d={`M${x - 5},${y}q5,-5 10,0`} fill="none" stroke="#b4cbd6" strokeWidth="2" strokeLinecap="round" />)}
  </g>
)

// `posts` may hold a null: a dart over the hedge. `caught` are the ids in the pen,
// `down` is true when the ram has been at the fence.
export function Field({ sheep, posts = [], caught = [], down, stolen }) {
  const real = posts.filter(Boolean), closed = posts.length === 3 && real.length === 3
  const pairs = real.slice(1).map((q, i) => [real[i], q]).concat(closed ? [[real[2], real[0]]] : [])
  return (
    <g pointerEvents="none">
      {closed && <path d={`M${real.map(([x, y]) => `${x},${-y}`).join('L')}Z`} fill={down ? 'rgba(196,34,46,.28)' : 'rgba(242,230,198,.4)'} />}
      {!down && pairs.map(([a, b], i) => <Rail key={i} from={a} to={b} />)}
      {stolen && <path d={`M${stolen.from[0]},${-stolen.from[1]}L${stolen.to[0]},${-stolen.to[1]}`} stroke="#e58a22" strokeWidth="3" strokeDasharray="3 7" strokeLinecap="round" />}
      {real.map((q) => <Post key={q.join()} at={q} />)}
      {[...sheep].sort((a, b) => a.id - b.id).map((s) => (
        <g key={s.id} className="pub-run" style={{ transform: `translate(${s.x}px, ${-s.y}px)` }}>
          <g transform={s.id % 2 ? 'scale(-1 1)' : undefined}><g className={caught.includes(s.id) ? 'pub-hop' : ''}>{s.kind === 'goose' ? <Goose honk={stolen?.id === s.id} /> : s.kind === 'duck' ? <Duck /> : <Sheep kind={s.kind} happy={caught.includes(s.id)} />}</g></g>
        </g>
      ))}
    </g>
  )
}

const WORTH = [['white', '1 point'], ['black', '3 points'], ['ram', 'Breaks the fence'], ['duck', '2 points'], ['goose', '5 points, but steals posts']]
const PENS = [[34, 'Tight pen: three times'], [48, 'Snug pen: twice'], [66, 'Anything bigger: once']]
export function FieldKey({ pens, sheep }) {
  const here = WORTH.filter(([kind]) => ['white', 'black', 'ram'].includes(kind) || sheep.some((s) => s.kind === kind))
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-4 gap-y-3">
      <ul className="flex flex-col gap-1">{here.map(([kind, text]) => <li key={kind} className="flex items-center gap-2"><svg viewBox="-24 -20 48 38" aria-hidden="true" className="w-10 h-8 shrink-0">{kind === 'duck' ? <Duck /> : kind === 'goose' ? <g transform="scale(.7) translate(0 4)"><Goose /></g> : <Sheep kind={kind} />}</svg>{text}</li>)}</ul>
      <ul className="flex flex-col gap-1">{PENS.map(([size, text], i) => (
        <li key={text} className="flex items-center gap-2"><svg viewBox="-35 -32 70 56" aria-hidden="true" className="w-10 h-8 shrink-0"><path d={`M0,${-size * 0.45}L${size * 0.48},${size * 0.34}H${-size * 0.48}Z`} fill="rgba(242,230,198,.3)" stroke="#c99a5f" strokeWidth="4" strokeLinejoin="round" /></svg>
          <span>{text}{pens[i] && <span className="text-mute block text-sm leading-tight">Fence up to {pens[i][0] / 10} cm</span>}</span></li>
      ))}</ul>
    </div>
  )
}
