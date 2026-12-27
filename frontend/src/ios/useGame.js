import { useCallback, useState, useSyncExternalStore } from 'react'
import { setGuests } from '../config/avatars'
import { load, store } from '../config/storage'
import { ask, getState, onState } from './engine'

const KEY = 'phoneSession'

export const savedSession = () => load(KEY, null)

// Takes the place of usePhone(): the game is on this phone, so it is always there.
export function useGame() {
  const [session, setSession] = useState(savedSession)    // { name }
  const state = useSyncExternalStore(onState, getState)
  if (state) setGuests(state.characters)      // before anything is drawn with them
  const keep = useCallback((next) => { store(KEY, next); setSession(next) }, [])
  // Until the game has heard who is playing, there is nothing to show.
  const here = !!session && !!state?.party.people.some((p) => p.name === session.name)
  return { session, setSession: keep, state: here ? state : null, online: true, ask }
}
