// Arcade mode on the computer: somebody who has never thrown here gets their first game
// before the rest of the app (`children`). The real board never shows it.
import { useEffect, useState } from 'react'
import { API_URL } from '../config/api'
import { AVATARS, NEMESIS_AVATAR_ID, NEMESIS_NAME } from '../config/avatars'
import { load, store } from '../config/storage'
import { useGame } from '../hooks/useGame'
import FirstGame from './FirstGame'
import { LEARN, ME, isNewcomer } from './first'

const ask = (path) => fetch(`${API_URL}${path}`).then((r) => r.json())

// Not in the middle of somebody else's match, which a second tab may find.
const isFree = (game) => !game.players || game.over || game.players[0].name === ME

// What they are called, for the Play screen. Easy to begin with.
function welcome({ name, avatar }) {
  if (name.toLowerCase() === NEMESIS_NAME.toLowerCase()) return `${NEMESIS_NAME} is the computer. Pick another name.`
  store('lastSetup', { game: '301', legs: 1, doubleOut: false, players: [
    { name, avatar, is_ai: false, ai_level: 'Beginner' },
    { name: NEMESIS_NAME, avatar: NEMESIS_AVATAR_ID, is_ai: true, ai_level: 'Beginner' },
  ] })
  store('avatarMap', { ...load('avatarMap', {}), [name]: AVATARS.some((a) => a.id === avatar) ? avatar : 'pubguy' })
  return null
}

function First({ again, onDone }) {
  const game = useGame()
  return <FirstGame game={game} again={again} onDone={(who) => {
    const problem = who ? welcome(who) : null
    if (!problem) onDone()
    return problem
  }} />
}

export default function WithLesson({ children }) {
  const [stage, setStage] = useState(() => (isNewcomer() ? 'asking' : 'app'))     // asking | lesson | app
  useEffect(() => {
    if (stage !== 'asking') return undefined
    let gone = false
    Promise.all([ask('/config'), ask('/game')])
      .then(([config, game]) => config.source === 'arcade' && isFree(game), () => false)
      .then((yes) => { if (!gone) setStage(yes ? 'lesson' : 'app') })
    return () => { gone = true }
  }, [stage])
  useEffect(() => {
    const learn = () => setStage('lesson')
    window.addEventListener(LEARN, learn)
    return () => window.removeEventListener(LEARN, learn)
  }, [])
  if (stage === 'asking') return null
  // Somebody with a game set up here has a name already.
  if (stage === 'lesson') return <First again={!!load('lastSetup', null)} onDone={() => setStage('app')} />
  return children
}
