// The commentator on the moments that only one kind of game has. Names are parts
// of their own, so the rest can be recorded.
export const RULES_RATE = 0.96   // the rules are read a little slower
const CHECKOUTS = Array.from({ length: 71 }, (_, i) => i + 100)

export const nineDarter = (name) => `<speak><prosody rate="slow" pitch="+3st">Nine darter!</prosody> <break time="300ms"/> <emphasis level="strong">${name}!</emphasis> <break time="100ms"/> <prosody pitch="+2st">A perfect leg!</prosody></speak>`
export const highFinish = (points) => `<speak>What a <prosody pitch="+2st">finish!</prosody> <break time="200ms"/> <emphasis level="strong">${points} checkout!</emphasis></speak>`
export const bustOut = (name) => `<speak><prosody pitch="-2st" rate="slow">And that's the end of the road!</prosody> <break time="100ms"/> ${name}.</speak>`
export const CHOPPED = '<speak><prosody pitch="-2st" rate="slow">Halved!</prosody></speak>'
export const GOTCHA = '<speak><prosody pitch="+2st">Gotcha!</prosody></speak>'
export const TOO_MANY = '<speak><prosody pitch="-2st" rate="slow">Too many!</prosody></speak>'
export const ROLES_SWAP = '<speak><prosody pitch="+1st">Board\'s dead!</prosody> <break time="250ms"/> <prosody rate="slow">Swap ends — blocker becomes scorer.</prosody></speak>'
export const EXTRA_INNINGS = '<speak><prosody pitch="+1st">All square!</prosody> <prosody rate="slow">We\'re going to extra innings.</prosody></speak>'
export const SPIN = '<speak><prosody rate="fast" pitch="+2st">Spin for your numbers!</prosody></speak>'
// Said after a cricket number is closed, inside the same line.
export const OPEN_NUMBER = '<prosody rate="fast" pitch="+1st">Open for points!</prosody>'
export const DEAD_NUMBER = '<prosody pitch="-1st">Dead number.</prosody>'

const speak = (inside) => `<speak>${inside}</speak>`
export const gameLines = () => [
  nineDarter(''), ...CHECKOUTS.map(highFinish), bustOut(''), CHOPPED, GOTCHA, TOO_MANY, ROLES_SWAP, EXTRA_INNINGS,
  speak(OPEN_NUMBER), speak(DEAD_NUMBER),
].map((text) => ({ text, delivery: 'excited' })).concat({ text: SPIN, delivery: 'lift' })
