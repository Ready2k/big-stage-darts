import { useEffect, useState } from 'react'
import { step } from '../gameInfo'
import { UNLOCKED_MS } from './lastScene'
import { flightMs, lapMs, rollMs } from './geometry'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// How long to act out what a dart did before showing what came of it, as
// [while it happens, while it's being looked at] in ms, or null for nothing to see.
function lengthOf(m, before) {
  if (m.end === 'herded') return [still() ? 60 : 500 + m.run.length * 190, 900]
  if (m.end === 'dog') return [still() ? 60 : rollMs(m.path), still() ? 1500 : lapMs(m, before.table.hole.tee) + 300]
  if (m.end === 'goose') return [still() ? 60 : rollMs(m.path), still() ? 1500 : flightMs(m) + 300]
  if (m.path) return [still() ? 60 : rollMs(m.path), m.hole_over ? 3200 : m.done ? 1500 : 700]
  // The padlock fills the screen; the last number has a scene of its own.
  if (m.end === 'open') return [30, UNLOCKED_MS]
  if (m.end === 'bang') return [600, 2300]
  if (m.tally) return [700, 3000]
  if (['pen', 'ram', 'empty', 'gap'].includes(m.end)) return [500, m.end === 'pen' ? 2600 : 2000]
  return null
}

// The same for a whole act, for screens that wait for it.
export const actMs = (game, before) => (lengthOf(game.moment, before) ?? []).reduce((a, b) => a + b, 0)

// A ball has to roll, a pen to close and a dog to run before the board changes. `act` is
// { from, moment, stage, ms } while that goes on (`from` is the game before the
// dart, stage 0 is while it happens), otherwise null.
export function useAct(game) {
  const [seen, setSeen] = useState(game)
  const [act, setAct] = useState(null)
  if (game !== seen) {
    setSeen(game)
    if (step(game) > step(seen)) {
      const ms = lengthOf(game.moment, seen)
      setAct(ms && { from: seen, moment: game.moment, stage: 0, ms })
    } else if (step(game) < step(seen)) setAct(null)
  }
  useEffect(() => {
    if (!act) return undefined
    const timer = setTimeout(() => setAct(act.stage ? null : { ...act, stage: 1 }), act.ms[act.stage])
    return () => clearTimeout(timer)
  }, [act])
  return act
}
