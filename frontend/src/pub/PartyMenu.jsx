import { GAMES } from '../config/games'
import { Barrel } from './Barrels'
import { SleepingDog } from './Course'
import { Sheep } from './Field'
import { INK } from './geometry'
import { PITCH } from './rules'

const Safe = () => (
  <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
    <rect x="-20" y="-20" width="40" height="38" rx="4" fill="#7b868c" /><rect x="-15" y="-15" width="30" height="28" rx="2" fill="#8f9a9f" />
    <circle r="9" cy="-1" fill="#c9a24a" /><path d="M0,-10V8M-9,-1H9" /><path d="M-14,18v4M14,18v4" strokeWidth="4" />
  </g>
)
const ART = { 'Crazy Golf': <SleepingDog />, 'The Cellar Job': <Safe />, 'Barrel Hunt': <Barrel state="cracked" colour="#e3b04b" />, 'Woolly Jumpers': <Sheep kind="white" /> }

export default function PartyMenu({ game, onPick }) {
  return (
    <div className="flex-1 grid sm:grid-cols-2 auto-rows-fr gap-3 max-h-[44rem] side:gap-1.5">
      {GAMES.find(([section]) => section === 'Party games')[1].map(([id]) => (
        <button key={id} type="button" onClick={() => onPick(id)} aria-pressed={game === id}
          className={`text-left p-5 short:p-3.5 side:p-2 rounded-md border transition-colors flex flex-col justify-end gap-2 short:gap-1 ${game === id ? 'bg-sisal border-sisal text-ink' : 'border-line hover:border-mute'}`}>
          <svg viewBox="-34 -30 68 56" aria-hidden="true" className="w-32 short:w-20 side:w-16">{ART[id]}</svg>
          <span className="font-score font-bold text-4xl leading-none short:text-3xl short:leading-none side:text-xl side:leading-none">{id}</span>
          <span className="text-lg leading-snug short:text-base short:leading-tight side:hidden">{PITCH[id]}</span>
        </button>
      ))}
    </div>
  )
}
