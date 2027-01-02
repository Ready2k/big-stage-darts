// How the game stands, in one line over the board of a phone in arcade mode, where
// everything else is under it.
import { panelScore } from '../gameInfo'
import { Potato } from './Potato'
import { Rope } from './Tug'

const Big = ({ children }) => <b className="font-score text-2xl leading-none tabular-nums">{children}</b>

export default function PubStatus({ game, index, children }) {
  const t = game.table, me = game.players[index] ?? game.players[game.current]
  return (
    <div className="flex items-center justify-between gap-3 min-h-11 rounded-md bg-panel px-3 leading-tight">
      {{
        'Crazy Golf': () => <><span>Hole {Math.min(t.hole_no + 1, t.holes)} of {t.holes}, <span className="whitespace-nowrap">par {t.hole.par}</span></span><span className="flex items-baseline gap-2">{index < 0 ? me.name : 'You'}: <Big>{me.state.strokes}</Big> {me.state.strokes === 1 ? 'stroke' : 'strokes'}</span></>,
        'The Cellar Job': () => (
          <>
            <span role="img" aria-label={`${t.found} of ${t.length} numbers found`} className="flex gap-1">{Array.from({ length: t.length }, (_, i) => <b key={i} className={`w-8 h-8 grid place-items-center rounded font-score text-xl ${i < t.found ? 'bg-[#e0bd62] text-ink' : 'bg-[#20272b] text-[#a9b3b8]'}`}>{t.code[i] ?? '?'}</b>)}</span>
            <span className="flex-1 flex items-center gap-2 justify-end">{t.noise / t.wakes > 0.7 ? 'Stirring!' : 'Noise'}
              <span role="meter" aria-label="Noise" aria-valuemin="0" aria-valuemax={t.wakes} aria-valuenow={Math.min(t.noise, t.wakes)} className="w-20 h-3 rounded bg-[#20272b] overflow-hidden"><i className={`block h-full transition-[width] duration-500 ${t.noise / t.wakes > 0.7 ? 'bg-treble' : 'bg-[#e39a2d]'}`} style={{ width: `${Math.min(100, (t.noise / t.wakes) * 100)}%` }} /></span></span>
          </>
        ),
        'Barrel Hunt': () => <><span>{index < 0 ? 'Beer left' : 'Ringed: your barrels'}</span><span className="flex gap-3">{game.players.map((p, i) => <span key={p.name} className={`flex items-baseline gap-1 ${p.state.out ? 'opacity-45' : ''}`}><span className="truncate max-w-14">{i === index ? 'You' : p.name}</span> <Big>{panelScore(game, p)}</Big></span>)}</span></>,
        'Hot Potato': () => <><span className="flex items-center gap-2"><svg viewBox="-36 -40 72 62" aria-hidden="true" className="w-10 h-9"><Potato warm={t.warm} /></svg>{['Warm', 'Hot', 'Very hot!', 'Ouch!'][t.warm]}</span><span className="flex gap-3">{game.players.map((p, i) => <span key={p.name} className={`flex items-baseline gap-1 ${p.state.out ? 'opacity-45' : ''}`}><span className="truncate max-w-14">{i === index ? 'You' : p.name}</span> <Big>{p.score}</Big></span>)}</span></>,
        'Tug of War': () => <Rope table={t} />,
        'Splat the Rat': () => <><span>Round {Math.min(game.round, t.rounds)} of {t.rounds}</span><span className="flex items-baseline gap-2">{index < 0 ? me.name : 'You'}: <Big>{panelScore(game, me)}</Big></span></>,
        'Shove a Pint': () => <><span>Round {Math.min(game.round, t.rounds)} of {t.rounds}</span><span className="flex items-baseline gap-2">On the mat <Big>{me.state.now}</Big> Total <Big>{panelScore(game, me)}</Big></span></>,
        'Woolly Jumpers': () => <><span>Round {Math.min(game.round, t.rounds)} of {t.rounds}</span><span className="flex items-baseline gap-2">{index < 0 ? me.name : 'You'}: <Big>{panelScore(game, me)}</Big></span></>,
      }[game.mode]()}
      {children}
    </div>
  )
}
