// Special gear and walk-ons, earned by playing. Any human player on this computer
// earns them for everyone here. Characters that already have a piece keep it.
import { useSyncExternalStore } from 'react'
import { load, store } from './storage.js'
import { VENUES } from './venues.js'
import { WALK_ONS, WALK_ON_FROM } from './walkons.js'

const howToOpen = (step) =>
  (step === 'champion' ? 'Win the world final on the tour' : `Open ${VENUES.find((v) => v.id === step).name} on the tour`)

const GEAR = [
  { part: 'hat', option: 'crown', name: 'The crown', how: 'Win a cup',
    earned: (game, humans) => humans.includes(game.tournament?.champion) },
  { part: 'print', option: 'flames', name: 'The flames shirt', how: 'Hit a 180',
    earned: (game, humans) => (game.players ?? []).some((p) => humans.includes(p.name) && p.maxima > 0) },
  { part: 'barrel', option: '#d9a93a', name: 'Gold barrels', how: 'Finish on 100 or more',
    earned: (game, humans) => game.last_finish?.checkout >= 100 && humans.includes(game.last_finish.player) },
  // The server knows the careers, so these come back even in a new browser.
  ...Object.entries(WALK_ON_FROM).map(([id, step]) => ({
    part: 'walkOn', option: id, name: `“${WALK_ONS[id][0]}” walk-on`, how: howToOpen(step),
    earned: (game) => !!game.tour_opened?.includes(step),
  })),
]

// Arcade mode is easier, so what is earned there only counts there.
let key = 'earnedGear'
const idOf = (gear) => `${gear.part}:${gear.option}`
const listeners = new Set()
const kept = () => { const ids = load(key, []); return Array.isArray(ids) ? ids : [] }
let earned = kept()

export function gearFor(arcade) {
  const wanted = arcade ? 'arcadeGear' : 'earnedGear'
  if (key === wanted) return
  key = wanted
  earned = kept()
  listeners.forEach((tell) => tell())
}

export function learnGear(ids) {
  const fresh = ids.filter((id) => !earned.includes(id))
  if (!fresh.length) return
  earned = [...earned, ...fresh]
  store(key, earned)
  listeners.forEach((tell) => tell())
}

// The ids of everything earned, for sharing it with phones.
const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell) }
export const useGear = () => useSyncExternalStore(subscribe, () => earned)

// Records whatever this game state has just earned. Returns the new pieces.
export function earnGear(game) {
  if (!game) return []
  const everyone = [...(game.players ?? []), ...(game.tournament?.players ?? [])]
  const humans = everyone.filter((p) => !p.is_ai).map((p) => p.name)
  const fresh = GEAR.filter((g) => !earned.includes(idOf(g)) && g.earned(game, humans))
  learnGear(fresh.map(idOf))
  return fresh
}

// How to earn an option that is still locked, or null when it can be picked.
export function lockedBy(part, option) {
  const gear = GEAR.find((g) => g.part === part && g.option === option)
  return gear && !earned.includes(idOf(gear)) ? gear.how : null
}
