// How long a match is: the most legs it can take. Offered for every game.
export const LENGTHS = [[1, 'One game'], [3, 'Best of 3'], [5, 'Best of 5']]
// Sets are made of those legs, so they are only offered with more than one.
export const SETS = [[1, 'No sets'], [3, 'Best of 3'], [5, 'Best of 5']]

// Head starts are for these.
export const X01 = ['301', '501', '701']
// How good somebody without enough saved darts is. The points behind each are
// GUESSES in src/handicap.py.
export const HOW_GOOD = [['new', 'New to darts'], ['casual', 'Plays a bit'], ['regular', 'Plays a lot'], ['strong', 'Very good']]
export const HOW_GOOD_DEFAULT = 'casual'
// What a head start comes to, for anything with a start and a double_out.
// `level` is the double_out of the game itself.
export const startText = (p, level) => `Starts on ${p.start}${level && !p.double_out ? ', any finish' : ''}`

// What the app shows first; the rest is under More games.
export const WELL_KNOWN = ['301', '501', 'Cricket', 'Around the Clock', 'Killer']

// Every game on offer, grouped as the menus show it. Phones list the same ones;
// src/party.py holds the rules a phone starts each of them with.
export const GAMES = [
  ['House classics', [
    ['301', 'Quick race to zero'],
    ['501', 'The championship classic'],
    ['701', 'For the long haul'],
  ]],
  ['Crowd pleasers', [
    ['Cricket', 'Close 20 to 15 and bull, own the board'],
    ['Killer', 'Take lives, last one standing. Best with 3+'],
    ['Shanghai', 'Single, double, treble: instant glory'],
    ['Around the Clock', '1 to 20 then bull, first one home'],
    ['Count Up', 'Pile it high, biggest total takes it'],
  ]],
  ['Pub legends', [
    ['Halve It', 'Miss the target, lose half your score'],
    ['Gotcha', 'Exact score wins. Catch ’em, reset ’em'],
    ['Baseball', 'Nine innings of runs, extras on a tie'],
    ["Bob's 27", 'The doubles gauntlet: survive or bust'],
    ['Scram', 'One blocks, one scores, then swap. 2 players'],
  ]],
  // Played on a board of their own (src/pub/), just for fun.
  ['Party games', [
    ['Crazy Golf', 'Roll the ball to your dart. Mind the dog'],
    ['The Cellar Job', 'Crack the safe together. Trust nobody'],
    ['Barrel Hunt', 'Find their beer before they find yours'],
    ['Woolly Jumpers', 'Three darts, one fence, a field of sheep'],
    ['Hot Potato', 'Pass it on before it goes bang'],
    ['Splat the Rat', 'They run on after every dart'],
    ['Tug of War', 'Two teams, one rope, lots of mud'],
    ['Shove a Pint', 'On the mat, or over the edge'],
  ]],
]
