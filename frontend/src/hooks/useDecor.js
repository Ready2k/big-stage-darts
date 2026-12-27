import { useEffect } from 'react'
import { post } from '../config/api'
import { useArtStyle } from '../config/artStyle'
import { draftOf, getAvatar } from '../config/avatars'
import { useGear } from '../config/gear'

// What phones need from this browser: the drawing style, the gear earned here
// and the characters its own players use.
function decor(avatarMap, art, gear) {
  return {
    art, gear,
    characters: Object.fromEntries(Object.entries(avatarMap).map(([name, id]) => [name, draftOf(getAvatar(id))])),
  }
}

// Keeps an open party up to date with them.
export function useDecor(avatarMap, party) {
  const art = useArtStyle()
  const gear = useGear()
  const open = !!party
  useEffect(() => { if (open) post('/party/decor', decor(avatarMap, art, gear)) }, [open, avatarMap, art, gear])
}
