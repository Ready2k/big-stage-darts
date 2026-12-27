import { useEffect, useState } from 'react'
import Avatar from './Avatar'
import * as hall from '../cinematic/hall'
import { sound } from '../cinematic/audio'
import { ROOMS } from '../cinematic/rooms'
import { nameLine, nth, wonLine } from '../cinematic/showSpeech'
import { getAvatar } from '../config/avatars'
import { venueOf } from '../config/venues'
import { cupKit, legNews } from '../gameInfo'

const LASTS = 6200   // ms
const PAPER = Array.from({ length: 36 }, (_, i) => ({ left: `${(i * 37) % 100}%`, animationDelay: `${((i * 13) % 20) / 10}s`, background: ['#f2e6c6', '#c4222e', '#17784a', 'var(--mine)'][i % 4] }))

// The scoreboard view's celebration of a leg or set: the winner, the crowd and
// their walk-on tune, for as long as the caller needs. Clicks go through to the
// board. Give it a key per leg. The broadcast view has a scene (show.js).
export default function LegWon({ game, avatarMap }) {
  const [{ what, n, winner, title }] = useState(() => legNews(game))
  const [shown, setShown] = useState(true)
  const player = game.players[winner], quiet = player.is_ai
  const persona = getAvatar(avatarMap[player.name])
  const venue = venueOf(game), { name } = player, { theme } = persona

  useEffect(() => {
    let on = true
    const still = () => on
    hall.setRoom(ROOMS[venue].sound)
    hall.shout(quiet ? 'applause' : 'roar', quiet ? 0.7 : 0.9, still)
    if (!quiet) hall.drop(theme, still, true)
    // A moment later, because App.jsx has yet to queue "Game shot!".
    const timers = [setTimeout(() => {
      for (const l of [wonLine(what, n), nameLine(name)]) sound.say(l.text, { ...l, priority: true })
    }, 100), setTimeout(() => { setShown(false); hall.fade(1) }, LASTS)]
    return () => { on = false; timers.forEach(clearTimeout); hall.hush(); hall.fade(0.4) }
  }, [venue, quiet, theme, what, n, name])

  if (!shown) return null
  const score = game.players.map((p) => p[`${what}s`])
  return (
    <div className="leg-won fixed inset-0 z-40 grid place-items-center overflow-hidden pointer-events-none bg-pit/60" style={{ '--mine': persona.bg }}>
      {!quiet && PAPER.map((style, i) => <i key={i} style={style} />)}
      <div className="leg-won-card flex flex-col items-center gap-3 rounded-lg bg-sisal text-ink px-10 py-7 text-center max-w-[90vw]">
        <Avatar id={avatarMap[name]} kit={cupKit(game, name)} pose={quiet ? 'proud' : 'celebrate'} className="w-36 h-36" />
        <p className="font-score font-bold leading-none text-7xl sm:text-8xl">{title}</p>
        <p className="font-score font-semibold text-3xl sm:text-4xl">{`${nth(n).replace(/^./, (c) => c.toUpperCase())} ${what}, ${name}`}</p>
        {score.length === 2 && <p className="font-score font-semibold text-2xl text-dim">{`${game.players[0].name} ${score[0]}, ${game.players[1].name} ${score[1]}`}</p>}
      </div>
    </div>
  )
}
