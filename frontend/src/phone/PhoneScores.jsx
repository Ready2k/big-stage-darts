import Avatar from '../components/Avatar'
import ModeBoard from '../components/ModeBoard'
import { COLORS } from '../cinematic/colors'
import { panelScore } from '../gameInfo'
import Flame from '../play/Flame'
import { isHot, progressOf } from '../play/read'

function Lives({ lives, max }) {
  return (
    <span role="img" aria-label={`${lives} of ${max} lives`} className="flex gap-1">
      {Array.from({ length: max }, (_, i) => <i key={i} className={`h-2.5 flex-1 rounded-sm ${i < lives ? 'bg-treble' : 'bg-black/25'}`} />)}
    </span>
  )
}

const Legs = ({ game, p }) => (
  <span role="img" aria-label={`${game.sets_to_win > 1 ? `${p.sets} sets, ` : ''}${p.legs} of ${game.legs_to_win} legs`} className="flex items-center gap-1 h-3 text-xs font-semibold leading-none">
    {game.sets_to_win > 1 && <span className="mr-0.5">{p.sets}</span>}
    {Array.from({ length: game.legs_to_win }, (_, k) => <i key={k} className={`w-2 h-2 rounded-full border border-current ${k < p.legs ? 'bg-current' : ''}`} />)}
  </span>
)

function Score({ game, i, name, avatar, narrow }) {
  const p = game.players[i], s = p.state ?? {}, on = i === game.current && !game.over
  const killer = game.mode === 'Killer'
  return (
    <li aria-current={on ? 'true' : undefined} className={`min-w-0 rounded-md px-2 pt-1.5 pb-2 flex flex-col gap-1.5 ${on ? 'bg-sisal text-ink' : 'bg-panel'} ${s.out ? 'opacity-45' : ''}`}>
      <span className="flex items-center gap-1.5 min-w-0">
        {killer
          ? <strong className="grid place-items-center shrink-0 w-8 h-8 rounded-full font-score text-xl leading-none text-ink" style={{ background: COLORS[i % COLORS.length] }} aria-label={`Number ${s.number}`}>{s.number}</strong>
          : !narrow && <Avatar id={avatar} className="w-8 h-8" />}
        <span className="flex-1 min-w-0 leading-none">
          <span className={`block truncate font-semibold text-[15px] leading-tight ${s.out ? 'line-through' : ''}`}>{p.name === name ? 'You' : p.name}</span>
          {game.legs_to_win > 1 && <Legs game={game} p={p} />}
          {game.mode === 'Scram' && <span className="block text-xs">{s.role === 'blocker' ? 'Blocks' : 'Scores'}</span>}
        </span>
        {isHot(game, i) && <Flame className="w-4 h-6" />}
        {!killer && <strong className="font-score text-3xl leading-none tabular-nums">{panelScore(game, p)}</strong>}
      </span>
      {killer ? <Lives lives={s.lives} max={game.lives} /> : (
        <span aria-hidden="true" className={`block h-1.5 rounded-sm overflow-hidden ${on ? 'bg-ink/20' : 'bg-pit'}`}>
          <i className={`block h-full transition-[width] duration-500 ${on ? 'bg-treble' : 'bg-sisal'}`} style={{ width: `${Math.round(100 * Math.min(1, progressOf(game, p)))}%` }} />
        </span>
      )}
    </li>
  )
}

// Everybody's score in a line or two, so that it's still in sight while throwing on
// the phone. The bar is how far along they are.
export default function PhoneScores({ game, name, avatars }) {
  const n = game.players.length
  if (game.mode === 'Cricket') {
    return (
      <div className={`-mx-1 [&_td]:px-0 [&_th]:px-1 [&_th]:leading-tight [&_tbody_th]:truncate [&_tbody_th]:max-w-24 ${n > 2 ? '[&_tbody_th]:py-0.5 [&_td]:py-0 [&_svg]:w-5 [&_svg]:h-5 [&_td]:leading-none' : ''}`}>
        <ModeBoard game={game} hot={game.current} showLegs={n === 2} />
      </div>
    )
  }
  return (
    <ul aria-label="Scores" className={`grid gap-1.5 -mx-1 ${n === 1 ? '' : n === 2 || n === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {game.players.map((p, i) => <Score key={p.name} game={game} i={i} name={name} avatar={avatars[p.name]} narrow={n === 3 || n > 4} />)}
    </ul>
  )
}
