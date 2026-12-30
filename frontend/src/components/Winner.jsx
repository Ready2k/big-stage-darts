import { useState } from 'react'
import { Clapperboard, RotateCcw, Undo2 } from 'lucide-react'
import Caricature from '../art/Caricature'
import { getAvatar } from '../config/avatars'
import { wearKit } from '../config/looks'
import { post } from '../config/api'
import { COACH_LOOK, COACH_NAME } from '../config/coach'
import { load } from '../config/storage'
import { cellarVerdict, pubWinners } from '../pub/rules'
import { cupKit, gameTitle, howItEnded, isCupTie, matchScore, newWalkOns, rematchPayload, shortLabel, signed, winStats } from '../gameInfo'

// The end of a match, in both views. `onHighlights` shows the best moments again,
// if there are any; `onReplay` (broadcast only) the winning dart.
export default function Winner({ game, avatarMap, onNavigate, onHighlights, onReplay }) {
  const [state, setState] = useState('idle')   // idle | busy | failed
  const index = game.players.findIndex((p) => p.name === game.winner)
  const player = game.players[index]
  const verdict = cellarVerdict(game)
  if (!player && !game.drawn && !verdict) return null
  // Nobody wins a draw, so two of the players are on show.
  const happy = verdict ? pubWinners(game) : []
  const shown = player ? [player] : (happy.length ? happy : game.players).slice(0, 2)
  const pose = player || happy.length ? 'celebrate' : verdict ? 'defeated' : 'idle'
  const lastDart = game.display_turn?.[game.display_turn.length - 1]
  const others = game.players.filter((_, i) => i !== index)

  const cupTie = isCupTie(game)
  // Its result already counts, so there's no rematch and no undoing the last dart.
  const settled = cupTie || !!game.tour

  const rematch = async () => {
    setState('busy')
    const res = await post('/game/new', { ...rematchPayload(game), debug: load('debugRecording', false) })
    setState(res?.ok ? 'idle' : 'failed')
  }

  return (
    <section aria-label="Result"
      className="absolute inset-0 overflow-auto grid lg:grid-cols-[minmax(18.75rem,1fr)_minmax(0,1.5fr)] bg-sisal text-ink">
      <div className="bg-treble flex items-end justify-center overflow-hidden min-h-0 max-lg:h-[32vh] side:h-dvh">
        {shown.map((p) => (
          <Caricature key={p.name} look={wearKit(getAvatar(avatarMap[p.name]).look, cupKit(game, p.name))} pose={pose}
            className={`h-full max-h-[86vh] w-auto ${shown.length === 1 ? 'max-w-full' : 'max-w-1/2'}`} />
        ))}
      </div>
      <div className="flex flex-col justify-center gap-6 p-6 sm:p-10 lg:p-14 side:gap-2 side:py-2 side:pl-10 side:pr-[max(2rem,env(safe-area-inset-right))]">
        <div>
          <p className="text-lg text-dim font-medium">{gameTitle(game)}</p>
          <h1 className={`font-score font-bold leading-[0.9] break-words ${verdict ? 'text-[clamp(3rem,6vw,6rem)] side:text-5xl' : 'text-[clamp(3.5rem,9vw,8rem)] side:text-6xl'} side:leading-[0.9]`}>
            {verdict?.[0] ?? (player ? `${player.name} wins` : 'It’s a draw')}
          </h1>
          {howItEnded(game) ? <p className="text-xl mt-3 side:mt-1 side:text-lg">{howItEnded(game)}</p> : lastDart && !game.pub && <p className="text-xl mt-3 side:mt-1 side:text-lg">Won it with {shortLabel(lastDart.label)}.</p>}
        </div>

        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {(verdict ? game.players.flatMap((p) => winStats(game, p).map(([, v]) => [`${p.name}’s darts`, v])) : player ? [...matchScore(game), ...winStats(game, player)] : game.players.map((p) => [`${p.name} had left`, p.score])).map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-dim font-medium">{label}</dt>
              <dd className="font-score font-bold text-5xl side:text-4xl leading-none side:leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {others.length > 0 && !verdict && (
          <ul className="flex flex-wrap gap-x-8 gap-y-1 text-lg border-t-2 border-ink/15 pt-4 side:pt-2 side:text-base">
            {others.map((p) => (
              <li key={p.name}>
                {p.name}: {winStats(game, p).slice(0, 1).map(([label, value]) => `${label.toLowerCase()} ${value}`)}
              </li>
            ))}
          </ul>
        )}

        {game.ratings && (
          <p className="text-lg side:text-base">
            Friendly ratings: {game.players.filter((p) => game.ratings[p.name]).map((p) => `${p.name} ${game.ratings[p.name][0]} (${signed(game.ratings[p.name][1])})`).join(', ')}
          </p>
        )}

        {game.tour?.says && (
          <div className="flex items-center gap-4 max-w-2xl side:leading-tight">
            <Caricature look={COACH_LOOK} pose="idle" framing="bust" className="w-16 h-16 side:w-12 side:h-12 shrink-0" />
            <p className="text-lg side:text-base side:leading-tight"><b>{COACH_NAME}: {game.tour.says[0]}.</b> {game.tour.says[1]}{newWalkOns(game)}</p>
          </div>
        )}

        <div className="flex flex-wrap items-stretch gap-3 side:gap-2 side:[&>button]:min-h-11 side:[&>button]:py-1 side:[&>button]:px-4">
          {cupTie
            ? <button type="button" className="btn-go" onClick={() => onNavigate('cups')}>Back to the cup</button>
            : game.tour ? <button type="button" className="btn-go" onClick={() => onNavigate('tour')}>{game.tour.again ? 'Take your second chance' : 'Back to the tour'}</button>
            : <button type="button" className="btn-go" disabled={state === 'busy'} onClick={rematch}>Rematch</button>}
          {!settled && (
            <button type="button" className="btn-quiet" onClick={() => onNavigate('play')}>Change game</button>
          )}
          {!game.pub && <button type="button" className="btn-quiet" onClick={() => onNavigate('stats')}>See stats</button>}
          {onHighlights && (
            <button type="button" className="btn-quiet inline-flex items-center gap-2" onClick={onHighlights}>
              <Clapperboard className="w-5 h-5" /> Watch the highlights
            </button>
          )}
        </div>
        {state === 'failed' && <p role="status" className="font-semibold">The rematch didn’t start. Check the server is running.</p>}
        <div className="flex flex-wrap gap-x-6">
          {onReplay && (
            <button type="button" onClick={onReplay} className="inline-flex items-center gap-2 min-h-11 font-semibold underline underline-offset-4">
              <RotateCcw className="w-4 h-4" /> Replay the last dart
            </button>
          )}
          {!settled && !game.arcade && <button type="button" onClick={() => post('/game/undo')} className="inline-flex items-center gap-2 min-h-11 font-semibold underline underline-offset-4">
            <Undo2 className="w-4 h-4" /> Wrong dart? Undo it
          </button>}
        </div>
      </div>
    </section>
  )
}
