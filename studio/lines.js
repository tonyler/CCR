// Browser subset of the Node-only scene checker. Tested against MAX and check().
export const limit = 76
export const lines = segment => segment.cues.filter(c => c.type === 'say')
export function problem(scene) {
  for (const segment of scene.segments) {
    const index = lines(segment).findIndex(c => !Object.hasOwn(scene.cast, c.who) ||
      c.wait !== 'input' || !c.text.trim() || c.text.length > limit)
    if (index >= 0) return segment.id + ' · Line ' + (index + 1) + ' needs a cast speaker, input wait and 1–76 characters.'
  }
  return ''
}

// Keep delays and choreography in their original slots.
export function swap(a, b) {
  for (const key of ['who', 'portrait', 'text']) {
    const value = a[key]
    if (b[key] === undefined) delete a[key]
    else a[key] = b[key]
    if (value === undefined) delete b[key]
    else b[key] = value
  }
}
