import { GAMES } from '../config/games'
import { Barrel } from './Barrels'
import { SleepingDog } from './Course'
import { Sheep } from './Field'
import { INK } from './geometry'
import { Pint } from './Pints'
import { Potato } from './Potato'
import { Rat } from './Rats'
import { TEAM } from './skins'

const Safe = () => (
  <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
    <rect x="-20" y="-20" width="40" height="38" rx="4" fill="#7b868c" /><rect x="-15" y="-15" width="30" height="28" rx="2" fill="#8f9a9f" />
    <circle r="9" cy="-1" fill="#c9a24a" /><path d="M0,-10V8M-9,-1H9" /><path d="M-14,18v4M14,18v4" strokeWidth="4" />
  </g>
)
const Knot = () => (
  <g strokeLinecap="round" strokeLinejoin="round">
    <path d="M-32,2C-16,8 16,-4 32,2" fill="none" stroke={INK} strokeWidth="9" /><path d="M-32,2C-16,8 16,-4 32,2" fill="none" stroke="#e0c58a" strokeWidth="5" strokeDasharray="7 7" />
    {[-18, 18].map((x) => <path key={x} d={`M${x - 5},-8V12`} stroke={INK} strokeWidth="9" />)}{[-18, 18].map((x, i) => <path key={x} d={`M${x - 5},-8V12`} stroke={TEAM[i]} strokeWidth="5" />)}
    <path d="M-6,0H6V22L0,16L-6,22Z" fill="#f0c33c" stroke={INK} strokeWidth="1.8" />
  </g>
)
const ART = { 'Crazy Golf': <SleepingDog />, 'The Cellar Job': <Safe />, 'Barrel Hunt': <Barrel state="cracked" colour="#e3b04b" />, 'Woolly Jumpers': <Sheep kind="white" />, 'Hot Potato': <g transform="translate(0 6) scale(.9)"><Potato warm={2} /></g>, 'Splat the Rat': <Rat kind="fat" />,
  'Tug of War': <Knot />, 'Shove a Pint': <g transform="scale(1.3)"><Pint colour="#e3b04b" /></g> }

export default function PartyMenu({ game, onPick }) {
  return (
    <div className="flex-1 grid grid-cols-2 xl:grid-cols-4 side:grid-cols-2! auto-rows-fr gap-3 xl:max-h-[44rem] side:gap-1.5">
      {GAMES.find(([section]) => section === 'Party games')[1].map(([id, blurb]) => (
        <button key={id} type="button" onClick={() => onPick(id)} aria-pressed={game === id}
          className={`text-left p-5 short:p-3.5 lg:max-xl:p-3 side:px-2 side:py-1 rounded-md border transition-colors flex flex-col justify-end gap-2 short:gap-1 lg:max-xl:flex-row lg:max-xl:items-center lg:max-xl:justify-start ${game === id ? 'bg-sisal border-sisal text-ink' : 'border-line hover:border-mute'}`}>
          <svg viewBox="-34 -30 68 56" aria-hidden="true" className="w-32 short:w-16 lg:max-xl:w-20 side:w-11 shrink-0">{ART[id]}</svg>
          <span className="min-w-0">
            <span className="block font-score font-bold text-4xl leading-none short:text-3xl short:leading-none lg:max-xl:text-3xl lg:max-xl:leading-none side:text-xl side:leading-none">{id}</span>
            <span className="block mt-2 short:mt-1 text-lg leading-snug short:text-base short:leading-tight lg:max-xl:text-base lg:max-xl:leading-tight side:hidden">{blurb}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
