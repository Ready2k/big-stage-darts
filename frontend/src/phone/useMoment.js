import { useEffect, useState } from 'react'
import { isDraw, reactionTo, step } from '../gameInfo'

const WAIT = 1200    // ms: lets the dart land on the main screen first
const LASTS = 2600   // ms

function momentIn(prev, game) {
  if (!prev?.players || !game?.players || game.practice) return null
  if (isDraw(game) && step(game) > step(prev)) return { kind: game.over ? 'draw' : 'legDraw', over: game.over }
  if (game.over) return prev.over || game.winner == null ? null : { kind: game.decided?.by ?? 'win', name: game.winner, over: true }
  const r = reactionTo(prev, game)
  const kind = r?.pose === 'celebrate' ? game.decided?.by ?? (/wins the set/.test(game.message || '') ? 'set' : 'leg')
    : { proud: '180', wince: 'bust' }[r?.pose]
  return kind ? { kind, name: game.players[r.index].name } : null
}

// The big moments a phone fills its screen with: a 180, a bust, a leg, a set, a draw, the win. `moment`
// is { kind, name } while one shows (no name for a draw). `winning` stays true from the last dart
// until its moment is over, so the result doesn't give it away.
export function useMoment(game) {
  const [seen, setSeen] = useState(game)
  const [next, setNext] = useState(null)   // { kind, name, showing }
  if (game !== seen) {
    setSeen(game)
    const found = momentIn(seen, game)
    if (found) setNext({ ...found, showing: false })
    else if (next && step(game) < step(seen)) setNext(null)
  }
  useEffect(() => {
    if (!next) return undefined
    const timer = setTimeout(() => setNext(next.showing ? null : { ...next, showing: true }), next.showing ? LASTS : WAIT)
    return () => clearTimeout(timer)
  }, [next])
  return { moment: next?.showing ? next : null, winning: !!next?.over }
}
