// Arcade mode on a phone: the board, whoever is throwing, and the player's own
// hand when it's them. Every throw is scored by the main computer.
import { useEffect } from 'react'
import Hurry from '../arcade/Hurry'
import Oche from '../arcade/Oche'
import GameBoard from '../play/GameBoard'
import { useNews } from '../play/useNews'
import { BOARD_HALF, toBoardDarts } from '../cinematic/geometry'
import { getAvatar } from '../config/avatars'
import { dartsPulled, lastThrower } from '../gameInfo'
import PubBoard from '../pub/PubBoard'
import PubStatus from '../pub/PubStatus'
import { COLOURS, DIAL_HALF, at } from '../pub/geometry'
import { useAct } from '../pub/useAct'
import { landed, thrown, thud, wakeOnTouch } from './noise'
import { useCall } from '../pub/useCall'
import { useAsk } from './useAsk'
import { useSecret } from './useSecret'

const BELOW = 80      // mm under the board where the finger can be

// Puts the hand over a board, `half` mm from its bull to its edge. `room` is how wide it can be.
export function HandOnPhone({ ask, name, game, avatars, half, wait, room = '50dvh', children }) {
  const mine = game.players[game.current].name === name
  const news = useNews(game)
  const sound = news && game.players[news.who]?.name === name ? news : null
  useEffect(wakeOnTouch, [])
  useEffect(() => { if (sound) landed(sound.end?.tone ?? sound.tone) }, [sound])
  const send = async (x_mm, y_mm, seq) => !(await ask('throw', { x_mm, y_mm, seq })).error
  return (
    <div className="relative mx-auto shrink-0" style={{ width: `min(100%, ${room})`, touchAction: mine ? 'none' : undefined, aspectRatio: `${2 * half} / ${2 * half + (mine ? BELOW : 0)}` }}>
      <div className="relative aspect-square">{children}</div>
      {mine && <Oche game={game} look={getAvatar(avatars[name]).look} half={half} below={BELOW} wait={wait} onThrow={send}
        onRelease={(how) => { if (how === 'clean') navigator.vibrate?.(10); thrown() }} onLand={() => { navigator.vibrate?.(25); thud() }} />}
      {!wait && <Hurry game={game} onHurry={() => ask('hurry', {})} />}
    </div>
  )
}

// How tall PhoneScores is, in rem.
function scoresHeight({ mode, players: { length: n }, legs_to_win: legs }) {
  if (mode === 'Cricket') return 2.25 + n * (n > 2 ? 1.375 : 2.25)
  return (n > 3 ? 2 : 1) * (legs > 1 ? 3.75 : 3.5)
}
// What is left under the scores, with the finger's place under the board, down to a size
// that can still be aimed at.
const roomFor = (game) => `max(15rem, (100dvh - ${11.5 + scoresHeight(game)}rem) * ${(2 * BOARD_HALF / (2 * BOARD_HALF + BELOW)).toFixed(3)})`

function darts(game, avatars) {
  const mid = game.turn?.length > 0
  const shown = mid ? game.turn : dartsPulled(game) ? [] : game.display_turn ?? []
  const by = game.players[mid ? game.current : lastThrower(game)]
  return toBoardDarts(game.bull ? game.bull.darts : shown, undefined, getAvatar(avatars[by?.name]).look)
}

// The board of a party game does more than take darts: the dog is moved and the
// sheepdog sent on it too, so nobody has to scroll to a second board.
function PubThrow(props) {
  const { ask, name, party, game, avatars } = props
  const { busy, error, send } = useAsk(ask)
  const secret = useSecret(ask, game, party.starts)
  const act = useAct(game)
  const before = act?.stage === 0 && game.mode === 'Crazy Golf' ? act.from : game
  const index = game.players.findIndex((p) => p.name === name), t = game.table
  const whistle = !!t.may_whistle && index === game.current && !game.paused && !act
  const { call, open, close, pick, asks } = useCall(game, whistle, (first, last) => send('do', { do: 'herd', first, last }))
  const movesDog = game.mode === 'Crazy Golf' && !act && index !== game.current && t.movers.includes(index)
  const tap = busy ? null : call ? pick : movesDog ? (x, y) => send('do', { do: 'dog', x, y }) : null
  const mine = game.mode === 'Barrel Hunt' && secret?.barrels?.flatMap((b) => b.state.flatMap((s, i) => (s === 'smashed' ? [] : at(b.start + i))))
  const board = <PubBoard game={before} act={act} call={call} darts={call ? [] : darts(game, avatars)} onPick={tap} mine={mine || undefined} colour={COLOURS[index]} />
  return (
    <div className="flex flex-col gap-2">
      <PubStatus game={before} index={index}>
        {whistle && <button type="button" disabled={busy} aria-pressed={!!call} onClick={call ? close : open} className={`btn shrink-0 ${call ? 'bg-sisal border-sisal text-ink' : ''}`}>{call ? 'Leave the dog' : 'Call the dog'}</button>}
      </PubStatus>
      {call ? <div className="mx-auto aspect-square" style={{ width: 'min(100%, 50dvh)' }}>{board}</div> : <HandOnPhone {...props} half={DIAL_HALF} wait={!!act}>{board}</HandOnPhone>}
      {(error || asks || movesDog) && <p role={error ? 'alert' : 'status'} className="font-semibold text-center">{error ?? asks ?? 'Tap the course to move the dog, once a hole.'}</p>}
    </div>
  )
}

export default function PhoneThrow(props) {
  const { game, avatars } = props
  return (
    <section aria-label="The board">
      {game.pub ? <PubThrow {...props} />
        : <HandOnPhone {...props} half={BOARD_HALF} room={roomFor(game)}><GameBoard game={game} darts={darts(game, avatars)} /></HandOnPhone>}
    </section>
  )
}
