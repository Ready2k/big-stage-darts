// What is said around the darts in broadcast view: walk-ons, the face-off, and
// winning a leg, a set or the match. Names go in lines of their own, so the rest
// can be recorded in advance (scripts/make_caller_pack.py) and is never late.

import { pubLines } from './pubSpeech.js'

const mate = (text, delivery = 'plain') => ({ text, delivery, who: 'mate' })
const big = (text) => ({ text, delivery: 'big' })

// How each arena starts the evening, brings a player on, and brings on the next.
const ARENA_LINES = {
  home: ['Right, you lot. Settle down!', 'Coming through, from the kitchen...', 'And next, through that door...'],
  club: ['Order, please! Best of order!', 'Next up, to the oche...', 'And, from the other end of the bar...'],
  medium: ['Ladies and gentlemen!', 'Please welcome, to the stage...', 'And now... their opponent!'],
  large: ['Good evening! And welcome, to the biggest stage of them all!', 'Please welcome, to the stage...', 'And now... their opponent!'],
}
const ONE_OF_MANY = 'And now...'   // with three players or more there is no "opponent"

export const openLine = (venue) => big(ARENA_LINES[venue][0])
export const welcomeLine = (venue) => big(ARENA_LINES[venue][1])
export const nextLine = (venue, players) => big(players > 2 ? ONE_OF_MANY : ARENA_LINES[venue][2])
export const nameLine = (name) => ({ text: `${name}!`, delivery: 'roar' })
export const nickLine = (nick) => big(`${nick}!`)

// The commentator on the more unusual entrances.
export const ENTRANCE_REMARKS = {
  auto: mate('They’ll be here all night at this rate.', 'warm'),
  rookie: mate('Oh, bless. This one can’t get to the oche fast enough.', 'warm'),
  legend: mate('Look at that. They could do this all day.', 'warm'),
  techno: mate('I can feel that one in my fillings!', 'excited'),
  rock: mate('Somebody check the insurance.', 'warm'),
}

export const FACE_OFF = {
  first: mate('These two have never met. That changes tonight.', 'tense'),
  level: mate('It doesn’t get any closer than this. They’re dead level.', 'tense'),
  revenge: mate('A rivalry, renewed. And one of them is out for revenge.', 'tense'),
}
export const faceOffLine = (h2h) => (
  h2h.never_met ? FACE_OFF.first : h2h.a_wins === h2h.b_wins ? FACE_OFF.level : FACE_OFF.revenge)

const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth']
const LAST = 'latest'   // should a match ever go on longer than that
export const nth = (n) => NTH[n - 1] ?? LAST
export const wonLine = (what, n) => big(`And the ${nth(n)} ${what}...`)   // then the name
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)
// Into the next one: "Second leg." "Sam." "To throw first!"
export const nextUpLine = (what, n) => big(`${NTH[n - 1] ? capital(NTH[n - 1]) : 'Next'} ${what}.`)
export const starterLine = (name) => big(`${name}.`)
export const THROWS_FIRST = big('To throw first!')
export const MATCH_WON = big('And the match!')
export const FINAL_WON = big('And the title!')
export const GAME_DRAWN = big('And the game... is a draw!')
export const LEG_DRAWN = big('And that leg... is a draw!')
// Nobody has finished in 60 darts each (hooks/useLimitCalls.js).
export const LIMIT = {
  asking: big('That’s the limit, and nobody has finished! How do you want to settle it?'),
  bull: big('Nearest the bull wins. One dart each!'),
  more: big('Nine more darts each!'),
  level: big('Level! Throw again.'),
  nearest: big('And that is the nearest!'),
  lowest: big('The lowest score takes it!'),
}
export const SET_REMARK = mate('Oh, that was special. The set is in the bag!', 'excited')

// The highlights after a match: how they start, a remark for each kind of moment
// (src/highlights.py names the kinds), and what comes before the winning visit.
export const REEL_OPEN = mate('That was some match. Let’s see the best of it again.', 'warm')
export const REEL_LAST = mate('And this... is how it was won.', 'tense')
export const REEL_REMARKS = {
  max: [mate('Three in the treble twenty. You can’t do better than that!', 'excited'), mate('Never gets old, does it?', 'excited')],
  nine: [mate('Nine darts. I may never see that again!', 'excited')],
  finish: [mate('Ice cold, that finish.', 'excited'), mate('And that’s how you close out a leg.', 'excited')],
  big: [mate('What a visit that was!', 'excited'), mate('That’s proper scoring.', 'excited'), mate('Listen to that crowd!', 'excited')],
  event: [mate('Ouch. That one hurt!', 'excited'), mate('No mercy. None at all!', 'excited')],
  best: [mate('Lovely darts, those.', 'warm'), mate('That was a good spell.', 'warm'), mate('A visit to be proud of.', 'warm')],
}

// Every line above without a name in it.
export const showLines = () => [
  ...Object.values(ARENA_LINES).flat().map(big), big(ONE_OF_MANY),
  ...Object.values(ENTRANCE_REMARKS), ...Object.values(FACE_OFF),
  ...[...NTH, LAST].flatMap((n) => [big(`And the ${n} leg...`), big(`And the ${n} set...`)]),
  ...[...NTH.keys(), NTH.length].flatMap((i) => [nextUpLine('leg', i + 1), nextUpLine('set', i + 1)]), THROWS_FIRST,
  ...pubLines(), MATCH_WON, FINAL_WON, GAME_DRAWN, LEG_DRAWN, ...Object.values(LIMIT), SET_REMARK, REEL_OPEN, REEL_LAST, ...Object.values(REEL_REMARKS).flat(),
]
