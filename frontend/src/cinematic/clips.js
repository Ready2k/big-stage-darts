// Finding a recording in the app, which can't make a line that isn't there.

const bare = (text) => text.toLowerCase().replace(/[.!,?]+$/, '').trim()

// Every recording of a text, by the text alone: [{ speed, clip }].
const byText = new WeakMap()
function find(pack, text) {
  if (!pack) return []
  if (!byText.has(pack)) {
    const all = new Map()
    for (const [key, clip] of Object.entries(pack.index)) {
      const cut = key.indexOf('|'), said = key.slice(cut + 1)
      all.set(said, [...(all.get(said) ?? []), { speed: Number(key.slice(0, cut)), clip }])
    }
    byText.set(pack, all)
  }
  return byText.get(pack).get(text) ?? []
}

// [clip, pack] for a text at about this speed, or null. The app's own pack has
// names in lower case, called ("sam!") and said ("sam."); of "Sam Jones" the
// first is enough.
export function findClip([lines, own], speed, text) {
  const nearest = (list) => list.toSorted((a, b) => Math.abs(a.speed - speed) - Math.abs(b.speed - speed))[0]?.clip
  for (const pack of [lines, own]) {
    const line = nearest(find(pack, text))
    if (line) return [line, pack]
  }
  const name = bare(text), end = text.endsWith('!') ? '!' : '.'
  const words = name.split(/\s+/)
  const clip = nearest(find(own, name + end)) ?? (words.length === 2 ? nearest(find(own, words[0] + end)) : undefined)
  return clip ? [clip, own] : null
}
