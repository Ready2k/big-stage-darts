// Arcade mode on a phone: the board, whoever is throwing, and the player's own
// hand when it's them. Every throw is scored by the main computer.
import Oche from '../arcade/Oche'
import { useEffect } from 'react'
import GameBoard from '../play/GameBoard'
import { useNews } from '../play/useNews'
import { BOARD_HALF, toBoardDarts } from '../cinematic/geometry'
import { getAvatar } from '../config/avatars'
import { dartsPulled, lastThrower } from '../gameInfo'
import PubBoard from '../pub/PubBoard'
import { DIAL_HALF } from '../pub/geometry'
import { useAct } from '../pub/useAct'
import { landed, thrown, thud, wake } from './noise'

const BELOW = 80      // mm under the board where the finger can be

// Puts the hand over a board, `half` mm from its bull to its edge. `room` is how wide it can be.
export function HandOnPhone({ ask, name, game, avatars, half, wait, room = '50dvh', children }) {
  const mine = game.players[game.current].name === name
  const news = useNews(game)
  const sound = news && game.players[news.who]?.name === name ? news : null
  useEffect(() => { if (sound) landed(sound.end?.tone ?? sound.tone) }, [sound])
  const send = async (x_mm, y_mm, seq) => {
    navigator.vibrate?.(25)
    return !(await ask('throw', { x_mm, y_mm, seq })).error
  }
  return (
    <div onPointerDown={wake} className="relative mx-auto shrink-0" style={{ width: `min(100%, ${room})`, touchAction: mine ? 'none' : undefined, aspectRatio: `${2 * half} / ${2 * half + (mine ? BELOW : 0)}` }}>
      <div className="relative aspect-square">{children}</div>
      {mine && <Oche game={game} look={getAvatar(avatars[name]).look} half={half} below={BELOW} wait={wait} onThrow={send} onRelease={thrown} onLand={thud} />}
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

function PubThrow(props) {
  const { game, avatars } = props
  const act = useAct(game)
  const before = act?.stage === 0 && game.mode === 'Crazy Golf' ? act.from : game
  return <HandOnPhone {...props} half={DIAL_HALF} wait={!!act}><PubBoard game={before} act={act} darts={darts(game, avatars)} /></HandOnPhone>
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
