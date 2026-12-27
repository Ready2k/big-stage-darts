import { getAvatar } from '../config/avatars'
import { wearKit } from '../config/looks'
import { walkOnOf } from '../config/walkons'
import { cupKit } from '../gameInfo'
import { COLORS } from './colors'

// Map a live game player + chosen avatar into the broadcast `pl` shape.
function toCinPlayer(p, idx, avatarMap, kit) {
  const av = getAvatar(avatarMap[p.name])
  return {
    name: p.name,
    nick: av.name,
    look: wearKit(av.look, kit),
    color: COLORS[idx] || COLORS[0],
    cardBg: av.bg,
    theme: av.theme,
    walkOn: walkOnOf(av),
    catchphrase: av.catchphrase || null,
  }
}

// Everybody in a match, as the show draws them.
export const cinPlayersOf = (game, avatarMap) => game.players.map((p, i) => toCinPlayer(p, i, avatarMap, cupKit(game, p.name)))
