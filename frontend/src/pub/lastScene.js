// How a party game ends before the result comes up: who is in the last scene and
// what it says. Pure; drawn by Ending.jsx on the main screen and on phones.
import { placeOf, verdictOf } from './rules.js'

export const RESULT_MS = 2600   // the last dart is looked at first
export const SAFE_BEATS = [900, 1900, 2900, 3900, 4900, 5700]     // four numbers, the handle, the door (ms)
export const CHASE_BEATS = [300, 3600, 7000]                      // the shout, how it ended, and they are gone

// The padlock (Unlocked.jsx): how long it stays, and what it says about the number just found.
export function unlocked({ table, moment, players }) {
  return { kind: 'unlocked', n: table.code[table.found - 1], code: table.code.slice(0, table.found), length: table.length,
    name: ['open', 'safe'].includes(moment.end) ? players[moment.who]?.name : undefined }
}

export const UNLOCKED_MS = 5200

const chase = (kind, first, second, rest) => ({ kind, words: [first, second], beats: CHASE_BEATS, ms: 8000, ahead: [], stay: [], ...rest })

// { kind, runners, stay, words, beats, ms }: `runners` and `stay` are players by
// their place in the game. Null when there is nobody to show.
export function endingOf(game) {
  if (!game?.pub || !game.over) return null
  const all = game.players.map((_, i) => i), won = game.players.findIndex((p) => p.name === game.winner)
  const others = all.filter((i) => i !== won), t = game.table
  if (game.mode === 'The Cellar Job') {
    const [title] = verdictOf(game) ?? []
    if (!title) return null
    const rest = all.filter((i) => i !== t.bent)
    const place = t.place ?? 'cellar', { shout } = placeOf(game)
    if (t.outcome === 'open') return { kind: 'safe', place, runners: rest, stay: t.bent == null ? [] : [t.bent], words: ['Quiet now…', title], beats: SAFE_BEATS, ms: 9600, code: t.code }
    if (t.won_by === 'crew') return chase('landlord', shout, title, { place, runners: [t.bent], stay: rest })
    if (t.won_by === 'inside') return chase('landlord', shout, title, { place, runners: rest, stay: [t.bent] })
    return chase('landlord', shout, title, { place, runners: all })
  }
  if (game.mode === 'Tug of War') {
    const team = (k) => all.filter((i) => game.players[i].state.team === k)
    return chase('mud', 'Into the mud with them!', verdictOf(game)[0], { runners: team(1 - t.won_by), stay: team(t.won_by) })
  }
  if (won < 0) return null
  const wins = `${game.winner} wins!`
  if (game.mode === 'Crazy Golf') return chase('dog', 'He’s off with the trophy!', wins, { runners: [...others, won] })
  if (game.mode === 'Barrel Hunt') return chase('barrels', 'Mind your backs!', wins, { runners: others, rider: won })
  if (game.mode === 'Hot Potato') return chase('potato', 'Coming through!', wins, { runners: others, stay: [won] })
  if (game.mode === 'Splat the Rat') return chase('rats', 'They want their cheese back!', wins, { runners: others, rider: won })
  if (game.mode === 'Shove a Pint') return chase('pints', 'Mind the pints!', wins, { runners: others, rider: won })
  return chase('sheep', 'They’re out!', wins, { runners: [...others, won] })
}
