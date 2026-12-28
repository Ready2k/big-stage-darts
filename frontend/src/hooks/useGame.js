import { useState, useEffect } from 'react'
import { listen } from '../config/api'
import { setGuests } from '../config/avatars'

// Live game state, pushed by the server.
export function useGame() {
  const [game, setGame] = useState(null)
  useEffect(() => listen((data) => {
    setGuests(data.characters)   // before anything draws them
    setGame(data)
  }), [])
  return game
}
