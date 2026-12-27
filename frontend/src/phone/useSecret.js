import { useEffect, useState } from 'react'
import { step } from '../gameInfo'

// What only this player may know in a party game. Only the server has it, so it is
// asked for again whenever something has happened.
export function useSecret(ask, game, starts) {
  const [secret, setSecret] = useState(null)
  const at = `${starts}/${step(game)}/${game.over}`
  useEffect(() => {
    let current = true
    ask('secret').then(({ data }) => { if (current && data) setSecret(data) })
    return () => { current = false }
  }, [ask, at])
  return secret
}
