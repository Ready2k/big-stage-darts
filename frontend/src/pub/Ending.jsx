// The last scene of a party game: cracking the safe, or everybody running from the
// landlord, after the dog, from the barrels or with the sheep. The main screen and
// phones play the same one at about the same time.
import { useEffect, useEffectEvent, useState } from 'react'
import Caricature from '../art/Caricature'
import { getAvatar } from '../config/avatars'
import { Barrel } from './Barrels'
import { Potato } from './Potato'
import { Rat } from './Rats'
import { Chaser } from './Sleepers'
import { RunningDog } from './Dog'
import { Sheep } from './Field'
import { COLOURS, INK } from './geometry'

const ink = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: 'round', strokeLinecap: 'round' }

const Trophy = () => <g {...ink} strokeWidth="2"><path d="M-9,-14H9C9,0 6,6 0,7C-6,6 -9,0 -9,-14ZM-9,-11C-17,-12 -16,-1 -7,-1M9,-11C17,-12 16,-1 7,-1" fill="#f0c33c" /><path d="M-2,7h4v5h5v4h-14v-4h5z" fill="#f0c33c" /></g>
const DogAndTrophy = () => <svg viewBox="-34 -30 84 56" aria-hidden="true" className="h-full w-auto overflow-visible"><RunningDog /><g className="pub-bound" ><g transform="translate(42 -9) rotate(68)"><Trophy /></g></g></svg>
const Ewe = ({ kind }) => <svg viewBox="-22 -20 46 38" aria-hidden="true" className="h-full w-auto overflow-visible"><Sheep kind={kind} /></svg>
const RollingBarrel = ({ colour }) => <svg viewBox="-24 -24 48 48" aria-hidden="true" className="h-full w-auto overflow-visible"><g className="pub-tumble"><Barrel state="whole" colour={colour} /></g></svg>

// ── what goes by behind them, 800 wide and drawn twice ──
const House = ({ x, w, h, wall, lit }) => (
  <g transform={`translate(${x} 0)`}><path d={`M0,300V${300 - h}L${w / 2},${262 - h}L${w},${300 - h}V300Z`} fill={wall} {...ink} />
    {[0.2, 0.62].map((u, i) => <rect key={u} x={w * u} y={325 - h} width={w * 0.2} height="38" fill={lit === i ? '#f6d27a' : '#1d2a3a'} {...ink} />)}<path d={`M${w * 0.4},300v-52h${w * 0.2}v52z`} fill="#4a2e1c" {...ink} /></g>
)
const Street = () => (
  <>
    <House x="0" w="170" h="170" wall="#6b3f38" lit={1} /><House x="170" w="140" h="140" wall="#4f5b66" /><House x="450" w="180" h="150" wall="#6b3f38" lit={0} /><House x="630" w="170" h="185" wall="#59506a" lit={1} />
    <rect x="310" y="120" width="140" height="180" fill="#17553c" {...ink} /><rect x="322" y="135" width="116" height="30" rx="4" fill="#f2e6c6" {...ink} /><text x="380" y="158" textAnchor="middle" fontFamily="var(--font-score)" fontWeight="700" fontSize="22" fill={INK}>THE CELLAR</text>
    <path d="M360,300v-90h40v90z" fill="#f6d27a" {...ink} /><rect x="322" y="182" width="28" height="60" fill="#f6d27a" {...ink} /><rect x="410" y="182" width="28" height="60" fill="#f6d27a" {...ink} />
  </>
)
const Meadow = ({ flags }) => (
  <>
    <path d="M0,220C120,140 260,150 400,215C540,150 660,150 800,220V300H0Z" fill="#3f7a42" /><path d="M0,220C120,140 260,150 400,215C540,150 660,150 800,220" fill="none" {...ink} />
    {[60, 210, 480, 700].map((x, i) => <g key={x} transform={`translate(${x} ${286 - (i % 2) * 12})`} {...ink}><path d="M0,14V-30" strokeWidth="12" /><path d="M-34,-24C-46,-56 -20,-84 2,-80C30,-84 46,-52 32,-26C16,-14 -18,-12 -34,-24Z" fill="#2c6136" /></g>)}
    {flags ? [330, 600].map((x) => <g key={x} {...ink}><path d={`M${x},300V200`} strokeWidth="6" /><path d={`M${x},200L${x + 44},216L${x},232Z`} fill="#c4222e" /></g>)
      : [0, 100, 200, 300, 400, 500, 600, 700].map((x) => <g key={x} {...ink}><path d={`M${x + 20},300V262M${x},276H${x + 100}M${x},290H${x + 100}`} stroke="#c99a5f" strokeWidth="6" fill="none" /></g>)}
  </>
)
const Vaults = () => [0, 200, 400, 600].map((x, i) => (
  <g key={x}><rect x={x} y="0" width="200" height="300" fill="#4b433d" /><path d={`M${x + 24},300V130a76,76 0 0 1 152,0V300Z`} fill="#2a2522" {...ink} />
    <g transform={`translate(${x + 100} 262) scale(2)`}>{i % 2 ? <Barrel state="whole" colour={COLOURS[i]} /> : <><g transform="translate(-20 0)"><Barrel state="whole" colour={COLOURS[i]} /></g><g transform="translate(20 0)"><Barrel state="cracked" colour={COLOURS[i + 1]} /></g></>}</g></g>
))
const Deck = () => [0, 400].map((x) => (
  <g key={x}><path d={`M${x},212q25,-16 50,0t50,0t50,0t50,0t50,0t50,0t50,0t50,0V300H${x}Z`} fill="#2f7fa8" {...ink} /><path d={`M${x + 200},300V-40`} {...ink} strokeWidth="18" /><path d={`M${x + 200},300V-40`} stroke="#8a5a33" strokeWidth="11" />
    <path d={`M${x + 90},0C${x + 160},30 ${x + 250},30 ${x + 320},0L${x + 306},140C${x + 250},168 ${x + 150},168 ${x + 100},140Z`} fill="#f2e6c6" {...ink} /><circle cx={x + 205} cy="78" r="20" fill={INK} /><circle cx={x + 198} cy="75" r="5" fill="#f2e6c6" /><circle cx={x + 212} cy="75" r="5" fill="#f2e6c6" />
    {[20, 100, 300, 380].map((q) => <path key={q} d={`M${x + q},300V250`} stroke="#8a5a33" strokeWidth="9" />)}<path d={`M${x},252H${x + 400}`} stroke="#8a5a33" strokeWidth="10" /></g>
))
const Desert = () => (
  <>
    {[[20, 250], [330, 330], [590, 200]].map(([x, w]) => <g key={x} {...ink}><path d={`M${x},300L${x + w / 2},${300 - w * 0.62}L${x + w},300Z`} fill="#d9ae62" /><path d={`M${x + w / 2},${300 - w * 0.62}L${x + w},300H${x + w * 0.62}Z`} fill="#a87a34" /></g>)}
    {[290, 700].map((x) => <g key={x} {...ink} transform={`translate(${x} 300)`}><path d="M0,0V-96M0,-30H-24V-60M0,-44H22V-74" fill="none" strokeWidth="21" /><path d="M0,0V-96M0,-30H-24V-60M0,-44H22V-74" fill="none" stroke="#3f8a4c" strokeWidth="14" /></g>)}
  </>
)
const Cave = () => [0, 200, 400, 600].map((x, i) => (
  <g key={x} {...ink}><path d={`M${x},-60H${x + 200}V40L${x + 170},${110 - (i % 2) * 40}L${x + 140},20L${x + 95},${70 + (i % 2) * 50}L${x + 60},16L${x + 28},84Z`} fill="#2c2731" /><path d={`M${x},300L${x + 40},230L${x + 74},300Z`} fill="#3c3543" />
    <path d={`M${x + 80},300C${x + 96},252 ${x + 150},244 ${x + 188},300Z`} fill="#e0bd62" />{[100, 128, 156].map((q) => <ellipse key={q} cx={x + q} cy={284 - (q % 3) * 6} rx="10" ry="5" fill="#f0c33c" strokeWidth="2" />)}</g>
))
const Taproom = () => [0, 400].map((x) => (
  <g key={x} {...ink}><rect x={x} y="0" width="400" height="300" fill="#6b3f38" strokeWidth="0" stroke="none" /><path d={`M${x},90H${x + 400}M${x},180H${x + 400}`} stroke="#4a2e1c" strokeWidth="12" />
    {[24, 74, 124, 224, 274, 324, 370].map((q, i) => <path key={q} d={`M${x + q},84V${52 - (i % 3) * 6}q0,-8 4,-10V26h10v16q4,2 4,10V84Z`} fill={['#2c7a4a', '#d98a45', '#a9c7cf'][i % 3]} strokeWidth="2.6" />)}{[40, 100, 160, 240, 300, 350].map((q) => <path key={q} d={`M${x + q},174v-32h24v32z`} fill="#dd9a2b" strokeWidth="2.6" />)}
    <rect x={x} y="226" width="400" height="74" fill="#8a5a33" /></g>
))
const Flood = () => (
  <svg viewBox="0 0 220 240" aria-hidden="true" className="h-full w-auto overflow-visible"><path d="M-160,240V90C-90,30 -20,4 60,14C130,20 190,60 206,120C186,102 160,104 150,124C176,150 196,196 220,240Z" fill="#6b4728" {...ink} /><path d="M-60,120C0,70 70,60 120,90M-80,180C0,140 90,140 150,180" fill="none" stroke="#8a5f38" strokeWidth="9" strokeLinecap="round" />
    {[[180, 40, 11], [212, 78, 8], [150, 6, 8]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#6b4728" {...ink} />)}</svg>
)
const FlyingPotato = () => <svg viewBox="-30 -42 60 62" aria-hidden="true" className="h-full w-auto overflow-visible"><Potato warm={3} /></svg>
const BigRat = ({ kind }) => <svg viewBox="-28 -30 56 46" aria-hidden="true" className="h-full w-auto overflow-visible"><Rat kind={kind} /></svg>
const SlidingPint = ({ colour }) => (
  <svg viewBox="-22 -34 48 60" aria-hidden="true" className="h-full w-auto overflow-visible"><g {...ink} strokeWidth="2"><path d="M12,-14C28,-16 28,12 11,10" fill="none" strokeWidth="8" /><path d="M12,-14C28,-16 28,12 11,10" fill="none" stroke="#dff0ee" strokeWidth="4" /><path d="M-15,-22H15L12,22H-12Z" fill="#dd9a2b" /><path d="M-13,6H13L12,14H-12Z" fill={colour} /><path d="M-18,-20C-20,-32 -6,-32 -2,-28C4,-36 20,-32 17,-20C14,-12 8,-20 2,-16C-6,-10 -14,-12 -18,-20Z" fill="#fff6dc" /></g></svg>
)
const PLACES = { landlord: ['#131c33', '#4b5058', Street], dog: ['#7fb8d8', '#2f8a57', () => <Meadow flags />], barrels: ['#4b433d', '#6b625a', Vaults], potato: ['#131c33', '#4b5058', Street], rats: ['#131c33', '#4b5058', Street], mud: ['#7fb8d8', '#6b4728', () => <Meadow flags />], pints: ['#6b3f38', '#4a2e1c', Taproom],
  ship: ['#8cc3e0', '#8a5a33', Deck], tomb: ['#f0c98a', '#d9ae62', Desert], cave: ['#57505d', '#4b4550', Cave], sheep: ['#8cc3e0', '#6fa651', Meadow] }

function Chase({ cast, looks, beat }) {
  const { kind, runners, stay, rider, place } = cast
  const [sky, ground, Behind] = PLACES[place] ?? PLACES[kind]
  const n = runners.length
  // Everybody's place across the screen, from the back of the race to the front.
  const from = kind === 'dog' ? 14 : 48, to = kind === 'sheep' ? 62 : kind === 'dog' ? 52 : 86
  const spot = (i) => (n === 1 ? (from + to) / 2 : from + ((to - from) * i) / (n - 1))
  const at = (x, lane, size, key, child, how = 'pub-jog') => (
    <div key={key} className="absolute -translate-x-1/2" style={{ left: `${x}%`, bottom: `${lane}%`, height: `calc(var(--tall) * ${size})`, zIndex: 20 - Math.round(lane) }}>
      <div className={`h-full ${how}`} style={{ animationDelay: `${-(x % 7) * 0.06}s` }}>{child}</div>
    </div>
  )
  const player = (i, pose) => <Caricature look={looks[i]} pose={pose} className="h-full w-auto max-w-none" />
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: sky, '--tall': `min(46cqh, ${n > 2 ? 48 : 58}cqw)` }}>
      {['landlord', 'potato', 'rats'].includes(kind) && Behind === Street && <div className="absolute right-[12%] top-[24%] w-[min(14cqw,16cqh)] aspect-square rounded-full bg-[#f2e6c6]" />}
      <div className="absolute inset-x-0 bottom-0 h-[34%]" style={{ background: ground, borderTop: `4px solid ${INK}` }} />
      <div className="absolute left-0 bottom-[33%] h-[max(38%,30cqw)] w-max flex pub-scroll">
        {[0, 1, 2, 3].map((i) => <svg key={i} viewBox="0 0 800 300" aria-hidden="true" className="h-full w-auto shrink-0 overflow-visible"><Behind /></svg>)}
      </div>
      <div className={`absolute inset-0 pub-run-off ${beat < 3 ? 'pub-run-on' : 'pub-gone'}`}>
        {kind === 'landlord' && at(13, 10, 1.15, 'landlord', <div className="h-full pub-surge"><Chaser place={place} /></div>)}
        {kind === 'dog' && at(77, 12, 0.5, 'dog', <DogAndTrophy />, 'pub-surge')}
        {kind === 'barrels' && [6, 24].map((x, k) => at(x, k ? 22 : 7, 0.55, `b${k}`, <RollingBarrel colour={COLOURS[k + 2]} />, 'pub-surge'))}
        {kind === 'potato' && at(17, 9, 0.95, 'potato', <FlyingPotato />, 'pub-surge')}
        {kind === 'mud' && at(6, 0, 1.25, 'mud', <Flood />, 'pub-surge')}
        {kind === 'rats' && [['fat', 5, 24], ['thin', 28, 26], ['fat', 34, 4]].map(([k, x, lane]) => at(x, lane, 0.4, `${k}${x}`, <BigRat kind={k} />))}
        {kind === 'pints' && [4, 30].map((x, k) => at(x, k ? 24 : 5, 0.45, `p${k}`, <SlidingPint colour={COLOURS[k + 2]} />, 'pub-surge'))}
        {rider !== undefined && at(18, 10, 1.4, 'rider', <div className="h-full flex flex-col items-center"><div className="h-[66%] -mb-[8%] z-10">{player(rider, 'celebrate')}</div><div className="h-[42%]">{kind === 'rats' ? <BigRat kind="king" /> : kind === 'pints' ? <SlidingPint colour={COLOURS[rider]} /> : <RollingBarrel colour={COLOURS[rider]} />}</div></div>, 'pub-surge')}
        {kind === 'sheep' && [['ram', 12, 9], ['white', 74, 24], ['black', 84, 8], ['white', 94, 20], ['white', 66, 5]].map(([k, x, lane]) => at(x, lane, k === 'ram' ? 0.5 : 0.36, `${k}${x}`, <Ewe kind={k} />))}
        {runners.map((i, k) => at(spot(k), stay.length ? 22 : k % 2 ? 19 : 8, 1, i, player(i, cast.runners.length > 1 && k === n - 1 && ['dog', 'sheep'].includes(kind) ? 'celebrate' : 'panic')))}
      </div>
      {/* Whoever got away with it, or caught somebody, watches from the side. */}
      {stay.map((i, k) => <div key={i} className="absolute z-30 pub-pop-up" style={{ height: 'min(34cqh, 44cqw)', bottom: '-6%', right: `${2 + k * (60 / Math.max(3, stay.length))}%` }}>{player(i, 'celebrate')}</div>)}
    </div>
  )
}

const TURNS = [0, 210, -75, 160, -200]      // where the dial stops for each number
const COINS = Array.from({ length: 26 }, (_, i) => [((i * 73) % 100) - 50, -90 - ((i * 37) % 80), (i % 9) * 0.09])

// The door, for each place: [frame, door, its edge].
const DOORS = { cellar: ['#59636a', '#7b868c', '#59636a'], ship: ['#4a2e1c', '#8b5d37', '#e0bd62'], tomb: ['#a87a34', '#d9ae62', '#2f7f86'], cave: ['#4b4550', '#e0bd62', '#a3541f'] }

function Crack({ cast, looks, beat }) {
  const [frame, door, edge] = DOORS[cast.place] ?? DOORS.cellar
  const { runners, stay, code } = cast, open = beat >= 6, clicked = Math.min(beat, 4)
  const [first, ...rest] = runners
  const figure = (i, pose, style, className = '') => <div key={i} className={`absolute bottom-[3%] h-[min(44cqh,62cqw)] ${className}`} style={style}><Caricature look={looks[i]} pose={pose} className="h-full w-auto max-w-none" /></div>
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#171310]">
      <div className="absolute inset-x-0 bottom-0 h-[20%] bg-[#4a3122]" style={{ borderTop: `4px solid ${INK}` }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 52%, rgba(246,210,122,.38), transparent 46cqmax)' }} />
      <svg viewBox="-170 -180 340 350" aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 bottom-[13%] h-[min(62cqh,96cqw)] overflow-visible">
        <g {...ink} strokeWidth="5">
          <path d="M-128,146h44v22h-44zM84,146h44v22h-44z" fill="#2c3338" /><rect x="-150" y="-150" width="300" height="300" rx="20" fill={frame} /><rect x="-124" y="-124" width="248" height="248" rx="10" fill="#15100c" />
          <path d="M-118,40H118" stroke="#6d4326" strokeWidth="9" />
          {[-88, -52, -16].map((x) => [0, 1, 2, 3].map((k) => <ellipse key={`${x}${k}`} cx={x} cy={32 - k * 11} rx="17" ry="7" fill="#e0bd62" strokeWidth="2.4" />))}
          <g strokeWidth="1.6"><g transform="translate(64 -4) scale(2.4)"><Trophy /></g>{[-84, -28, 28, 84].map((x, i) => <g key={x} transform={`translate(${x} 82) scale(1.7)`}><Barrel state="whole" colour={COLOURS[i]} /></g>)}</g>
        </g>
        <g className="pub-door" style={{ transform: open ? 'scaleX(-0.32) skewY(-9deg)' : 'none' }}>
          <g {...ink} strokeWidth="5">
            <rect x="-124" y="-124" width="248" height="248" rx="10" fill={door} /><rect x="-104" y="-104" width="208" height="208" rx="8" fill="none" stroke={edge} />
            {[-100, 100].map((x) => [-100, 100].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill="#a9b3b8" strokeWidth="2.6" />))}
            <path d="M-6,-86l6,12l6,-12z" fill="#c4222e" strokeWidth="2.6" />
            <g style={{ transform: `rotate(${TURNS[Math.min(4, beat + 1)] ?? 0}deg)`, transition: 'transform .75s cubic-bezier(.5,0,.2,1)' }}>
              <circle r="66" cy="0" fill="#20272b" />
              {Array.from({ length: 20 }, (_, i) => <path key={i} d="M0,-61V-50" transform={`rotate(${i * 18})`} stroke="#f2e6c6" strokeWidth={i % 5 ? 2.4 : 5} />)}
              <circle r="27" fill="#e0bd62" /><path d="M0,-24V-8" strokeWidth="7" />
            </g>
            <g style={{ transform: `translate(0, 94px) rotate(${beat >= 5 ? 90 : 0}deg)`, transition: 'transform .5s cubic-bezier(.3,1.6,.5,1)' }}><path d="M-34,0H34" strokeWidth="17" /><path d="M-34,0H34" stroke="#e0bd62" strokeWidth="9" /></g>
          </g>
        </g>
        {open && COINS.map(([x, y, wait], i) => <g key={i} className="pub-coin" style={{ '--x': `${x * 4.4}px`, '--y': `${y * 1.5}px`, animationDelay: `${wait}s` }}><circle r="10" fill="#f0c33c" {...ink} strokeWidth="2.6" /><path d="M0,-5V5" stroke="#b28c38" strokeWidth="3" /></g>)}
      </svg>
      <div className="absolute inset-x-0 top-[21cqh] flex justify-center gap-[2cqmin]">
        {code.map((n, i) => <b key={`${i}${i < clicked}`} className={`w-[min(17cqw,11cqh)] aspect-square grid place-items-center rounded-lg border-2 font-score text-[min(12cqw,8cqh)] leading-none ${i < clicked ? 'pub-slot bg-[#e0bd62] border-[#e0bd62] text-ink' : 'bg-[#20272b] border-[#59636a] text-[#a9b3b8]'}`}>{i < clicked ? n : '?'}</b>)}
      </div>
      {rest.map((i, k) => figure(i, open ? 'celebrate' : 'shh', { right: `calc(50% - min(48cqw, 62cqh) - ${k * 7}cqmin)`, zIndex: 9 - k }, open ? 'pub-jump' : ''))}
      {first !== undefined && figure(first, open ? 'celebrate' : 'listen', { left: 'calc(50% - min(48cqw, 60cqh))', zIndex: 10 }, open ? 'pub-jump' : '')}
      {stay.map((i) => figure(i, open ? 'defeated' : 'shh', { left: '-2%', zIndex: 8, height: 'min(30cqh, 40cqw)' }))}
    </div>
  )
}

// `cast` is from endingOf(). `onBeat` gets each step as it comes, for the sounds;
// `onDone` when it is over or somebody skips it.
export default function Ending({ cast, players, avatars, onBeat, onDone }) {
  const [beat, setBeat] = useState(0)
  const tell = useEffectEvent((n) => onBeat?.(cast.kind, n, cast.place)), done = useEffectEvent(() => onDone())
  useEffect(() => {
    const timers = cast.beats.map((ms, i) => setTimeout(() => { setBeat(i + 1); tell(i + 1) }, ms))
    timers.push(setTimeout(() => done(), cast.ms))
    return () => timers.forEach(clearTimeout)
  // The cast is worked out once; a new one is a new ending.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const looks = players.map((p) => getAvatar(avatars[p.name]).look)
  const Scene = cast.kind === 'safe' ? Crack : Chase
  const late = beat >= (cast.kind === 'safe' ? 6 : 2)
  return (
    <section aria-label="How it ended" className="fixed inset-0 z-50 [container-type:size] text-center">
      <Scene cast={cast} looks={looks} beat={beat} />
      <p key={late} role="status" className="animate-pop absolute inset-x-3 top-[5cqh] z-40 flex justify-center">
        <strong className="rounded-lg bg-sisal text-ink px-6 py-3 font-score font-bold leading-none text-[clamp(2rem,min(8cqw,9cqh),6rem)]">{cast.words[late ? 1 : 0]}</strong>
      </p>
      <button type="button" onClick={onDone} className="btn absolute left-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40">Skip</button>
    </section>
  )
}
