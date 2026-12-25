// TEST VALUES ONLY. Every fighting number the server uses is in this file.
// The real rules are being moved to src/rules/ by Combat and will replace it.
// Most numbers are copied from today's single-player game so tests feel familiar.
// Times are in seconds, distances in world units.
export const FIGHT = {
  maxHp: 120,
  maxStamina: 100,
  staminaPerSecond: 42,
  staminaPerSecondBusy: 8,

  runSpeed: 4.4,

  rollCost: 22,
  rollSeconds: 0.46,
  rollSafeSeconds: 0.32, // cannot be hit during this first part
  rollSpeed: 6.5,

  attackCost: 15,
  attackDamage: 21,
  attackHitAt: 0.1, // wind-up before the blow lands
  attackSeconds: 0.3,
  attackReach: 1.75,
  attackHalfAngle: Math.PI / 3, // 60 degrees to each side of where the player faces
};
