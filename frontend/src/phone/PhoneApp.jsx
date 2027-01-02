import { useEffect, useRef, useState } from 'react'
import Caricature from '../art/Caricature'
import Segmented from '../components/Segmented'
import { AVATARS, NEMESIS_NAME, draftOf, getAvatar, withGuests } from '../config/avatars'
import { TOUR_AVATARS } from '../config/tour'
import Join from './Join'
import PhoneLobby from './PhoneLobby'
import PhoneIntro from './PhoneIntro'
import PhoneCoach from './PhoneCoach'
import PhonePractice from './PhonePractice'
import PhoneMatch from './PhoneMatch'
import PhoneResult from './PhoneResult'
import PhoneStats from './PhoneStats'
import PhoneTour from './PhoneTour'
import PhonePlayer from './PhonePlayer'
import Ending from '../pub/Ending'
import Unlocked from '../pub/Unlocked'
import { useMoment } from './useMoment'
import { usePhone } from './usePhone'

const TABS = [['Game', 'Game'], ['Tour', 'Tour'], ['Coach', 'Coach'], ['Stats', 'Stats'], ['My player', 'My player']]
// On its own, in the app, a phone has the same three places as the big screen.
const PLACES = [['Game', 'Play'], ['Tour', 'Career'], ['Party', 'Party'], ['My player', 'Me']]
const CAREER = [['Tour', 'Tour'], ['Coach', 'Coach'], ['Stats', 'Stats']]
const SHOUTS = { 180: ['180!', 'proud'], bust: ['Bust!', 'wince'], leg: ['Game shot!', 'celebrate'], set: ['Game shot, and the set!', 'celebrate'], win: ['Game shot!', 'celebrate'],
  bull: ['Nearest wins!', 'celebrate'], lowest: ['Lowest wins!', 'celebrate'],
  pubOver: ['That’s the game!', 'celebrate'], ace: ['Hole in one!', 'celebrate'], dog: ['You woke the dog!', 'wince'], goose: ['The goose has it!', 'wince'], bang: ['BANG!', 'wince'], woken: ['Who’s down there?', 'wince'],
  pen: ['What a pen!', 'celebrate'], ram: ['Not the ram!', 'wince'],
  matchOver: ['That’s the match!', 'celebrate'], shanghai: ['Shanghai!', 'celebrate'], lastOne: ['Last one standing!', 'celebrate'],
  knockout: ['Knocked out!', 'defeated'], bustOut: ['Bust out!', 'defeated'], caught: ['Back to zero!', 'wince'],
  draw: ['It’s a draw!', 'idle'], legDraw: ['Leg drawn!', 'idle'] }

// `me` is shown when a moment is nobody's.
function Shout({ moment, me, avatars }) {
  const persona = getAvatar(avatars[moment.name ?? me])
  const [usual, pose] = SHOUTS[moment.kind], text = moment.text ?? usual
  return (
    <div role="status" className="animate-pop fixed inset-0 z-50 flex flex-col items-center justify-center text-center text-ink p-6" style={{ background: persona.bg }}>
      <Caricature look={persona.look} pose={pose} className="h-[48dvh] max-w-full" />
      <p className="mt-4 rounded-lg bg-sisal px-6 py-3">
        <span className={`block font-score font-bold leading-none ${text.length > 12 ? 'text-5xl' : 'text-7xl'}`}>{text}</span>
        {moment.name && <span className="block font-score font-bold text-2xl mt-1">{moment.name === me ? 'That was you' : moment.name}</span>}
        {moment.by && moment.by !== moment.name && <span className="block font-semibold mt-1">{moment.by === me ? 'Your work' : `By ${moment.by}`}</span>}
      </p>
    </div>
  )
}

// Someone new gets a character to be going on with, until they make their own.
const starters = AVATARS.filter((a) => a.name !== NEMESIS_NAME)
const anyCharacter = () => {
  return draftOf(starters[Math.floor(Math.random() * starters.length)])
}

// The iPhone app shows these pages too, with the game running on the phone itself
// (src/ios). It brings its own `useLink` to that game and its own first page; there,
// `party.alone` is true, and `onShow` turns the phone into the main screen.
export default function PhoneApp({ useLink = usePhone, Welcome = Join, onShow }) {
  const { session, setSession, state, online, ask } = useLink()
  const [tab, setTab] = useState('Game')
  const game = state?.game
  const { moment, winning, skip } = useMoment(game, session?.name)

  // Start, end and result all happen on the Game tab, so go there for them.
  const stage = !game ? 'lobby' : game.practice ? 'practice' : game.over && !winning ? 'result'
    : state.party.intro ? 'intro' : 'match'
  const [seenStage, setSeenStage] = useState(stage)
  if (stage !== seenStage) { setSeenStage(stage); setTab(seenStage === 'practice' && stage === 'lobby' ? 'Coach' : tab === 'Party' ? 'Party' : 'Game') }

  const name = session?.name
  const nameless = !!state && !state.characters[name]
  const dressed = useRef(false)
  useEffect(() => {
    if (!nameless || dressed.current) return
    dressed.current = true
    ask('character', anyCharacter())
  }, [nameless, ask])

  if (!session) return <Welcome ask={ask} onJoined={setSession} />
  if (!state) {
    return (
      <main className="min-h-dvh grid place-items-center p-6 text-center">
        <div className="flex flex-col gap-4">
          <p className="text-xl">{online ? 'Joining…' : 'Can’t reach the game. Is it still open on the main screen?'}</p>
          {!online && <button type="button" className="btn" onClick={() => setSession(null)}>Join again</button>}
        </div>
      </main>
    )
  }

  const { party } = state
  const me = party.people.find((p) => p.name === name)
  const shared = {
    ask, name, party, game, onShow,
    avatars: withGuests(game?.tour ? TOUR_AVATARS : {}, state.characters),
    mayStart: party.rules.start === 'anyone' || !!me?.host,
    mayControl: !!me?.host || !!game?.players.some((p) => p.name === name),
  }
  const tabs = party.alone ? PLACES : TABS
  const onCareer = party.alone && CAREER.some(([id]) => id === tab)
  const isOn = (t) => t === tab || (onCareer && t === 'Tour')
  const Stage = { lobby: PhoneLobby, practice: PhonePractice, intro: PhoneIntro, match: PhoneMatch, result: PhoneResult }[stage]

  return (
    <div className="h-dvh flex flex-col max-w-xl mx-auto">
      {!online && <p role="alert" className="bg-treble text-white font-semibold text-center px-4 py-2">Lost the game. Trying again…</p>}
      <main key={tab + stage} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-5 pb-4 flex flex-col">
        {onCareer && <Segmented label="Career" value={tab} onChange={setTab} options={CAREER} className="mb-4 shrink-0" />}
        {(tab === 'Game' || tab === 'Party') && <Stage {...shared} kind={party.alone ? (tab === 'Party' ? 'party' : 'darts') : undefined} onTour={() => setTab('Tour')} />}
        {tab === 'Tour' && <PhoneTour {...shared} onGo={() => setTab('Game')} />}
        {tab === 'Coach' && <PhoneCoach {...shared} onGo={() => setTab('Game')} />}
        {tab === 'Stats' && <PhoneStats {...shared} />}
        {tab === 'My player' && <PhonePlayer {...shared} onLeave={() => { ask('leave', {}); setSession(null) }} />}
      </main>
      <nav aria-label="Phone menu" className={`grid ${party.alone ? 'grid-cols-4' : 'grid-cols-[repeat(4,1fr)_auto]'} gap-1 bg-pit px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]`}>
        {tabs.map(([t, label]) => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-current={isOn(t) ? 'page' : undefined}
            className={`min-h-12 px-2 rounded-md font-semibold ${isOn(t) ? 'bg-sisal text-ink' : 'text-sisal'}`}>{label}</button>
        ))}
      </nav>
      {moment?.kind === 'unlocked' ? <Unlocked moment={moment} me={name} onSkip={skip} />
        : moment?.kind === 'ending' ? <Ending cast={moment.cast} players={game.players} avatars={shared.avatars} onDone={skip} />
        : moment && <Shout moment={moment} me={name} avatars={shared.avatars} />}
    </div>
  )
}
