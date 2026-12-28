import { useState } from 'react'
import { sound } from '../cinematic/audio'
import { post } from '../config/api'
import { homeScreen } from '../gameInfo'
import Dialog from './Dialog'
import Upright from './Upright'

// The way out of a game on the main screen. Every stage of one needs it in
// reach, so also put it on anything that covers the buttons along the top.
export default function EndGame({ game, onNavigate, className = 'btn' }) {
  const [asking, setAsking] = useState(false)
  const end = () => {
    sound.stop()   // nobody needs the rest of the rules, or of a walk-on
    post('/game/end')
    onNavigate(homeScreen(game))
  }
  return (
    <>
      <Upright />
      <button type="button" className={className} onClick={() => setAsking(true)}>End game</button>
      {asking && (
        <Dialog title="End this game?" onClose={() => setAsking(false)}>
          <p className="text-mute">{game.tour ? 'The match stops here and doesn’t count. You can play it again.' : 'The game stops here and no result is saved.'}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-go text-[1.375rem]" onClick={end}>End game</button>
            <button type="button" className="btn" onClick={() => setAsking(false)}>Keep playing</button>
          </div>
        </Dialog>
      )}
    </>
  )
}
