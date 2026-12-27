// Arcade mode on a phone: the board, whoever is throwing, and the player's own
// hand when it's them. Every throw is scored by the main computer.
import Oche from '../arcade/Oche'
import BroadcastBoard from '../cinematic/BroadcastBoard'
import { BOARD_HALF, toBoardDarts } from '../cinematic/geometry'
import { getAvatar } from '../config/avatars'
import { boardTargets, dartsPulled, lastThrower } from '../gameInfo'
import PubBoard from '../pub/PubBoard'
import { DIAL_HALF } from '../pub/geometry'
import { useAct } from '../pub/useAct'

const BELOW = 80      // mm under the board where the finger can be

// Puts the hand over a board, `half` mm from its bull to its edge.
export function HandOnPhone({ ask, name, game, avatars, half, wait, children }) {
  const mine = game.players[game.current].name === name
  const send = async (x_mm, y_mm, seq) => {
    navigator.vibrate?.(25)
    return !(await ask('throw', { x_mm, y_mm, seq })).error
  }
  return (
    <div className="relative mx-auto shrink-0" style={{ width: 'min(100%, 50dvh)', touchAction: mine ? 'none' : undefined, aspectRatio: `${2 * half} / ${2 * half + (mine ? BELOW : 0)}` }}>
      <div className="aspect-square">{children}</div>
      {mine && <Oche game={game} look={getAvatar(avatars[name]).look} half={half} below={BELOW} wait={wait} onThrow={send} />}
    </div>
  )
}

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
        : <HandOnPhone {...props} half={BOARD_HALF}><BroadcastBoard darts={darts(game, avatars)} targets={boardTargets(game)} /></HandOnPhone>}
    </section>
  )
}
