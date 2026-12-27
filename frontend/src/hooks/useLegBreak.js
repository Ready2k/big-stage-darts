import { useEffect, useState } from 'react'
import { sound } from '../cinematic/audio'
import { isDraw } from '../gameInfo'

export const LEG_BREAK = 10          // seconds; the server's own is in ai.py
const LONGEST = 20                   // for a voice that never finishes

// The dart that has just ended a leg, but not the match; null once anybody throws again.
const winningDart = (game) => (game && !game.over && !game.turn?.length && (/wins the (leg|set)/.test(game.message || '') || isDraw(game))
  ? game.dart_seq : null)

// Whether it is the break after a leg: at least LEG_BREAK seconds, and until the
// voices have finished. Opening the screen during one doesn't start it again.
export function useLegBreak(game) {
  const won = winningDart(game)
  const [done, setDone] = useState(won)
  if (won == null && done != null) setDone(null)
  const on = won != null && done !== won
  useEffect(() => {
    if (!on) return undefined
    const began = Date.now()
    const t = setInterval(() => {
      const secs = (Date.now() - began) / 1000
      if (secs >= LEG_BREAK && (!sound.busy || secs >= LONGEST)) setDone(won)
    }, 250)
    return () => clearInterval(t)
  }, [on, won])
  return on
}
