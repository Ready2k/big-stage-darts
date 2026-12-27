import { useEffect, useState } from 'react'
import { step } from '../gameInfo'
import { newsOf } from './read'

const LASTS = 1300, WITH_BANNER = 2100, MID_VISIT = 1500      // ms: a banner mustn't hold up the next dart

// What the newest dart did, for a moment after it landed: newsOf() with an `id`, or null.
export function useNews(game) {
  const [seen, setSeen] = useState(game)
  const [news, setNews] = useState(null)
  if (game !== seen) {
    setSeen(game)
    const found = newsOf(seen, game)
    if (found) setNews({ ...found, id: game.dart_seq, visitOver: !game.turn?.length })
    else if (step(game) !== step(seen)) setNews(null)
  }
  useEffect(() => {
    if (!news) return undefined
    const timer = setTimeout(() => setNews(null), !news.end ? LASTS : news.visitOver ? WITH_BANNER : MID_VISIT)
    return () => clearTimeout(timer)
  }, [news])
  return news
}
