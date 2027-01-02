// What each game mode puts on a scoreboard. Shared by the scoreboard view, the
// broadcast view and the winner screen so they never disagree.

import { startText } from './config/games.js'
import { walkOnsFrom } from './config/walkons.js'
import { verdictOf } from './pub/rules.js'

const MODE = (game) => game?.mode ?? 'X01'

// "Triple 20" → "T20". Backend labels: "Triple 20", "Double 16", "5",
// "Bullseye" (inner), "Bull" (outer), "Miss".
export function shortLabel(label) {
  if (!label) return ''
  if (label === 'Bullseye') return 'Bull'
  if (label === 'Bull') return '25'
  return label.replace(/^Triple /, 'T').replace(/^Double /, 'D')
}

export function checkoutText(game) {
  if (!game?.checkout) return null
  const path = Array.isArray(game.checkout) ? game.checkout : [game.checkout]
  return path.map((d) => (d === 'DBull' ? 'Bull' : d)).join('  ')
}

export function gameTitle(game) {
  const legs = game.sets_to_win > 1 ? `, first to ${game.sets_to_win} sets`
    : game.legs_to_win > 1 ? `, first to ${game.legs_to_win} legs` : ''
  if (game.tour) return game.tour.title + legs
  if (MODE(game) !== 'X01') return (game.mode_label || game.mode) + legs
  const checkIn = { double: 'double in, ', master: 'master in, ' }[game.check_in] ?? ''
  return `${game.start_score}, ${checkIn}${game.double_out ? 'double out' : 'straight out'}${game.handicap ? ', handicap' : ''}${legs}`
}

// Who throws after this visit, or undefined when there's nobody else.
export function nextUp(game) {
  const { players, current } = game
  for (let i = 1; i < players.length; i++) {
    const p = players[(current + i) % players.length]
    if (!p.state?.out && !p.state?.done) return p
  }
  return undefined
}

// A change in points, with its sign.
// What a tour match has just unlocked, as a sentence to add to the coach's words.
export function newWalkOns(game) {
  const names = walkOnsFrom(game.tour?.opened)
  return names.length ? ` New ${names.length > 1 ? 'walk-ons' : 'walk-on'} to pick: ${names.join(', ')}.` : ''
}

export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 'no change')

// Whether this game is a tie in the cup, rather than a friendly played while a
// cup happens to be in progress.
export function isCupTie(game) {
  const names = (game?.players ?? []).map((p) => p.name)
  return names.length === 2 && !game.tour && !!game.tournament?.rounds?.some((round) => round.some((m) =>
    m.a && m.b && names.includes(m.a.name) && names.includes(m.b.name)))
}

// The screen a match belongs to: where leaving it goes.
export const homeScreen = (game) => (game.tour ? 'tour' : 'play')

// The big number on a player's panel.
export function panelScore(game, p) {
  if (MODE(game) === 'Around the Clock') return p.state?.target ?? p.score
  if (MODE(game) === 'Killer') return p.state?.lives ?? p.score
  if (MODE(game) === 'The Cellar Job') return ''        // they are in it together
  return p.score
}

// The one fact that matters besides the score, or undefined for X01.
export function panelSub(game, p) {
  if (game.bull) {
    const i = game.players.indexOf(p), dart = game.bull.darts.find((d) => d.player === i)
    const text = dart ? howFar(dart) : game.bull.order.includes(i) ? 'One dart at the bull' : 'Not nearest'
    return text[0].toUpperCase() + text.slice(1)
  }
  const s = p.state ?? {}
  switch (MODE(game)) {
    case 'Cricket': return 'Points'
    case 'Around the Clock': return `${s.idx ?? 0} of 21 hit`
    case 'Killer':
      if (s.out) return 'Out'
      return `Lives left. Number ${s.number}, ${s.killer ? 'killer'
        : game.arm_mode === 'marks' ? `armed ${s.arm ?? 0} of 3` : 'not armed'}`
    case 'Gotcha': {
      const need = (game.target_score ?? 0) - (p.score ?? 0)
      return need > 0 ? `${need} to go` : undefined
    }
    case "Bob's 27": return s.out ? 'Bust out' : `Needs ${game.target}`
    case 'Scram': return s.role === 'blocker' ? 'Blocker: kill the board' : 'Scorer: points on open numbers'
    case 'Shanghai':
    case 'Halve It': return `Needs ${game.target}`
    case 'Baseball': return `Inning ${game.target ?? game.round}`
    case 'Count Up': return game.rounds ? `Round ${Math.min(game.round ?? 1, game.rounds)} of ${game.rounds}` : undefined
    case 'Crazy Golf': return s.done ? 'In the clubhouse' : s.strokes ? `${s.strokes} ${s.strokes === 1 ? 'stroke' : 'strokes'} on this hole` : 'On the tee'
    case 'The Cellar Job': return ''
    case 'Barrel Hunt': return s.out ? 'Out of beer' : `of ${s.all} left${s.rolls ? ', may roll one' : ''}`
    case 'Woolly Jumpers': return s.best ? `Best pen ${s.best}` : 'No sheep yet'
    case 'Hot Potato': return s.out ? 'Mashed' : p.score === 1 ? 'Last life' : 'Lives left'
    case 'Splat the Rat': return `${s.splats} ${s.splats === 1 ? 'rat' : 'rats'} splatted`
    case 'Tug of War': return `${game.table.teams[s.team]}, steps pulled`
    case 'Shove a Pint': return s.now ? `${s.now} on the mat now` : s.best ? `Best round ${s.best}` : 'Nothing on the mat'
    // Until there is an average to show.
    case 'X01': return game.handicap && !p.darts ? startText(p, game.double_out) : undefined
    default: return undefined
  }
}

// What a player has left in X01, as if they had started on the full score, so
// that players with different starts can be compared.
export const leftToGo = (game, p) => (game.handicap ? p.score * game.start_score / p.start : p.score)

// Goes up with every dart, and with every answer the players give at the limit.
export const step = (game) => (game?.dart_seq ?? 0) + (game?.choices ?? 0)

// The house rule in 301, 501 and 701: after 60 darts each, the players choose how
// to settle the leg (game.py). The rest of these say what to show around that.
export const isDraw = (game) => /is a draw/.test(game?.message || '')

// A warning when a leg is about to reach the limit, or null.
export function limitSoon(game) {
  const n = game.visits_left
  if (n == null || n > 3) return null
  return `${n === 1 ? 'Last visit' : `${n} visits left`} before the ${game.darts_limit}-dart limit`
}

// What the players can choose, as [id, label, what it means].
export function settleOptions(game) {
  const best = game.players[game.asking?.lowest]
  return [
    ['bull', 'Throw for the bull', 'One dart each, the nearest wins'],
    ['more', '9 more darts each', 'Then you choose again'],
    ...(best ? [['lowest', 'Lowest score wins', `${best.name}, with ${best.score} left`]] : []),
    ['draw', 'Call it a draw', game.legs_to_win > 1 || game.sets_to_win > 1 ? 'The leg counts for nobody' : 'Nobody wins'],
  ]
}

const howFar = (d) => (d.mm > 300 ? 'missed the board' : d.mm ? `${d.mm} mm from the bull` : 'dead centre')

// The line to show while they throw for the bull.
export function bullText(game) {
  const last = game.bull.darts.at(-1), next = game.players[game.current].name
  const before = last ? `${game.players[last.player].name}: ${howFar(last)}. ` : /^Level/.test(game.message || '') ? `${game.message}. ` : ''
  return `${before}${next}, one dart at the bull`
}

// Why a finished match has no winning dart, or null when it does.
export function howItEnded(game) {
  if (game.pub) return verdictOf(game)?.[1] ?? ''
  const nobody = `Nobody finished in ${game.darts_limit} darts each`
  if (game.drawn) return `${nobody}.`
  return { bull: `${nobody}. Nearest the bull won it.`, lowest: `${nobody}. The lowest score won it.` }[game.decided?.by] ?? null
}

// Killer: whether everyone has drawn a number on the wheel.
export const allSpun = (game) => game.players.every((p) => p.state?.spun)

// [label, value] pairs for the winner screen, only from fields the backend sends.
export function winStats(game, p) {
  if (!p) return []
  const dash = (v) => (v == null || v === '' ? '–' : v)
  const darts = ['Darts', dash(p.darts)]
  switch (MODE(game)) {
    case 'Cricket': return [['Points', dash(p.score)], darts]
    case 'Killer': return [['Lives left', dash(p.state?.lives)], ['Number', dash(p.state?.number)], darts]
    case 'Around the Clock': return [darts]
    case 'Baseball': return [['Runs', dash(p.score)], darts]
    case 'Crazy Golf': return [['Strokes', dash(p.score)], ['Holes in one', p.state.card.filter((n) => n === 1).length], darts]
    case 'The Cellar Job': return [darts]
    case 'Barrel Hunt': return [['Barrels left', dash(p.score)], darts]
    case 'Woolly Jumpers': return [['Points', dash(p.score)], ['Sheep penned', dash(p.state.penned)], ['Best pen', dash(p.state.best)], darts]
    case 'Hot Potato': return [['Lives left', dash(p.score)], ['Times mashed', dash(p.state.burns)], darts]
    case 'Splat the Rat': return [['Points', dash(p.score)], ['Rats splatted', dash(p.state.splats)], ['Best dart', dash(p.state.best)], darts]
    case 'Tug of War': return [['Steps pulled', dash(p.score)], darts]
    case 'Shove a Pint': return [['Points', dash(p.score)], ['Best round', dash(p.state.best)], darts]
    case 'X01': return [
      ['Average', dash(p.avg)],
      ...(game.handicap ? [['Started on', p.start]] : []),
      ['180s', dash(p.maxima)],
      ['Checkouts', p.double_out && p.checkout_pct != null ? `${Math.round(p.checkout_pct)}%` : '–'],
      darts,
    ]
    default: return [['Score', dash(p.score)], darts]
  }
}

// The score in legs, or in sets, with the winner's first: [['Legs', '2–1']]. Empty for one leg.
export function matchScore(game, first = game.winner) {
  const what = game.sets_to_win > 1 ? 'sets' : game.legs_to_win > 1 ? 'legs' : null
  if (!what || game.players.length < 2) return []
  const players = [...game.players].sort((a, b) => (b.name === first) - (a.name === first) || b[what] - a[what])
  return [[what === 'sets' ? 'Sets' : 'Legs', players.map((p) => p[what]).join('–')]]
}

// The /api/game/new body that plays this exact game again.
export function rematchPayload(game) {
  const x01 = MODE(game) === 'X01'
  return {
    players: game.players.map((p) => ({
      name: p.name, is_ai: !!p.is_ai, ai_level: p.ai_level || 'Beginner',
      ...(game.handicap && { start: p.start, double_out: p.double_out }),
    })),
    mode: MODE(game),
    start_score: x01 ? game.start_score : (game.target_score ?? null),
    check_in: x01 ? game.check_in : 'straight',
    double_in: x01 ? !!game.double_in : false,
    double_out: x01 ? !!game.double_out : true,
    // Extra innings raise a tied Baseball game's rounds, so don't copy those.
    rounds: game.mode === 'Baseball' ? 9 : ['Count Up', 'Shanghai'].includes(game.mode) ? game.rounds : null,
    lives: game.lives ?? null,
    killer_in: game.arm_mode ?? null,
    legs_to_win: game.legs_to_win,
    sets_to_win: game.sets_to_win,
    venue: game.venue,
    ...game.rules,      // a party game's own
  }
}

// Modes with a per-number or per-round board as well as the main scores.
export const hasModeBoard = (game) => ['Cricket', 'Baseball', 'Killer', 'Halve It'].includes(game?.mode)

// Who threw the visit that has just ended.
export const lastThrower = (game) => game.last_thrower ?? game.current

// Who has just won a leg: whoever threw last, unless it was settled another way.
export const legWinner = (game) => game.decided?.winner ?? lastThrower(game)
// How a leg was settled, when it wasn't by finishing.
export const SETTLED = { bull: 'Nearest!', lowest: 'Lowest!' }

// The leg or set that has just ended: its number, and what comes next.
export function legNews(game) {
  const count = (what) => game.players.reduce((sum, p) => sum + (p[what] ?? 0), 0)
  const set = /wins the set/.test(game.message || '')
  const n = set ? count('sets') : count('legs') + (game.legs_drawn ?? 0)
  return { what: set ? 'set' : 'leg', n, winner: legWinner(game), title: SETTLED[game.decided?.by] ?? 'Game shot' }
}

// Our own cameras can't see a dart yet, so nobody should throw. A phone doesn't
// know the settings (`config`) and goes by what the cameras say.
export function camerasBusy(game, config) {
  const state = game?.cameras?.state
  if (!game || game.over || state === 'ready' || state === 'none') return false
  return config ? config.source === 'native' && config.cameras_present !== false : !!state
}

// True once Autodarts says the last visit's darts are out of the board. A
// computer player's darts were never in it, so they stay on show. In arcade mode
// nobody's were, and the server clears them all after a moment.
export function dartsPulled(game) {
  if (game.arcade) return !!game.arcade.pulled && !game.over
  const ad = game.autodarts
  if (!ad?.connected || ad.awaiting_takeout || game.over || game.turn?.length) return false
  return /finished|reset/i.test(ad.event || '') && !game.players[lastThrower(game)]?.is_ai
}

const DARTBOARD_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]

function getAdjacentNumbers(num) {
  if (num === 25) return []
  const idx = DARTBOARD_ORDER.indexOf(num)
  if (idx === -1) return []
  const prev = DARTBOARD_ORDER[(idx - 1 + 20) % 20]
  const next = DARTBOARD_ORDER[(idx + 1) % 20]
  return [prev, next]
}

// Backend hit labels are human strings: "Triple 20", "Double 16", "5",
// "Bullseye" (D-bull), "Bull" (outer), "Miss".
export function parseHitLabel(label) {
  if (!label) return null
  if (label === 'Bullseye') return { mult: 2, num: 25 }
  if (label === 'Bull') return { mult: 1, num: 25 }
  if (label === 'Miss') return { mult: 0, num: 0 }
  const m = label.match(/^(Double|Triple)?\s*(\d+)$/)
  if (!m) return null
  return { mult: m[1] === 'Double' ? 2 : m[1] === 'Triple' ? 3 : 1, num: parseInt(m[2], 10) }
}

// Whether an X01 visit that began on `startScore` had a dart at a double, and
// whether one came close.
export function analyzeCheckoutAttempt(disp, startScore) {
  let score = startScore
  let doubleShots = 0
  let closeDoubleShots = 0

  for (const d of disp) {
    const isDoubleScore = (score >= 2 && score <= 40 && score % 2 === 0) || score === 50
    if (isDoubleScore) {
      doubleShots++
      const targetNum = score === 50 ? 25 : score / 2
      const hit = parseHitLabel(d.label)
      if (hit) {
        // Close = the target's own bed (single/treble of the same number, or
        // the outer bull under D-bull), or wired into an adjacent double.
        if (hit.num === targetNum) {
          closeDoubleShots++
        } else if (hit.mult === 2 && getAdjacentNumbers(targetNum).includes(hit.num)) {
          closeDoubleShots++
        }
      }
    }
    const points = d.points || 0
    if (score - points >= 2 || score - points === 0) {
      score -= points
    }
  }

  return { attempted: doubleShots > 0, close: closeDoubleShots > 0 }
}

// How a player takes the visit that has just ended: { index, pose } or null.
// `prev` is the game state before it. Poses are drawn by art/Caricature.jsx.
export function reactionTo(prev, game) {
  if (!prev?.players || !game?.players || game.over || game.pub || step(game) <= step(prev)) return null
  const visit = game.display_turn ?? []
  if (game.turn?.length || !visit.length) return null
  if (/wins the (leg|set)/.test(game.message || '')) return { index: legWinner(game), pose: 'celebrate' }
  // A choice, or a dart at the bull.
  if (isDraw(game) || prev.bull || (game.choices ?? 0) > (prev.choices ?? 0)) return null
  const index = lastThrower(game)
  const player = game.players[index]
  if (/BUST(?!S)/.test(game.message || '')) return { index, pose: 'wince' }
  if (MODE(game) !== 'X01') return null
  if (player.maxima > (prev.players[index]?.maxima ?? 0)) return { index, pose: 'proud' }
  const startScore = player.score + visit.reduce((sum, d) => sum + (d.points || 0), 0)
  return player.double_out && analyzeCheckoutAttempt(visit, startScore).attempted ? { index, pose: 'sulk' } : null
}

// A player's kit in the cup being played, or undefined outside a cup tie.
export const cupKit = (game, name) =>
  (isCupTie(game) ? game.tournament.players?.find((p) => p.name === name)?.kit : undefined)
