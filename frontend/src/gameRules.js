// How each game is played, for the rules card (with `say` for the caller) and for
// phones: { title, tagline, lines, say?, extra? }. It uses the live game, so round
// counts and start scores are right.
import { insideMan, PITCH, WITH_PHONES, howTo, isPub } from './pub/rules.js'

export function rulesFor(game) {
  const mode = game?.mode ?? 'X01'
  if (isPub(mode)) {
    const extra = game.phones?.length > 0 && WITH_PHONES[mode]
    return { title: mode, tagline: PITCH[mode], lines: howTo(game), extra: extra ? `${extra}${game.table.watch ? ` ${insideMan(game)}` : ''}` : undefined }
  }
  const rounds = game?.rounds
  switch (mode) {
    case 'Cricket':
      return {
        title: 'Cricket',
        tagline: 'Close it out',
        lines: [
          'Targets are 20, 19, 18, 17, 16, 15 and the bull.',
          'Three marks closes a number for YOU (single = 1, double = 2, treble = 3) — it stays open for everyone else.',
          'Once you have closed a number, more hits score its value as points — but only while an opponent still has it open.',
          'A number is dead (no points) once everyone has closed it.',
          'Win by closing all your numbers with the points lead (or level).',
        ],
        say: '<speak>Cricket. <break time="200ms"/> Close <prosody rate="fast">twenty down to fifteen</prosody> and the bull. Closing is per player. Score points on your closed numbers while an opponent is still open, <prosody rate="slow">then finish with the lead to win.</prosody></speak>',
      }
    case 'Around the Clock':
      return {
        title: 'Around the Clock',
        tagline: '1 → 20 → Bull',
        lines: [
          'Hit every number in order: 1 through 20, then the bull.',
          'Any single, double or treble of your target counts.',
          'First player to clear the bull wins.',
        ],
        say: '<speak>Around the Clock. <break time="200ms"/> Hit <prosody rate="fast">one through twenty</prosody> in order, then the bull. <prosody rate="slow">First to finish wins.</prosody></speak>',
      }
    case 'Shanghai':
      return {
        title: 'Shanghai',
        tagline: `Target 1 → ${rounds ?? 7}`,
        lines: [
          'Each round targets one number, climbing from 1.',
          'Single, double and treble of that number score.',
          `Highest total after ${rounds ?? 7} rounds wins…`,
          'Hit the single, double AND treble in one visit for an instant Shanghai!',
        ],
        say: '<speak>Shanghai. <break time="200ms"/> Hit the round number for points. <prosody rate="slow">Land a single, double and treble in one visit</prosody> to <emphasis level="strong">win outright.</emphasis></speak>',
      }
    case 'Killer': {
      const hard = game?.arm_mode === 'double'
      const armLine = hard
        ? 'Arm yourself: hit the DOUBLE of YOUR own number to become a killer.'
        : 'Arm yourself: land 3 hits on YOUR own number to become a killer (a treble arms you at once).'
      return {
        title: 'Killer',
        tagline: hard ? 'Last one standing · Hard' : 'Last one standing',
        lines: [
          'Everyone is given a number and a set of lives.',
          armLine,
          'Then hit an opponent\'s number to take lives — single 1, double 2, treble 3.',
          `Hurt? Once armed, hitting your OWN number heals you, up to ${game?.lives ?? 3} lives.`,
          'Lose all your lives and you\'re out. Last player alive wins.',
        ],
        say: hard
          ? '<speak>Killer. <break time="200ms"/> Arm on <prosody pitch="+1st">your own double</prosody>, then knock the lives off everyone else. <prosody rate="slow">Last one standing wins.</prosody> Hurt? Hit your own number to heal.</speak>'
          : '<speak>Killer. <break time="200ms"/> Hit your own number <prosody rate="fast">three times to arm</prosody>, then knock the lives off everyone else. <prosody rate="slow">Last one standing wins.</prosody> Hurt? Hit your own number to heal.</speak>',
      }
    }
    case 'Count Up':
      return {
        title: 'Count Up',
        tagline: `${rounds ?? 8} rounds`,
        lines: [
          'Every dart scores its face value.',
          'Pile on as many points as you can.',
          `Highest total after ${rounds ?? 8} rounds takes it.`,
        ],
        say: `<speak>Count Up. <break time="200ms"/> Score as many points as you can over <prosody rate="fast">${rounds ?? 8} rounds.</prosody> <prosody rate="slow">Highest total wins.</prosody></speak>`,
      }
    case 'Halve It':
      return {
        title: 'Halve It',
        tagline: 'Hit it or lose half',
        lines: [
          'Each round has a target: 20s, 16s, any double, 17s, 18s, any treble, 19s, then the bull.',
          'Darts that hit the target score their face value.',
          'Miss the target with ALL THREE darts and your score is HALVED.',
          'Highest total after the bull round wins.',
        ],
        say: '<speak>Halve It. <break time="200ms"/> Every round has a target. Hit it and score. <break time="250ms"/> Miss with all three darts, and <emphasis level="strong">half your score is gone.</emphasis> <prosody rate="slow">Highest total at the end wins.</prosody></speak>',
      }
    case 'Gotcha':
      return {
        title: 'Gotcha',
        tagline: `Race to exactly ${game?.target_score ?? 301}`,
        lines: [
          `Score UP from zero — first to EXACTLY ${game?.target_score ?? 301} wins.`,
          'Go past it and the visit is a bust — all three darts wiped.',
          "Land exactly on an opponent's score and they're knocked back to ZERO. Gotcha!",
        ],
        say: `<speak>Gotcha. <break time="200ms"/> Race to exactly <prosody pitch="+1st">${game?.target_score ?? 301}.</prosody> Overshoot and you bust. <break time="250ms"/> And if you land on an opponent's score — <emphasis level="strong">they go back to zero!</emphasis></speak>`,
      }
    case 'Baseball':
      return {
        title: 'Baseball',
        tagline: `${rounds ?? 9} innings`,
        lines: [
          `${rounds ?? 9} innings — in inning N, only the number N scores.`,
          'A single is 1 run, a double 2, a treble 3.',
          'Most runs after the final inning wins.',
          'Tied? Extra innings until someone cracks.',
        ],
        say: `<speak>Baseball. <break time="200ms"/> Nine innings. In each inning, only that number scores — <prosody rate="fast">single one run, double two, treble three.</prosody> <prosody rate="slow">Most runs wins the ball game.</prosody></speak>`,
      }
    case "Bob's 27":
      return {
        title: "Bob's 27",
        tagline: 'The doubles gauntlet',
        lines: [
          'Everyone starts on 27 points.',
          'Round 1 is double 1, round 2 double 2 … all the way to the double bull.',
          "Every hit ADDS the double's value. Miss with all three darts and it's SUBTRACTED.",
          "Drop below 1 and you're bust out. Highest survivor wins.",
        ],
        say: '<speak>Bob\'s twenty seven. <break time="200ms"/> Start on 27. Double one, then double two, all the way round to the bull. <break time="250ms"/> Hit the double and it\'s added. Miss it, and it\'s <emphasis level="strong">taken away.</emphasis> <prosody rate="slow">Drop below one, and you\'re out.</prosody></speak>',
      }
    case 'Scram':
      return {
        title: 'Scram',
        tagline: 'Block, score, swap',
        lines: [
          'Two halves, two jobs. The BLOCKER kills numbers — one hit each on 20 to 15 and the bull.',
          'The SCORER piles up points on anything still alive (doubles and trebles count).',
          'When the whole board is dead, the half ends and the roles SWAP.',
          'Biggest scoring half wins.',
        ],
        say: '<speak>Scram. <break time="200ms"/> One of you blocks — killing numbers one hit at a time. The other <prosody rate="fast">scores on everything still open.</prosody> <break time="250ms"/> Board dead? <emphasis level="strong">Swap jobs.</emphasis> <prosody rate="slow">Biggest half wins.</prosody></speak>',
      }
    default: {
      const ci = game?.check_in === 'master' ? 'Master in'
        : game?.check_in === 'double' ? 'Double in' : 'Straight in'
      return {
        title: `${game?.start_score ?? 501}`,
        tagline: `${ci} · ${game?.double_out ? 'Double out' : 'Straight out'}`,
        lines: [
          `First player to reach exactly zero${game?.handicap ? '' : ` from ${game?.start_score ?? 501}`}.`,
          `${ci}${game?.double_out ? ', and you must finish on a double.' : '.'}`,
          'Three darts a visit — go bust and the visit is wiped.',
          ...(game?.darts_limit ? [`Nobody finished in ${game.darts_limit} darts each? You choose how to settle it.`] : []),
          ...(game?.handicap ? [`Head starts: ${game.players.map((p) =>
            `${p.name} ${p.start}${game.double_out && !p.double_out ? ' (any finish)' : ''}`).join(', ')}.`] : []),
        ],
        say: `<speak><prosody pitch="+1st">${game?.start_score ?? 501}.</prosody> <break time="200ms"/> ${ci.toLowerCase()}${game?.double_out ? ', double out' : ''}. <prosody rate="slow">First to zero wins.</prosody></speak>`,
      }
    }
  }
}
