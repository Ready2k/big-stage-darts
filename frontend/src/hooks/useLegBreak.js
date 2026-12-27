import { useEffect, useEffectEvent, useState } from 'react'
import { sound } from '../cinematic/audio'
import { THROWS_FIRST, nextUpLine, starterLine } from '../cinematic/showSpeech'
import { isDraw, legNews, step } from '../gameInfo'

export const LEG_BREAK = 10          // seconds; the server's own is in ai.py
const CALL_UP = 6.5                  // the caller names the next thrower no sooner than this
const PATIENCE = 8                   // for a voice that never finishes

// The step that has just ended a leg, but not the match; null once anybody throws again.
export const legEnd = (game) => (game && !game.over && !game.turn?.length && (/wins the (leg|set)/.test(game.message || '') || isDraw(game))
  ? step(game) : null)

// "Second leg. Sam. To throw first!"
function callUp(game) {
  const { what, n } = legNews(game)
  const who = game.players.length > 1 ? [starterLine(game.players[game.current].name), THROWS_FIRST] : []
  for (const l of [nextUpLine(what, n + 1), ...who]) sound.say(l.text, { ...l, priority: true })
}

// Whether it is the break after a leg: at least LEG_BREAK seconds, and until the
// celebration is over (`celebrating`) and the caller has said who throws first.
// Opening the screen during one doesn't start it again.
export function useLegBreak(game, celebrating = false) {
  const won = legEnd(game)
  const [done, setDone] = useState(won)
  if (won == null && done != null) setDone(null)
  const on = won != null && done !== won
  const isCelebrating = useEffectEvent(() => celebrating)
  const call = useEffectEvent(() => callUp(game))

  // Names have to be made before they can be said, so start when the match does.
  const names = game && !game.over && game.players.length > 1 && (game.legs_to_win > 1 || game.sets_to_win > 1)
    ? game.players.map((p) => p.name).join('\n') : ''
  useEffect(() => {
    for (const name of names ? names.split('\n') : []) sound.prepare(starterLine(name).text, starterLine(name))
  }, [names])

  useEffect(() => {
    if (!on) return undefined
    const began = Date.now()
    let since = began, called = false   // since: when the celebration ended, then when the call-up began
    const t = setInterval(() => {
      const now = Date.now(), secs = (now - began) / 1000
      if (!called && isCelebrating()) { since = now; return }
      const heard = !sound.busy || now - since > PATIENCE * 1000
      if (!called) {
        if (secs >= CALL_UP && heard) { called = true; since = now; call() }
      } else if (secs >= LEG_BREAK && heard) setDone(won)
    }, 250)
    return () => clearInterval(t)
  }, [on, won])
  return on
}
