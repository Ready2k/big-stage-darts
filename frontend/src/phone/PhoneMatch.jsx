import { useEffect, useState } from 'react'
import Avatar from '../components/Avatar'
import LimitChoices from '../components/LimitChoices'
import ModeBoard from '../components/ModeBoard'
import { checkoutText, gameTitle, hasModeBoard, lastThrower, limitSoon, panelScore, panelSub, shortLabel } from '../gameInfo'
import BigShow from './BigShow'
import DartPicker from './DartPicker'
import FixDart from './FixDart'
import PhonePub from './PhonePub'
import PhoneScores from './PhoneScores'
import PhoneThrow from './PhoneThrow'
import PhoneRules from './PhoneRules'
import PhoneTurn from './PhoneTurn'
import PhoneEnd from './PhoneEnd'
import Segmented from '../components/Segmented'
import Flame from '../play/Flame'
import { isHot, stakeOf } from '../play/read'
import { setSoundOn, soundOn } from './noise'
import { useAsk } from './useAsk'

// Ready-made messages, by how the last visit went.
const LINES = {
  cheer: {
    poor: ['Shake it off!', 'Next one’s yours', 'Unlucky, keep going', 'You’ve got this', 'Plenty of darts left', 'Head up!'],
    good: ['Great darts!', 'What a visit!', 'Lovely throwing', 'You’re on fire', 'More of that!', 'Class, that'],
    bust: ['So close!', 'Happens to everyone', 'You’ll get it next time', 'Right idea, unlucky', 'Go again!', 'Still in this!'],
    waiting: ['Come on!', 'You’ve got this', 'Take your time', 'Believe!', 'Nice and steady', 'Big one now!'],
  },
  jibe: {
    poor: ['Was that the wall?', 'My nan throws straighter', 'The board is over there', 'Eyes open this time', 'Were you aiming?', 'Try the other hand'],
    good: ['Blind luck, that', 'Do it again, then', 'Who taught you that?', 'Even a stopped clock…', 'Don’t get used to it', 'Show-off'],
    bust: ['Maths is hard, eh?', 'Too many, love', 'Thanks for the breather', 'Need a calculator?', 'Greedy!', 'So generous of you'],
    waiting: ['Any day now', 'Mind the ceiling', 'No pressure', 'Still thinking?', 'We’re getting old here', 'Don’t miss'],
  },
}

const subLine = (game, p) => panelSub(game, p) ?? (game.pub ? '' : null) ?? (p.darts ? `Average ${p.avg.toFixed(1)}` : 'No average yet')

function Legs({ game, player }) {
  if (game.legs_to_win <= 1) return null
  if (game.sets_to_win > 1) return <span className="block">Sets {player.sets}, legs {player.legs} of {game.legs_to_win}</span>
  return <span>{player.legs} of {game.legs_to_win} legs</span>
}

function SoundSwitch() {
  const [on, setOn] = useState(soundOn)
  return <button type="button" className="btn px-3 shrink-0" aria-pressed={on} onClick={() => { setSoundOn(!on); setOn(!on) }}>Sound {on ? 'on' : 'off'}</button>
}

// What to go for, or what is about to happen. Arcade mode keeps its place when there's nothing to say.
function Stake({ game, name, finish }) {
  const stake = finish ? { text: `Finish: ${finish}` } : stakeOf(game) ?? (game.turn_points && !game.bull ? { text: `${game.turn_points} so far` } : null)
  const whose = game.players[game.current]
  return (
    <p className={`min-h-7 font-score font-bold leading-7 text-center -my-1 ${whose.name === name ? 'text-2xl' : 'text-xl truncate'} ${stake?.danger ? 'text-[#ff9b92]' : ''}`}>
      {stake && <span className={`inline-block ${stake.danger ? 'play-danger' : ''}`}>{whose.name === name ? '' : `${whose.name}: `}{stake.text}</span>}
    </p>
  )
}

function Messages({ ask, party, kind, visit }) {
  const { error, send } = useAsk(ask)
  const [text, setText] = useState('')
  const [tone, setTone] = useState('cheer')
  const [resting, setResting] = useState(false)
  useEffect(() => {
    if (!resting) return undefined
    const timer = setTimeout(() => setResting(false), 3000)
    return () => clearTimeout(timer)
  }, [resting])
  if (party.rules.jibes === 'off') return null

  const say = async (line) => {
    setResting(true)
    if (await send('jibe', { text: line, cheer: tone === 'cheer' })) setText((t) => (t.trim() === line ? '' : t))
  }
  // Three at a time, a different three after each visit.
  const lines = LINES[tone][kind]
  const shown = [0, 1, 2].map((i) => lines[(visit * 3 + i) % lines.length])
  return (
    <section className="flex flex-col gap-2">
      <h2 className="sr-only">Send a message</h2>
      <Segmented label="Kind of message" value={tone} onChange={setTone} options={[['cheer', 'Cheer'], ['jibe', 'Jibe']]} />
      <div className="flex flex-wrap gap-2">
        {shown.map((l) => <button key={l} type="button" className="btn font-medium text-left" disabled={resting} onClick={() => say(l)}>{l}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) say(text.trim()) }}>
        <input id="jibe" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} autoComplete="off"
          aria-label={`Write your own ${tone}`} placeholder="Write your own" className="field flex-1" />
        <button className="btn" disabled={resting || !text.trim()}>Send</button>
      </form>
      <p role="status" className="text-mute min-h-6">{error ?? (resting ? 'It’s on the main screen' : '')}</p>
    </section>
  )
}

export default function PhoneMatch({ ask, name, party, game, avatars, mayControl, onShow }) {
  const { busy, error, send } = useAsk(ask)
  const { players, current } = game
  const index = players.findIndex((p) => p.name === name)
  const me = players[index]
  const thrower = players[current]
  const others = players.filter((_, i) => i !== index)

  // The darts last thrown, and whose they are.
  const visit = game.display_turn ?? []
  const by = players[game.turn?.length ? current : lastThrower(game)]
  const total = visit.reduce((sum, d) => sum + (d.points || 0), 0)
  const bust = /BUST(?!S)/.test(game.message || '')
  const isX01 = (game.mode ?? 'X01') === 'X01'
  const kind = !visit.length || by.name === name ? 'waiting' : bust ? 'bust' : total >= 60 ? 'good' : 'poor'
  const oche = !!game.arcade && !game.pub       // the board is on this phone, with the scores above it
  const finish = current === index && checkoutText(game)
  const { review } = game

  const title = (
    <div className="flex flex-wrap items-center justify-end gap-2 -mb-1">
      <h1 className="text-mute font-semibold mr-auto">{gameTitle(game)}</h1>
      {game.arcade && <SoundSwitch />}
      <BigShow onShow={onShow} className="shrink-0" />
      <PhoneRules game={game} className="shrink-0" />
    </div>
  )

  return (
    <div className={`flex flex-col flex-1 ${oche ? 'gap-2.5' : 'gap-4'}`}>
      {!game.arcade && title}
      <PhoneTurn game={game} name={name} avatars={avatars} small={oche} />
      {oche && <PhoneScores game={game} name={name} avatars={avatars} />}
      {game.arcade && !game.asking && !game.table?.voting && (
        <>
          {oche && <Stake game={game} name={name} finish={checkoutText(game)} />}
          <PhoneThrow ask={ask} name={name} party={party} game={game} avatars={avatars} />
        </>
      )}
      {/* In arcade mode the board and the finger under it need the height. */}
      {game.arcade && title}
      {oche && limitSoon(game) && <p className="font-semibold">{limitSoon(game)}</p>}
      {me && !oche && (panelScore(game, me) !== '' || subLine(game, me)) && (
        <section aria-label="Your score" className={`rounded-lg px-5 ${game.pub ? 'py-3 grid grid-cols-[1fr_auto] items-center gap-x-4' : 'py-4'} bg-panel`}>
          <h2 className="font-semibold text-lg">You{!game.pub && isHot(game, index) && <Flame className="w-5 h-7 ml-2 -mt-1" />}</h2>
          {panelScore(game, me) !== '' && <p className={`font-score font-bold leading-[0.9] tabular-nums ${game.pub ? 'text-7xl col-start-2 row-start-1 row-span-2' : 'text-[clamp(96px,34vw,150px)]'}`}>{panelScore(game, me)}</p>}
          <p className="flex flex-wrap justify-between gap-x-4"><span>{subLine(game, me)}</span><Legs game={game} player={me} /></p>
          {limitSoon(game) && <p className="font-semibold mt-1">{limitSoon(game)}</p>}
          {finish ? <p className="font-score font-bold text-2xl mt-1">Finish: {finish}</p>
            : current === index && stakeOf(game) && <p className="font-score font-bold text-2xl mt-1">{stakeOf(game).text}</p>}
        </section>
      )}

      {game.pub && <PhonePub ask={ask} name={name} party={party} game={game} />}
      {game.asking && !game.pub && (
        <section className="flex flex-col gap-2">
          <h2 className="font-score font-bold text-2xl">{mayControl ? 'How do you want to settle it?' : 'The players are choosing how to settle it'}</h2>
          {mayControl && <LimitChoices game={game} busy={busy} send={(choice) => send('settle', { choice })} />}
          {error && <p role="alert" className="font-semibold">{error}</p>}
        </section>
      )}

      {!oche && <ul className="flex flex-col gap-2">
        {others.map((p) => (
          <li key={p.name} className={`flex items-center gap-3 rounded-md ${p === thrower ? 'bg-sisal text-ink p-2' : p.state?.out ? 'opacity-45' : ''}`}>
            <Avatar id={avatars[p.name]} className="w-11 h-11" />
            <span className="flex-1 min-w-0">
              <span className="block font-semibold truncate">{p.name}{!game.pub && isHot(game, players.indexOf(p)) && <Flame className="w-4 h-6 ml-2 -mt-1" />}</span>
              <span className={`block text-[15px] leading-tight ${p === thrower ? 'text-dim' : 'text-mute'}`}>{subLine(game, p)} <Legs game={game} player={p} /></span>
            </span>
            <span className="font-score font-bold text-4xl tabular-nums">{panelScore(game, p)}</span>
          </li>
        ))}
      </ul>}
      {/* The last column is the score, which is already above. */}
      {hasModeBoard(game) && game.mode !== 'Killer' && !(oche && game.mode === 'Cricket') && (
        <div className={game.mode === 'Halve It' ? '' : '[&_tr>:last-child]:hidden'}><ModeBoard game={game} hot={current} /></div>
      )}

      {visit.length > 0 && (
        <div className="flex items-center gap-3 border-y-2 border-dashed border-line py-2">
          <p className="flex-1">
            {by.name === name ? 'You' : by.name}: <strong className="font-semibold">{visit.map((d) => shortLabel(d.label)).join(', ')}</strong>
            {bust ? ' bust' : isX01 ? ` for ${total}` : ''}
          </p>
          {mayControl && <FixDart ask={ask} game={game} />}
        </div>
      )}

      <Messages ask={ask} party={party} kind={kind} visit={Math.floor((game.dart_seq ?? 0) / 3)} />
      {mayControl && <PhoneEnd ask={ask} className="mt-auto" />}

      {review && mayControl && (
        <div role="dialog" aria-modal="true" aria-label="Did we miss a dart?" className="fixed inset-0 z-40 bg-panel overflow-auto p-5">
          <div className="max-w-xl mx-auto flex flex-col gap-4">
            <h2 className="title">Did we miss a dart?</h2>
            <p>We saw {review.darts.map(shortLabel).join(' and ')} from {review.player}. If there was another one, pick it.</p>
            <DartPicker busy={busy} onPick={(dart) => send('review', { dart })} />
            <button type="button" className="btn-go" disabled={busy} onClick={() => send('review', { none: true })}>No, it bounced out</button>
            {error && <p role="alert" className="font-semibold">{error}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
