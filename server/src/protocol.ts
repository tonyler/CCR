// What a player's device may say. Only wishes: there is no field for position,
// damage, stamina, time or another player's identity, so none can be forged.
export type ClientMessage =
  | { t: 'hello'; token: string | null }
  | { t: 'group' } // make a group and get a code for friends
  | { t: 'join'; code: string }
  | { t: 'enter' }
  | { t: 'equip'; item: string }
  | Intent;

export type Intent =
  | { t: 'move'; x: number; z: number } // direction, held until the next one
  | { t: 'attack' }
  | { t: 'roll' }
  | { t: 'pickup'; item: string }
  | { t: 'extract' };

export const MAX_MESSAGE_BYTES = 512;

const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Returns a clean copy with known fields only, or null. */
export function parse(raw: string): ClientMessage | null {
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof m !== 'object' || m === null || Array.isArray(m)) return null;
  switch (m.t) {
    case 'hello':
      return m.token === undefined || m.token === null ? { t: 'hello', token: null } : text(m.token) ? { t: 'hello', token: m.token } : null;
    case 'join':
      return text(m.code) ? { t: 'join', code: m.code } : null;
    case 'equip':
      return text(m.item) ? { t: 'equip', item: m.item } : null;
    case 'pickup':
      return text(m.item) ? { t: 'pickup', item: m.item } : null;
    case 'move':
      return number(m.x) && number(m.z) ? { t: 'move', x: m.x, z: m.z } : null;
    case 'group':
    case 'enter':
    case 'attack':
    case 'roll':
    case 'extract':
      return { t: m.t };
    default:
      return null;
  }
}
