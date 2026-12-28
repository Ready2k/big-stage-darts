// MC / commentary line bank for the cinematic broadcast. pickLine(event, ctx)
// returns a short caller string for an event, with anti-repeat so the same line
// never fires twice in a row for a given event. Keep lines SHORT — they're spoken
// by sound.say() or sound.remark() and shouldn't pile up.
//
// Strings wrapped in <speak>…</speak> are parsed by the SSML processor in
// audio.js — prosody/emphasis/break tags shape how they sound. Plain strings
// still work for simple cases.
//
// ctx fields used (all optional): name, need, total, target, label, leader,
// victim, killer, foe.

const fill = (tpl, ctx) =>
  tpl.replace(/\{(\w+)\}/g, (_, k) => (ctx?.[k] != null ? String(ctx[k]) : ''))

// Each event → an array of templates. {name} etc. are filled from ctx.
const LINES = {
  // Turn handover — punchy, MC-style, variety of openers. No breaks: these fire
  // every visit, so dead air here drags the whole match.
  turnIntro: [
    '{name} to throw.',
    'Up steps {name}.',
    '{name} to the oche!',
    'Here comes {name}.',
    'Over to {name}.',
  ],
  // A big visit (X01), said by the commentator once the caller has called it.
  visitTotal: [
    'Get in there!',
    'Lovely darts!',
    'What a visit from {name}!',
    'Oh, that\'s class!',
    'That is serious scoring!',
    'Beautiful throwing, {name}!',
    'The crowd love that one!',
  ],
  // A close finish attempt missed (hit the single of the target double, or adjacent double)
  checkoutMissClose: [
    'Just missed it! So close, {name}.',
    'Agonising! That deserved to go in.',
    'Rattled the wire! It\'s coming, {name}.',
    'A whisker away! You\'ll get the next one.',
  ],
  // A general finish attempt missed (no close darts at double, or couldn't set up the double)
  checkoutMiss: [
    'Not this time. Another chance is coming.',
    'It got away. Keep believing, {name}.',
    'The door is still open. Stay calm.',
    'No finish yet, but {name} is right there.',
  ],
  // Getting behind the player who has just thrown. {name} is theirs.
  supportLow: [
    'Shake it off, {name}. The next one\'s yours.',
    'Even the best have those. Head up, {name}.',
    'Plenty of darts left. Stay with it, {name}.',
    'Deep breath, {name}. You\'ve got this.',
    'No harm done. Find your rhythm, {name}.',
    'Come on, {name}! We\'re all behind you.',
  ],
  supportGood: [
    'Nicely done, {name}. Keep that going.',
    'That\'s good, steady darts.',
    'Looking comfortable up there, {name}.',
    'Lovely rhythm, {name}!',
    'That\'s the way, {name}!',
  ],
  supportChase: [
    'Here comes the fightback, {name}!',
    'Don\'t count {name} out just yet!',
    'That\'s how you claw it back!',
    'Keep chipping away, {name}. It\'s working.',
  ],
  supportBust: [
    'Too many, but the right idea. Next time, {name}.',
    'Unlucky, {name}. It happens to the very best.',
    'Bust, but you\'re still in this, {name}.',
    'Shame. Reset and go again, {name}.',
  ],
  // Halve It: a player blanked the round and lost half their score. Fires a
  // lot (every blank round), so plenty of variety.
  halved: [
    '<speak><prosody pitch="-2st" rate="slow">Halved!</prosody> <break time="200ms"/> {name} drops to {score}.</speak>',
    '<speak><prosody pitch="-1st">Ohh, the chop comes down!</prosody> {name} — <prosody rate="slow">{score}.</prosody></speak>',
    '<speak>Cut in half! <break time="150ms"/> <prosody pitch="-1st">{name} back to {score}.</prosody></speak>',
    '<speak><prosody rate="slow" pitch="-2st">That\'s brutal.</prosody> {name} loses half — {score}.</speak>',
    '<speak>Nothing on the board — <emphasis level="strong">halved!</emphasis> {name} on {score}.</speak>',
  ],
  // Gotcha: a player was caught and knocked back to zero.
  gotchaCatch: [
    '<speak><prosody pitch="+2st">Gotcha!</prosody> <break time="200ms"/> {victim} — <prosody rate="slow" pitch="-1st">back to zero.</prosody></speak>',
    '<speak><emphasis level="strong">Caught!</emphasis> {victim} loses the lot!</speak>',
    '<speak><prosody rate="fast" pitch="+1st">Gotcha!</prosody> All that work — <prosody pitch="-1st">gone.</prosody> Sorry, {victim}.</speak>',
    '<speak>Right on the number — <emphasis level="strong">{victim} goes back to nothing!</emphasis></speak>',
  ],
  // The lead changed hands.
  leadChange: [
    '<speak><emphasis level="strong">{leader}</emphasis> hits the front!</speak>',
    '<speak>And there\'s the lead change — <prosody pitch="+1st">{leader}</prosody> ahead!</speak>',
    '<speak><prosody rate="fast">{leader}</prosody> noses in front!</speak>',
    '<speak>New leader — <emphasis level="strong">{leader}!</emphasis></speak>',
  ],
  // A Killer player just armed.
  killerArm: [
    '<speak><prosody rate="fast" pitch="+2st">Locked and loaded!</prosody></speak>',
    '<speak><emphasis level="strong">{name}</emphasis> is <prosody pitch="+1st">armed and dangerous!</prosody></speak>',
    '<speak><prosody pitch="+1st">{name}</prosody> becomes a <emphasis level="strong">killer!</emphasis></speak>',
    '<speak>Watch out — <prosody rate="fast" pitch="+2st">{name} is live!</prosody></speak>',
  ],
  // A player was eliminated.
  eliminated: [
    '<speak><prosody pitch="-2st" rate="slow">{victim} is out!</prosody></speak>',
    '<speak>And that\'s <prosody pitch="-1st">{victim}</prosody> <emphasis level="strong">gone!</emphasis></speak>',
    '<speak><prosody rate="slow" pitch="-2st">Lights out</prosody> for {victim}!</speak>',
    '<speak><emphasis level="strong">{victim}</emphasis> is <prosody pitch="-2st">eliminated!</prosody></speak>',
  ],
  // A Cricket number was closed.
  cricketClose: [
    '<speak><emphasis level="moderate">{name}</emphasis> closes <prosody pitch="+1st">{label}!</prosody></speak>',
    '<speak><prosody pitch="+1st">{label}</prosody> shut down by {name}!</speak>',
    '<speak>That\'s <prosody pitch="+1st">{label}</prosody> closed for <emphasis level="moderate">{name}!</emphasis></speak>',
  ],
  // The recurring AI nemesis ("The Machine") trash-talks. Short + droppable —
  // these are flavour, never priority. ctx.name = the nemesis, ctx.foe = human.
  nemesis: [
    '<speak><prosody pitch="-2st" rate="0.9">The Machine does not miss.</prosody></speak>',
    '<speak><prosody pitch="-1st">Resistance is futile, {foe}.</prosody></speak>',
    '<speak>You cannot out-throw a machine.</speak>',
    '<speak><prosody pitch="-1st">{name}</prosody> is just warming up.</speak>',
    '<speak><prosody rate="0.85" pitch="-2st">Calculating your defeat, {foe}.</prosody></speak>',
    '<speak>The Machine has seen this leg before.</speak>',
  ],
  // The match is won.
  win: [
    '<speak><emphasis level="strong">{name} takes it!</emphasis> What a performance!</speak>',
    '<speak>And <emphasis level="strong">{name}</emphasis> <prosody pitch="+2st">is the champion!</prosody></speak>',
    '<speak><prosody rate="slow">It\'s all over</prosody> — <prosody pitch="+2st">{name} wins!</prosody></speak>',
    '<speak>What a <prosody pitch="+1st">finish</prosody> from <emphasis level="strong">{name}!</emphasis></speak>',
  ],
}

// In the iPhone and iPad app every line has to be a recording, and only the
// commonest names are (clips.js). So there a name is a part of its own, and the
// line still makes sense when it is left out.
const APART = {
  turnIntro: ['<speak>{name}. <break time="50ms"/> To throw.</speak>', '<speak>{name}. <break time="50ms"/> To the oche!</speak>'],
  visitTotal: ['<speak>What a visit! <break time="50ms"/> {name}!</speak>'],
  supportLow: ['Shake it off. The next one’s yours.', 'Even the best have those. Head up.', 'Plenty of darts left. Stay with it.', '<speak>Come on, <break time="30ms"/> {name}!</speak>'],
  supportGood: ['Nicely done. Keep that going.', '<speak>Lovely rhythm! <break time="50ms"/> {name}!</speak>'],
  supportChase: ['Here comes the fightback!', 'Keep chipping away. It’s working.'],
  supportBust: ['Too many, but the right idea. Next time.', 'Unlucky. It happens to the very best.', 'Shame. Reset and go again.'],
  halved: ['<speak>Halved! <break time="150ms"/> {name}!</speak>', 'Ohh, the chop comes down!', 'Cut in half!', 'That’s brutal. Half of it, gone.', 'Nothing on the board. Halved!'],
  gotchaCatch: ['<speak>Gotcha! <break time="150ms"/> {victim}! <break time="150ms"/> Back to zero.</speak>', 'Caught! They lose the lot!', 'Gotcha! All that work, gone.'],
  leadChange: ['<speak>New leader! <break time="100ms"/> {leader}!</speak>', 'And there’s the lead change!'],
  killerArm: ['<speak>{name}! <break time="100ms"/> Armed and dangerous!</speak>', 'Watch out! We have a killer!'],
  eliminated: ['<speak>Lights out! <break time="150ms"/> {victim}!</speak>', '<speak>{victim}. <break time="100ms"/> Eliminated!</speak>', 'And that’s another one gone!'],
  cricketClose: ['<speak>{label} closed!</speak>', '<speak>{name}. <break time="50ms"/> {label} shut down!</speak>'],
  win: ['<speak>It’s all over! <break time="150ms"/> {name}! <break time="150ms"/> What a performance!</speak>', 'What a finish! That is a champion’s performance!'],
}
let split = false
export const namesApart = () => split
export const keepNamesApart = () => { split = true }

const namesIn = (line) => /\{(name|victim|leader|foe)\}/.test(line)
const bankOf = (event) => (split ? [...LINES[event].filter((l) => !namesIn(l)), ...(APART[event] ?? [])] : LINES[event])

// The person can switch these extra lines off; score calls are not affected.
let on = true
try { on = localStorage.getItem('commentary') !== '0' } catch { /* storage blocked */ }
export const commentaryOn = () => on
export function setCommentaryOn(v) {
  on = v
  try { localStorage.setItem('commentary', v ? '1' : '0') } catch { /* storage blocked */ }
}

// The lines without a name in them, for the recordings made by
// scripts/make_caller_pack.py, and every line about one player, to get ready
// before a match.
export const EVENT_DELIVERY = {
  turnIntro: 'plain', visitTotal: 'excited', supportGood: 'excited', supportChase: 'excited',
  checkoutMissClose: 'warm', checkoutMiss: 'warm', supportLow: 'warm', supportBust: 'warm',
}
const RARE = { halved: 'warm', gotchaCatch: 'warm', eliminated: 'warm', leadChange: 'excited', killerArm: 'excited', cricketClose: 'excited', nemesis: 'low', win: 'excited' }
// Everything the app can say, without the names, for its recordings.
export const appCommentary = () => Object.entries({ ...EVENT_DELIVERY, ...RARE }).flatMap(([event, delivery]) =>
  [...LINES[event].filter((l) => !namesIn(l)), ...(APART[event] ?? [])]
    .flatMap((l) => (l.includes('{label}') ? [20, 19, 18, 17, 16, 15, 'Bull'] : ['']).map((label) => ({ text: fill(l, { label }), delivery }))))
export const commentatorLines = (name, isAi = false) => Object.entries(EVENT_DELIVERY).filter(([event]) => !isAi || /^(turn|visit)/.test(event)).flatMap(([event, delivery]) =>
  bankOf(event).filter((l) => l.includes('{name}') === (name != null))
    .map((l) => ({ text: fill(l, { name }), delivery, who: event === 'turnIntro' ? 'caller' : 'mate' })))

// Remember the last template index used per event so we never repeat it.
const lastIdx = {}

export function pickLine(event, ctx = {}) {
  const bank = bankOf(event)
  if (!on) return ''
  let i = Math.floor(Math.random() * bank.length)
  if (bank.length > 1 && i === lastIdx[event]) {
    i = (i + 1) % bank.length   // bump off a repeat
  }
  lastIdx[event] = i
  return fill(bank[i], ctx)
}
