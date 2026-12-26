import { useEffect, useReducer, useRef, useState } from 'react'
import { sound, unlockAudio } from './audio'
import { cinPlayersOf } from './cinPlayers'
import ShowStage from './ShowStage'
import { BLANK, makeShow } from './show'
import { venueOf } from '../config/venues'

// The match's best moments over the whole window, for the scoreboard view. The
// broadcast view plays them on its own stage.
export default function Highlights({ game, moments, avatarMap, onClose }) {
  const box = useRef(null), stage = useRef(null)
  const [scene, setScene] = useReducer((s, patch) => ({ ...s, ...patch }), BLANK)
  const [reel] = useState(() => ({
    venue: venueOf(game), players: cinPlayersOf(game, avatarMap), moments, winner: game.players.findIndex((p) => p.name === game.winner),
  }))
  useEffect(() => {
    if (!box.current.open) box.current.showModal()
    unlockAudio()
    const show = makeShow({ ui: setScene, getArena: () => stage.current.arena(), getActors: () => stage.current.actors() })
    show.play('reel', reel).then((done) => { if (done) box.current?.close() })
    return () => { show.stop(); sound.stop() }
  }, [reel])
  return (
    <dialog ref={box} aria-label="Match highlights" onClose={onClose}
      className="m-0 w-screen h-dvh max-w-none max-h-none bg-pit text-sisal overflow-hidden">
      <ShowStage ref={stage} players={reel.players} scene={scene} playing />
      <button type="button" className="btn absolute top-4 right-4 z-30" onClick={() => box.current.close()}>Back to the result</button>
    </dialog>
  )
}
