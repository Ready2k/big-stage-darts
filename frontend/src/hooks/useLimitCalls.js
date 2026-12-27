import { useEffect, useRef } from 'react'
import { sound } from '../cinematic/audio'
import { GAME_DRAWN, LEG_DRAWN, LIMIT } from '../cinematic/showSpeech'
import { isDraw, step } from '../gameInfo'

function lineFor(prev, game) {
  if (game.asking) return prev.asking ? null : LIMIT.asking
  if (prev.bull) return game.decided ? LIMIT.nearest : /^Level/.test(game.message || '') ? LIMIT.level : null
  if (!((game.choices ?? 0) > (prev.choices ?? 0))) return null
  if (isDraw(game)) return game.over ? GAME_DRAWN : LEG_DRAWN
  return game.bull ? LIMIT.bull : game.decided ? LIMIT.lowest : LIMIT.more
}

// What the caller says when nobody has finished in 60 darts each: the question,
// the answer, and how the throw for the bull goes.
export function useLimitCalls(game) {
  const before = useRef(null)
  useEffect(() => {
    const prev = before.current
    before.current = game
    if (!prev || !game || game.pub || step(game) <= step(prev)) return
    const line = lineFor(prev, game)
    if (!line) return
    if (game.decided) sound.cheer(true)
    sound.say(line.text, { ...line, priority: true })
  }, [game])
}
