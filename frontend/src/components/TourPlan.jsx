// One player's career on the tour, from src/tour.py. Shown on the Tour screen and
// on phones.
import Avatar from './Avatar'
import Dialog from './Dialog'
import { COACH_NAME } from '../config/coach'
import { lockedBy } from '../config/gear'
import { tourId } from '../config/tour'
import { WALK_ONS, WALK_ON_FROM } from '../config/walkons'

const sentence = (s) => s[0].toUpperCase() + s.slice(1)
const midSentence = (s) => s[0].toLowerCase() + s.slice(1)

// What there is still to earn by opening a venue, or by winning the world final.
function walkOnsToEarn(step) {
  const names = Object.keys(WALK_ON_FROM).filter((id) => WALK_ON_FROM[id] === step && lockedBy('walkOn', id)).map((id) => WALK_ONS[id][0])
  return names.length ? `${names.length > 1 ? 'new walk-ons' : 'a new walk-on'}: ${names.join(', ')}.` : null
}

export function Chance({ career }) {
  return (
    <p className={career.chance ? 'font-semibold' : 'text-mute'}>
      {career.chance ? 'You have a second chance: lose a match and you can play it again.'
        : `Finish a session with ${COACH_NAME} and you can replay the next match you lose.`}
    </p>
  )
}

export function Progress({ career }) {
  const { venues, at, points } = career
  const next = venues[at + 1]
  if (!next) return <p className="font-semibold">{points} points. Every venue is open.</p>
  const share = (points - venues[at].at) / (next.at - venues[at].at)
  return (
    <div className="w-full max-w-lg">
      <div className="h-3.5 rounded-full bg-pit overflow-hidden"><div className="h-full rounded-full bg-sisal" style={{ width: `${Math.max(3, 100 * share)}%` }} /></div>
      <p className="mt-1.5">{points} points. {next.name} opens at {next.at}.</p>
    </div>
  )
}

// One venue: who is waiting there, and the button that starts or carries on a night.
export function Venue({ career, index, blocked, live, busy, error, onPlay, onLeave, onBack }) {
  const v = career.venues[index]
  const { night } = career
  const tonight = night?.venue === index
  const round = tonight ? night.round : 0
  const forOpening = !v.open && walkOnsToEarn(v.id)
  const forWinning = index === career.venues.length - 1 && walkOnsToEarn('champion')
  return (
    <section aria-label={v.name} className="rounded-lg bg-sisal text-ink p-5 sm:p-6 flex flex-col gap-3.5">
      <div>
        <h2 className="font-score font-bold text-4xl leading-none">{v.name}</h2>
        <p className="mt-2">{v.about}</p>
      </div>
      <ol className="flex flex-col gap-2">
        {v.route.map((foe, n) => {
          const beaten = n < round
          return (
            <li key={foe.id} className={`flex items-center gap-3 rounded-md p-2 ${tonight && n === round ? 'bg-ink/10' : ''} ${beaten ? 'opacity-55' : ''}`}>
              <Avatar id={tourId(foe.id)} className="w-12 h-12" />
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-lg leading-tight">{foe.name}</span>
                <span className="block text-dim">{v.route.length > 1 ? `${sentence(foe.round)}, averages` : 'Averages'} {foe.average.toFixed(0)}</span>
              </span>
              <span className="text-right text-dim leading-tight">{beaten ? 'Beaten' : v.open && <>You win<br /><b className="text-ink">{Math.round(foe.odds * 100)} in 100</b></>}</span>
            </li>
          )
        })}
      </ol>
      <p>{v.won ? 'Won before' : 'Prize'}: {midSentence(v.prize)}. Winning it all is worth {v.points.at(-1)} points{v.points.length > 2 ? `, going out first ${v.points[0]}` : `, losing ${v.points[0]}`}.</p>
      {(forOpening || forWinning) && (
        <p>{forOpening && `Opening it earns ${forOpening} `}{forWinning && `Winning it all earns ${forWinning}`}</p>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-auto">
        {live ? <button type="button" className="btn-go" onClick={onBack}>Back to the match</button>
          : !v.open ? <p className="font-semibold text-lg">Opens in {v.at - career.points} points.</p>
            : night && !tonight ? <p className="font-semibold text-lg">Finish the night at {career.venues[night.venue].name} first.</p>
              : (
                <button type="button" className="btn-go" disabled={busy || blocked} onClick={() => onPlay(index)}>
                  {!tonight ? v.go : round ? `Play the ${v.route[round].round}` : 'Play the first match'}
                </button>
              )}
        {tonight && !live && <button type="button" className="btn-quiet" disabled={busy || blocked} onClick={onLeave}>Go home</button>}
      </div>
      {(error || (blocked && v.open)) && <p role="status" className="font-semibold">{error ?? 'A match is being played. Finish it or end it first.'}</p>}
      {v.others.length > 0 && <p className="text-dim">Also in the draw: {v.others.join(', ')}.</p>}
      {v.open && !night && v.points.length > 2 && <p className="text-dim">You can stop after any match and carry on another day.</p>}
    </section>
  )
}

export function GoHome({ career: { night, venues }, busy, onGo, onClose }) {
  const v = venues[night.venue]
  return (
    <Dialog title="Go home for the night?" onClose={onClose}>
      <p className="text-mute">{night.round
        ? `You keep ${v.points[night.round]} points for getting this far, and someone else plays the ${v.route[night.round].round}. To carry on another day instead, just leave it: your place is kept.`
        : 'You haven’t won a match yet, so the night doesn’t count and you can pick another venue.'}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-go text-[1.375rem]" disabled={busy} onClick={onGo}>Go home</button>
        <button type="button" className="btn" onClick={onClose}>Stay</button>
      </div>
    </Dialog>
  )
}
