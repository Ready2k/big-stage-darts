// Lines with <speak> marks in them, taken apart into what a voice can say.
import { DELIVERY, asSpoken } from './voices.js'

// ── Lightweight SSML parser ──────────────────────────────────────────────────
// SpeechSynthesisUtterance doesn't parse SSML natively in browsers, so we do a
// minimal parse: split on <break> tags into separate chained utterances, map
// <prosody> / <emphasis> attributes onto rate/pitch adjustments, and strip all
// remaining tags before passing plain text to the utterance.
//
// Returns Array<{text, rate, pitch, volume, delayBefore}>.
// Each element becomes one queued utterance; delayBefore adds a silent gap.

export function parseSSML(raw) {
  if (!raw || !raw.trim().startsWith('<speak>')) {
    // Plain text — return a single segment with no adjustments.
    return [{ text: raw || '', rate: 1, pitch: 1, volume: 1, delayBefore: 0 }]
  }

  // Strip outer <speak>…</speak>
  let src = raw.replace(/^\s*<speak>\s*/i, '').replace(/\s*<\/speak>\s*$/i, '')

  // Split on <break … /> into segments; each segment gets its own utterance
  // with a preceding delay equal to the break time.
  const breakRe = /<break(?:\s+time="(\d+(?:\.\d+)?)(ms|s)")?[^>]*\/>/gi
  const rawSegments = []
  let last = 0
  let m
  breakRe.lastIndex = 0
  while ((m = breakRe.exec(src)) !== null) {
    rawSegments.push({ markup: src.slice(last, m.index), delayBefore: 0 })
    const val = m[1] ? parseFloat(m[1]) : 200
    const unit = m[2] || 'ms'
    const ms = unit === 's' ? val * 1000 : val
    last = m.index + m[0].length
    rawSegments.push({ markup: '', delayBefore: ms })   // silent gap segment
  }
  rawSegments.push({ markup: src.slice(last), delayBefore: 0 })

  // Merge the zero-text gap delay into the next real segment so we don't enqueue
  // empty utterances — just carry the delay forward.
  const merged = []
  let pendingDelay = 0
  for (const seg of rawSegments) {
    if (seg.markup.trim() === '') {
      pendingDelay += seg.delayBefore
    } else {
      merged.push({ markup: seg.markup, delayBefore: pendingDelay + seg.delayBefore })
      pendingDelay = 0
    }
  }
  if (!merged.length) return [{ text: '', rate: 1, pitch: 1, volume: 1, delayBefore: 0 }]

  // For each segment, parse prosody/emphasis and strip tags.
  return merged.map(({ markup, delayBefore }) => {
    let rate = 1, pitch = 1, volume = 1

    // <prosody rate="fast|slow|0.9|…"> → rate multiplier
    const prosodyRateMatch = markup.match(/rate="([^"]+)"/i)
    if (prosodyRateMatch) {
      const rv = prosodyRateMatch[1]
      if (rv === 'fast' || rv === 'x-fast') rate *= 1.25
      else if (rv === 'slow' || rv === 'x-slow') rate *= 0.75
      else if (rv === 'medium') rate *= 1.0
      else { const n = parseFloat(rv); if (!isNaN(n)) rate *= n }
    }

    // <prosody pitch="+2st"|"-1st"|"high"|"low"> → pitch adjust
    const prosodyPitchMatch = markup.match(/pitch="([^"]+)"/i)
    if (prosodyPitchMatch) {
      const pv = prosodyPitchMatch[1]
      if (pv === 'high' || pv === 'x-high') pitch += 0.15
      else if (pv === 'low' || pv === 'x-low') pitch -= 0.15
      else {
        // "+2st" / "-1st" semitone notation → approx 6% per semitone
        const stMatch = pv.match(/^([+-]?\d+(?:\.\d+)?)st$/)
        if (stMatch) pitch += parseFloat(stMatch[1]) * 0.06
        else { const n = parseFloat(pv); if (!isNaN(n)) pitch += n }
      }
    }

    // <prosody volume="loud|soft|…"> → volume
    const prosodyVolMatch = markup.match(/volume="([^"]+)"/i)
    if (prosodyVolMatch) {
      const vv = prosodyVolMatch[1]
      if (vv === 'loud' || vv === 'x-loud') volume = 1.0
      else if (vv === 'soft' || vv === 'x-soft') volume = 0.6
      else { const n = parseFloat(vv); if (!isNaN(n)) volume = Math.min(1, Math.max(0, n)) }
    }

    // <emphasis level="strong|moderate|reduced"> → rate/pitch nudge
    const emphMatch = markup.match(/emphasis[^>]+level="([^"]+)"/i)
    if (emphMatch) {
      const lv = emphMatch[1]
      if (lv === 'strong') { rate *= 0.88; pitch += 0.08 }
      else if (lv === 'moderate') { rate *= 0.94; pitch += 0.04 }
      else if (lv === 'reduced') { rate *= 1.05; pitch -= 0.04 }
    }

    // Strip all remaining XML tags and decode common entities
    const text = markup
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim()

    // Clamp to sensible utterance ranges
    return { text, rate: Math.max(0.5, Math.min(2, rate)), pitch: Math.max(0.5, Math.min(2, pitch)), volume, delayBefore }
  }).filter((s) => s.text.length > 0)
}

// A voice reads at this speed, between 0.7 and 1.3 and in hundredths, so that
// a recording can be found by it.
const clipSpeed = (speed) => Math.round(Math.min(1.3, Math.max(0.7, speed)) * 100) / 100

// A line as { text, speed, … } for each part between <break>s: what a voice is
// asked for, live or when recording (scripts/make_caller_pack.py).
export function partsOf(text, { rate = 1, delivery = 'plain' } = {}) {
  const how = DELIVERY[delivery] ?? DELIVERY.plain
  return parseSSML(text).map((seg) => ({ ...seg, text: asSpoken(seg.text), speed: clipSpeed(rate * how.speed * seg.rate) }))
}
