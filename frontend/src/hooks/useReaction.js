import { useEffect, useState } from 'react'
import { reactionTo, step } from '../gameInfo'

const LASTS = 2600   // ms

// The reaction on show, as { index, pose }, or null. It ends by itself, or when
// the next dart lands or one is undone.
export function useReaction(game) {
  const [seen, setSeen] = useState(game)
  const [reaction, setReaction] = useState(null)
  if (game !== seen) {
    setSeen(game)
    if (step(game) !== step(seen)) setReaction(reactionTo(seen, game))
  }
  useEffect(() => {
    if (!reaction) return undefined
    const timer = setTimeout(() => setReaction(null), LASTS)
    return () => clearTimeout(timer)
  }, [reaction])
  return reaction
}
