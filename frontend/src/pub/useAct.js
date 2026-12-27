import { useEffect, useState } from 'react'
import { step } from '../gameInfo'
import { rollMs } from './geometry'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// How long to act out what a dart did before showing what came of it, as
// [while it happens, while it's being looked at] in ms, or null for nothing to see.
function lengthOf(m) {
  if (m.path) return [still() ? 60 : rollMs(m.path), m.hole_over ? 3200 : m.done ? 1500 : 700]
  if (['pen', 'ram', 'empty', 'gap'].includes(m.end)) return [500, m.end === 'pen' ? 2600 : 2000]
  return null
}

// A ball has to roll, and a pen to close, before the board changes. `act` is
// { from, moment, stage, ms } while that goes on (`from` is the game before the
// dart, stage 0 is while it happens), otherwise null.
export function useAct(game) {
  const [seen, setSeen] = useState(game)
  const [act, setAct] = useState(null)
  if (game !== seen) {
    setSeen(game)
    if (step(game) > step(seen)) {
      const ms = lengthOf(game.moment)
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
