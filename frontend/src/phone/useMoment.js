import { useEffect, useState } from 'react'
import { lastDartWins } from '../play/read'
import { isDraw, lastThrower, reactionTo, step } from '../gameInfo'
import { RESULT_MS, UNLOCKED_MS, endingOf, unlocked } from '../pub/lastScene'
import { actMs } from '../pub/useAct'

const WAIT = 1200    // ms: lets the dart land on the main screen first
const LASTS = 2600   // ms

// The main screen has to roll the ball or close the pen first.
const PUB_WAIT = 3200
const DOG_WAIT = 4500      // it is worth watching
const CODE_WAIT = 400      // nothing to wait for but the dart
const AWAKE = { ship: 'Who’s at me treasure?', tomb: 'Who wakes the dead?', cave: 'I smell burglars!' }

function pubMoment(prev, game) {
  // The last scene, when the main screen has it too.
  const cast = !prev.over && endingOf(game)
  if (cast) return { kind: 'ending', cast, over: true, wait: actMs(game, prev) + RESULT_MS, lasts: cast.ms }
  // A number of the safe's code, found by a dart or by putting one right.
  if (game.mode === 'The Cellar Job' && prev.mode === game.mode && game.table.found > prev.table.found) return { ...unlocked(game), wait: CODE_WAIT, lasts: UNLOCKED_MS }
  if (step(game) <= step(prev)) return null
  const { end, who, times, holed, strokes } = game.moment
  const found = game.over && !prev.over ? { kind: 'pubOver', name: game.winner ?? undefined, over: true }
    : holed && strokes === 1 ? { kind: 'ace' } : end === 'dog' ? { kind: 'dog' } : end === 'goose' ? { kind: 'goose' } : end === 'bang' ? { kind: 'bang' } : end === 'woken' ? { kind: 'woken', text: AWAKE[game.table.place] }
      : end === 'pen' && times > 1 ? { kind: 'pen' } : end === 'ram' ? { kind: 'ram' } : null
  return found && { name: end === 'woken' ? undefined : game.players[who]?.name, ...found, wait: end === 'dog' || end === 'goose' ? DOG_WAIT : end === 'bang' ? WAIT : PUB_WAIT }
}

// What only some of the classic games have. Not on the phone of whoever is still
// throwing: their board shows it, and this would be in the way.
function modeMoment(prev, game, me) {
  if (game.legs_to_win > 1 && /wins the (leg|set)/.test(game.message || '') || game.players[game.current].name === me) return null
  const { players } = game, before = prev.players
  const found = (kind, i) => (i >= 0 ? { kind, name: players[i].name, by: players[lastThrower(game)]?.name } : null)
  if (step(game) <= step(prev) || before.length !== players.length) return null
  if (game.mode === 'Killer' || game.mode === "Bob's 27") return found(game.mode === 'Killer' ? 'knockout' : 'bustOut', players.findIndex((p, i) => p.state.out && !before[i].state.out))
  if (game.mode === 'Gotcha') return found('caught', players.findIndex((p, i) => i !== lastThrower(game) && !p.score && before[i].score > 0))
  return null
}

function momentIn(prev, game, me) {
  if (!prev?.players || !game?.players || game.practice) return null
  if (isDraw(game) && step(game) > step(prev)) return { kind: game.over ? 'draw' : 'legDraw', over: game.over }
  if (game.pub) return pubMoment(prev, game)
  if (game.over) return prev.over || game.winner == null ? null : { kind: game.decided?.by ?? (/SHANGHAI/.test(game.message || '') ? 'shanghai' : game.mode === 'Killer' ? 'lastOne' : lastDartWins(game) ? 'win' : 'matchOver'), name: game.winner, over: true }
  const r = reactionTo(prev, game)
  const kind = r?.pose === 'celebrate' ? game.decided?.by ?? (/wins the set/.test(game.message || '') ? 'set' : 'leg')
    : { proud: '180', wince: 'bust' }[r?.pose]
  return kind ? { kind, name: game.players[r.index].name } : modeMoment(prev, game, me)
}

// The big moments a phone fills its screen with: a 180, a bust, a leg, a set, a draw, the win,
// somebody knocked out, and in the party games a number found and the last scene. `moment`
// is { kind, name } while one shows (no name for a draw). `winning` stays true from the last dart
// until its moment is over, so the result doesn't give it away.
export function useMoment(game, me) {
  const [seen, setSeen] = useState(game)
  const [next, setNext] = useState(null)   // { kind, name, showing }
  if (game !== seen) {
    setSeen(game)
    const found = momentIn(seen, game, me)
    if (found) setNext({ ...found, showing: false })
    else if (next && step(game) < step(seen)) setNext(null)
  }
  useEffect(() => {
    if (!next) return undefined
    const timer = setTimeout(() => setNext(next.showing ? null : { ...next, showing: true }), next.showing ? next.lasts ?? LASTS : next.wait ?? WAIT)
    return () => clearTimeout(timer)
  }, [next])
  return { moment: next?.showing ? next : null, winning: !!next?.over, skip: () => setNext(null) }
}
