import { useEffect, useState } from 'react'
import { CoachSays } from '../components/Drill'
import { Chance, GoHome, Progress, Venue } from '../components/TourPlan'
import TourRoad from '../components/TourRoad'
import { getAvatar } from '../config/avatars'
import { throwFirst } from '../config/tour'
import { useAsk } from './useAsk'

// Your own career. Starting a match puts it on the board and moves this phone
// to it. The ranking and the career's figures are on the main screen.
export default function PhoneTour({ ask, name, party, game, avatars, mayStart, onGo }) {
  const { busy, error, send } = useAsk(ask)
  const [career, setCareer] = useState(null)
  const [problem, setProblem] = useState(null)
  const [picked, setPicked] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [visit, setVisit] = useState(0)     // goes up to fetch again
  // Look again whenever a match starts, ends or has been counted.
  const board = !game ? 'free' : `${game.mode}${game.over}${!!game.tour?.says}`
  useEffect(() => {
    let live = true
    ask('career').then(({ data, error: failed }) => { if (live) { setCareer(data ?? null); setProblem(failed ?? null) } })
    return () => { live = false }
  }, [ask, board, visit])

  if (problem) return <p role="alert">{problem}</p>
  if (!career) return <p className="text-mute">Finding you on the road…</p>
  const playing = !!game && !game.over && !game.practice
  const live = playing && game.tour?.player === career.name
  const host = !live && !mayStart ? `Only the host can start a match. That’s ${party.people[0].name}.` : null
  const play = async (venue) => { if (await send('career/play', { venue })) onGo() }
  const shared = { live, blocked: (playing && !live) || !!host, busy, error: error ?? host, onPlay: play, onBack: onGo }

  if (career.needs) {
    return (
      <div className="flex flex-col gap-5 flex-1">
        <h1 className="title text-[34px]">Let me see you throw first</h1>
        <CoachSays text={throwFirst(career)} />
        {(shared.error || shared.blocked) && <p role="status" className="font-semibold">{shared.error ?? 'A match is being played. Finish it or end it first.'}</p>}
        {live ? <button type="button" className="btn-go" onClick={onGo}>Back to the leg</button>
          : <button type="button" className="btn-go" disabled={busy || shared.blocked} onClick={() => play(null)}>Throw a leg of 501</button>}
      </div>
    )
  }
  const index = picked ?? career.night?.venue ?? career.at
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-mute font-semibold">No. {career.place} in the world</p>
        <h1 className="title text-[34px] text-balance">{career.title}</h1>
      </div>
      <CoachSays text={career.text} />
      <Venue career={career} index={index} {...shared} onLeave={() => setLeaving(true)} />
      <TourRoad career={career} look={getAvatar(avatars[name]).look} picked={index} onPick={setPicked} />
      <Progress career={career} />
      <Chance career={career} />
      {leaving && career.night && (
        <GoHome career={career} busy={busy} onClose={() => setLeaving(false)}
          onGo={async () => { setLeaving(false); setPicked(null); if (await send('career/leave')) setVisit(visit + 1) }} />
      )}
    </div>
  )
}
