import { useFetched } from './useFetched'
import { load, store } from '../config/storage'

// Whether the broadcast show plays them by itself after a match.
export const highlightsOn = () => load('highlights', true) !== false
export const setHighlightsOn = (on) => store('highlights', on)

const NONE = []
// The best moments of the match, once it is over (src/highlights.py), or none.
// The dart count in the address asks again after an undone or corrected dart.
export function useHighlights(game) {
  const { data, loading } = useFetched(game?.over ? `/highlights?after=${game.dart_seq}` : null)
  return (!loading && game?.over && data) || NONE
}
