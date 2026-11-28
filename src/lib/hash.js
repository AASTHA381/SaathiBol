// Stable short id for a spoken sentence, shared by the clip generator and the player.
export function clipId(lang, text) {
  let h = 5381
  const s = `${lang}|${text}`
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return `${lang}-${h.toString(16)}`
}
