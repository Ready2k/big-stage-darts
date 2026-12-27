// Reads a classic game (any mode but the party games) for the board: what the newest
// dart did, where to aim, what is at stake, and how every number stands. No screen
// code, so tests/test_play.mjs can go through every mode.
import { lastThrower, parseHitLabel, signed } from '../gameInfo.js'

export const HOT = 3        // darts in a row that count, before a player is on fire
export const isHot = (game, i) => (game.heat?.[i] ?? 0) >= HOT

const plain = (game) => !game?.pub && !game?.practice && !!game?.players
const mode = (game) => game.mode ?? 'X01'
const minus = (n) => signed(-n)
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`

// ── What the newest dart did ──
// { text, tone } bursts at the dart. `tone` is 'great', 'good', 'flat' (nothing
// happened) or 'bad'. `end` is a banner over the board, for what happens rarely.
const flat = (text) => ({ text, tone: 'flat' })
const good = (text) => ({ text, tone: 'good' })
const great = (text) => ({ text, tone: 'great' })
const bad = (text) => ({ text, tone: 'bad' })

const points = (n) => (!n ? flat('Miss') : n >= 40 ? great(String(n)) : n >= 25 ? good(String(n)) : flat(String(n)))

function dartNews(prev, game, who, dart) {
  const p = game.players[who], q = prev.players[who]
  const s = p.state ?? {}, was = q.state ?? {}
  const up = p.score - q.score
  const visitOver = !game.turn?.length
  const total = game.display_turn.reduce((sum, d) => sum + (d.points || 0), 0)
  switch (mode(game)) {
    case 'X01':
      if (/BUST/.test(game.message)) return bad('Bust!')
      if (/to start\)/.test(game.message)) return flat('Not in yet')
      return { ...points(dart.points), end: visitOver && total >= 100 ? great(String(total)) : undefined }
    case 'Count Up': return { ...points(dart.points), end: visitOver && total >= 100 ? great(String(total)) : undefined }
    case 'Gotcha': {
      if (/BUST/.test(game.message)) return bad('Bust!')
      const caught = game.players.filter((o, i) => i !== who && !o.score && prev.players[i].score)
      if (caught.length) return { ...great('Gotcha!'), end: { ...great('Gotcha!'), sub: `${caught.map((o) => o.name).join(' and ')} back to zero` } }
      return points(dart.points)
    }
    case 'Cricket': {
      const key = Object.keys(s.marks).find((k) => s.marks[k] > was.marks[k])
      if (up) return great(`+${up}`)
      if (!key) return flat(parseHitLabel(dart.label)?.num ? 'No mark' : 'Miss')
      return s.marks[key] >= 3 ? great('Closed!') : good(count(s.marks[key] - was.marks[key], 'mark'))
    }
    case 'Around the Clock': return s.idx > was.idx ? good('Hit!') : flat('Missed')
    case 'Shanghai': return up ? (parseHitLabel(dart.label).mult === 3 ? great : good)(`+${up}`) : flat('Missed')
    case 'Baseball': {
      const extra = /EXTRA INNINGS/.test(game.message) ? { end: { ...great('Extra innings!'), sub: 'All square' } } : {}
      return { ...(up === 3 ? great('Home run!') : up ? good(count(up, 'run')) : flat('Missed')), ...extra }
    }
    case 'Killer': {
      const hurt = game.players.findIndex((o, i) => i !== who && o.state.lives < prev.players[i].state.lives)
      if (hurt >= 0) {
        const o = game.players[hurt]
        if (o.state.out) return { ...great('Out!'), end: { ...bad('Knocked out!'), sub: o.name } }
        return great(`${minus(prev.players[hurt].state.lives - o.state.lives)} ${o.name}`)
      }
      if (s.killer && !was.killer) return { ...great('Armed!'), end: { ...great('Armed!'), sub: `${p.name} is a killer` } }
      if (s.arm > was.arm) return good(`${s.arm} of 3`)
      return s.lives > was.lives ? good(`+${count(s.lives - was.lives, 'life').replace('lifes', 'lives')}`) : flat('Missed')
    }
    case 'Halve It': {
      if (/HALVED/.test(game.message) && q.score) return { ...flat('Missed'), end: { ...bad('Halved!'), halved: [q.score, p.score] } }
      return up ? (up >= 40 ? great : good)(`+${up}`) : flat('Missed')
    }
    case "Bob's 27":
      if (s.out) return { ...bad('Out!'), end: { ...bad('Bust out!'), sub: p.name } }
      return up > 0 ? great(`+${up}`) : up < 0 ? bad(minus(-up)) : flat('Missed')
    case 'Scram': {
      if (/ROLES SWAP/.test(game.message)) return { ...great('Board dead!'), end: { ...great('Swap!'), sub: 'The blocker scores now' } }
      if (up) return (up >= 40 ? great : good)(`+${up}`)
      const n = parseHitLabel(dart.label)?.num
      if (game.killed.length > prev.killed.length) return great(`${n === 25 ? 'Bull' : n} is dead`)
      return flat(game.killed.includes(n) ? 'Already dead' : 'Missed')
    }
    default: return null
  }
}

// Whether a leg of this game ends with a winning dart, and not after so many rounds.
export const lastDartWins = (game) => !['Count Up', 'Shanghai', 'Halve It', 'Baseball', "Bob's 27", 'Scram'].includes(mode(game))

// { text, tone, end?, pos, who }, or null when no dart has just landed.
export function newsOf(prev, game) {
  if (!plain(prev) || !plain(game) || mode(prev) !== mode(game) || prev.over || prev.bull || game.asking && prev.asking) return null
  if ((game.dart_seq ?? 0) <= (prev.dart_seq ?? 0) || prev.players.length !== game.players.length) return null
  const dart = game.display_turn?.at(-1), who = lastThrower(game)
  if (!dart) return null
  const won = game.over || /wins the (leg|set)/.test(game.message || '')
  const news = won ? great(/SHANGHAI/.test(game.message) ? 'Shanghai!' : lastDartWins(game) ? 'Game shot!' : `${game.winner ?? game.message.match(/^(.*) wins the/)[1]} wins!`) : dartNews(prev, game, who, dart)
  return news && { ...news, pos: dart.pos ?? null, who }
}

// ── Where to aim ──
// What single darts are worth, as beds: 'S5' is a single, 5 the whole number,
// 'D*' and 'T*' any double or treble, 25 the whole bull and 'DBull' its middle.
const BEDS = [...Array.from({ length: 20 }, (_, i) => i + 1).flatMap((n) => [[`S${n}`, n], [`D${n}`, 2 * n], [`T${n}`, 3 * n]]), ['Bull', 25], ['DBull', 50]]
const single = (label) => (/^\d+$/.test(label) ? `S${label}` : label)

// Which beds of a Shanghai this visit has hit already.
const shanghaiHits = (game) => new Set((game.turn ?? []).map((d) => parseHitLabel(d.label)).filter((h) => h?.num === game.target).map((h) => h.mult))
const BED_NAMES = { 1: ['S', 'single'], 2: ['D', 'double'], 3: ['T', 'treble'] }
function lastForShanghai(game) {
  const hit = shanghaiHits(game)
  return hit.size === 2 && game.turn.length === 2 ? [1, 2, 3].find((m) => !hit.has(m)) : null
}

// Gotcha: the rivals that one dart could send back to zero.
function catches(game) {
  const me = game.players[game.current]
  return game.players.filter((p) => p !== me && p.score > me.score)
    .map((p) => ({ name: p.name, by: p.score - me.score, beds: BEDS.filter(([, v]) => v === p.score - me.score).map(([b]) => b) }))
    .filter((c) => c.beds.length)
}

export function targetsOf(game) {
  const me = game.players?.[game.current ?? 0]
  if (!me || game.over || game.asking || game.pub) return []
  if (game.bull) return [25]
  const s = me.state ?? {}
  switch (mode(game)) {
    case 'X01': return game.checkout ? [single(game.checkout[0])] : game.double_in && !me.opened ? (game.check_in === 'master' ? ['D*', 'T*', 'DBull'] : ['D*', 'DBull']) : []
    case 'Gotcha': {
      const beds = catches(game).flatMap((c) => c.beds)
      return beds.length ? beds : game.checkout ? [single(game.checkout[0])] : []
    }
    case 'Cricket': return Object.entries(s.marks ?? {}).filter(([, m]) => m < 3).map(([k]) => Number(k))
    case 'Around the Clock': return s.target === 'Bull' ? [25] : Number(s.target) ? [Number(s.target)] : []
    case 'Shanghai': {
      const left = lastForShanghai(game)
      return left ? [`${BED_NAMES[left][0]}${game.target}`] : [game.target]
    }
    case 'Baseball': return game.target ? [game.target] : []
    case 'Killer':
      if (!s.killer) return [game.arm_mode === 'double' ? `D${s.number}` : s.number]   // arm on your own number
      // Rivals' numbers, and your own when it would heal you.
      return game.players.filter((p, i) => !p.state?.out && (i !== game.current || p.state?.lives < game.lives))
        .map((p) => p.state?.number).filter(Boolean)
    case 'Halve It': return game.target_seg ? [game.target_seg] : game.target === 'DBL' ? ['D*', 'DBull'] : ['T*']
    case "Bob's 27": return [game.target_seg === 25 ? 'DBull' : `D${game.target_seg}`]
    case 'Scram': return [20, 19, 18, 17, 16, 15, 25].filter((t) => !game.killed?.includes(t))
    default: return []
  }
}

// ── What is at stake ──
// One short line about whoever is throwing, or null: { text, danger }. It's shown to
// everybody, so it never says "you".
const NEEDS = { DBL: 'any double', TRB: 'any treble', BULL: 'the bull' }

export function stakeOf(game) {
  const me = game.players?.[game.current]
  if (!me || game.over || game.asking || game.bull || game.pub || game.practice) return null
  const s = me.state ?? {}, turn = game.turn ?? [], left = 3 - turn.length
  const last = left === 1 ? 'Last dart! ' : ''
  const say = (text, danger = false) => ({ text, danger })
  const hitIt = (what) => (left === 1 ? `Last dart! ${what[0].toUpperCase()}${what.slice(1)}` : `Hit ${what}`)
  switch (mode(game)) {
    case 'X01': return game.double_in && !me.opened ? say(`Start on a ${game.check_in === 'master' ? 'double or treble' : 'double'}`) : null
    case 'Halve It': {
      const n = { DBL: 'D', TRB: 'T' }[game.target]
      const hit = turn.some((d) => {
        const h = parseHitLabel(d.label)
        return n === 'D' ? h?.mult === 2 : n === 'T' ? h?.mult === 3 : h?.num === game.target_seg
      })
      if (hit) return say('Safe! Now pile it on')
      const lose = Math.floor(me.score / 2)
      return say(`${hitIt(NEEDS[game.target] ?? `a ${game.target}`)}${lose ? ` or lose ${lose}` : ''}`, left === 1 && lose > 0)
    }
    case "Bob's 27": {
      const value = game.target_seg === 25 ? 50 : 2 * game.target_seg
      const hit = turn.some((d) => { const h = parseHitLabel(d.label); return h?.num === game.target_seg && h.mult === 2 })
      if (hit) return say(`Safe! Every double adds ${value}`)
      const bed = game.target_seg === 25 ? 'the inner bull' : `double ${game.target_seg}`
      return say(`${hitIt(bed)} or ${me.score <= value ? 'it’s over' : `lose ${value}`}`, left === 1 || me.score <= value)
    }
    case 'Shanghai': {
      const bed = lastForShanghai(game)
      return bed ? say(`${BED_NAMES[bed][1]} ${game.target} wins it all!`.replace(/^./, (c) => c.toUpperCase()), true) : say(`Hit the ${game.target}s`)
    }
    case 'Gotcha': {
      const [c] = catches(game)
      return c ? say(`${c.by} catches ${c.name}`, true) : null
    }
    case 'Killer':
      if (!s.killer) return say(game.arm_mode === 'double' ? `Hit double ${s.number} to arm` : `${count(3 - (s.arm ?? 0), 'more mark')} on ${s.number} to arm`.replace(/^3 more marks/, '3 marks'))
      return say(s.lives === 1 ? `Last life! ${s.number} heals` : 'Go for the other numbers', s.lives === 1)
    case 'Around the Clock': return say(s.target === 'Bull' ? 'Hit the bull to win' : `Hit the ${s.target}`, s.target === 'Bull')
    case 'Baseball': return say(`${last}Inning ${game.target}: hit the ${game.target}s`)
    case 'Scram': return say(s.role === 'blocker' ? 'Kill the lit numbers' : 'Score on the lit numbers')
    case 'Cricket': {
      const pays = Object.keys(s.marks).filter((k) => s.marks[k] >= 3 && game.players.some((p) => p !== me && p.state.marks[k] < 3))
      return pays.length ? say(`${pays.sort((a, b) => b - a).map((k) => (k === '25' ? 'Bull' : k)).join(', ')} ${pays.length > 1 ? 'pay' : 'pays'}`) : say('Close the lit numbers')
    }
    case 'Count Up': {
      const best = Math.max(...game.players.filter((p) => p !== me).map((p) => p.score))
      return !Number.isFinite(best) || best <= me.score ? null : say(`${best - me.score} behind`)
    }
    default: return null
  }
}

// ── How every number stands ──
// { number: { fill, ink, dead, lives, max } }, drawn over the number ring.
const DONE = '#17784a', NOW = '#f2e6c6', INK = '#1b1a14'

export function numbersOf(game, colours) {
  if (!plain(game) || game.over || game.bull) return {}
  const me = game.players[game.current], s = me.state ?? {}
  const now = (n) => (n && n <= 20 ? { [n]: { fill: NOW, ink: INK } } : {})
  switch (mode(game)) {
    case 'Killer':
      return Object.fromEntries(game.players.map((p, i) => [p.state.number, {
        fill: colours[i % colours.length], ink: INK, dead: p.state.out, lives: p.state.lives, max: game.lives }]))
    case 'Around the Clock':
      return { ...Object.fromEntries(Array.from({ length: Math.min(20, s.idx ?? 0) }, (_, i) => [i + 1, { fill: DONE, ink: NOW }])), ...now(Number(s.target)) }
    case 'Cricket':
      return Object.fromEntries(Object.entries(s.marks ?? {}).filter(([k, m]) => k !== '25' && m >= 3).map(([k]) => [k,
        game.players.every((p) => p.state.marks[k] >= 3) ? { dead: true } : { fill: DONE, ink: NOW }]))
    case 'Scram': return Object.fromEntries((game.killed ?? []).filter((n) => n !== 25).map((n) => [n, { dead: true }]))
    case 'Shanghai':
    case 'Baseball': return now(game.target)
    case 'Halve It':
    case "Bob's 27": return now(game.target_seg)
    default: return {}
  }
}

// ── How far along a player is ── from 0 to 1.
export function progressOf(game, p) {
  const s = p.state ?? {}
  const best = Math.max(1, ...game.players.map((q) => q.score))
  switch (mode(game)) {
    case 'X01': return 1 - p.score / (game.handicap ? p.start : game.start_score)
    case 'Gotcha': return p.score / game.target_score
    case 'Around the Clock': return (s.idx ?? 0) / 21
    case 'Killer': return s.lives / game.lives
    case 'Cricket': return Object.values(s.marks ?? {}).reduce((a, m) => a + Math.min(3, m), 0) / 21
    default: return Math.max(0, p.score) / best
  }
}
