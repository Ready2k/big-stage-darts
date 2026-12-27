import { useEffect, useState } from 'react'
import { LEG_BREAK } from '../hooks/useLegBreak'

// Counts down the break after a leg. Give it a key per leg, so it starts again.
export default function LegBreak({ game }) {
  const [left, setLeft] = useState(LEG_BREAK)
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [])
  return `${game.message}. ${game.players[game.current].name} starts the next one${left ? ` in ${left}` : ''}`
}
