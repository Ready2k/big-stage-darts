// The throwing hand on the main screen, over one of its boards. Phones have
// their own (phone/PhoneThrow.jsx), without sound and only for their player.
import { sound } from '../cinematic/audio'
import { post } from '../config/api'
import { getAvatar } from '../config/avatars'
import { cupKit } from '../gameInfo'
import { wearKit } from '../config/looks'
import Hurry from './Hurry'
import Oche from './Oche'

const send = async (x_mm, y_mm, seq) => !!(await post('/arcade/throw', { x_mm, y_mm, seq }))?.ok

// `input` is from useBoardInput(); nothing is drawn outside arcade mode.
export default function HandHere({ input, game, avatarMap, half, wait }) {
  if (!input.arcade) return null
  const { name } = game.players[game.current]
  return (
    <>
      <Oche game={game} half={half} wait={wait} onThrow={send} look={wearKit(getAvatar(avatarMap[name]).look, cupKit(game, name))}
        onRelease={(how) => { if (how === 'clean') navigator.vibrate?.(10); (game.mode === 'Killer' ? sound.gunshot() : sound.whoosh()) }}
        onLand={() => { navigator.vibrate?.(25); sound.thud() }} />
      {!wait && <Hurry game={game} onHurry={() => post('/arcade/hurry')} />}
    </>
  )
}
