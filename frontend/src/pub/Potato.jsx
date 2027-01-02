// Hot Potato: the potato itself, and the mess it makes.
import { INK } from './geometry'

const line = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }
const SKINS = ['#c99a5f', '#d98a45', '#e2652f', '#e23d24']

// `warm` runs from 0, just out of the oven, to 3.
export function Potato({ warm = 0 }) {
  return (
    <g {...line}>
      {warm > 1 && <g className="pub-flame" style={{ transformOrigin: '0px 14px' }}><path d="M-24,14C-36,-6 -20,-14 -22,-32C-10,-28 -8,-18 -3,-38C8,-30 8,-18 16,-28C18,-12 34,-6 24,14Z" fill="#f0a93a" /></g>}
      <g className={warm > 1 ? 'pub-shiver' : undefined}>
        <path d="M-23,2C-25,-12 -14,-19 -2,-17C12,-20 25,-10 23,4C22,16 10,18 -2,17C-14,19 -22,14 -23,2Z" fill={SKINS[warm]} />
        <path d="M-15,-9l3,1M14,-10l-2,2M17,7l-3,-1M-17,8l3,-1" strokeWidth="1.6" />
        <circle cx="-7" cy="-3" r="4.6" fill="#fff" /><circle cx="7" cy="-3" r="4.6" fill="#fff" /><circle cx="-6" cy="-2" r="1.8" fill={INK} stroke="none" /><circle cx="6" cy="-2" r="1.8" fill={INK} stroke="none" />
        {warm > 1 ? <><path d="M-12,-10l8,3M12,-10l-8,3" /><path d="M-7,9q7,-7 14,0z" fill="#5b1420" /></> : warm ? <path d="M-5,8q5,-4 10,0" fill="none" /> : <path d="M-5,6q5,5 10,0" fill="none" />}
      </g>
      {warm < 2 && <path d="M-10,-22q-4,-5 0,-9t0,-9M8,-22q-4,-5 0,-9t0,-9" fill="none" stroke="#f2e6c6" strokeWidth="2.4" opacity=".7" className="pub-zzz" />}
    </g>
  )
}

const star = (points, out, inn) => Array.from({ length: points * 2 }, (_, i) => { const a = (i * Math.PI) / points, r = i % 2 ? inn : out * (i % 4 ? 0.86 : 1); return `${(Math.sin(a) * r).toFixed(1)},${(-Math.cos(a) * r).toFixed(1)}` }).join('L')
const BLOBS = [[-88, -60, 17], [70, -84, 20], [104, 22, 14], [58, 92, 22], [-46, 104, 16], [-112, 30, 19], [6, -118, 13]]
export const Bang = () => (
  <g className="animate-pop" pointerEvents="none">
    <path d={`M${star(13, 118, 70)}Z`} fill="#e23d24" stroke={INK} strokeWidth="4" strokeLinejoin="round" /><path d={`M${star(11, 84, 48)}Z`} fill="#f0c33c" />
    {BLOBS.map(([x, y, r]) => <path key={x} transform={`translate(${x} ${y}) scale(${r / 20})`} d="M-20,2C-22,-14 -8,-12 -4,-20C6,-22 8,-10 18,-10C26,0 12,6 14,16C2,24 -4,12 -14,16C-22,14 -18,8 -20,2Z" fill="#f6e2a0" stroke={INK} strokeWidth="2.4" />)}
  </g>
)

// `act` is from useAct(): only a bang has one.
export const PotatoScene = ({ game, act }) => (act ? act.stage ? <Bang /> : <g transform="scale(1.25)"><Potato warm={3} /></g>
  : <g pointerEvents="none" transform="scale(.95)"><Potato warm={game.table.warm} /></g>)
