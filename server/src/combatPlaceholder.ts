/**
 * ============================================================================
 * TEST PLACEHOLDER COMBAT VALUES — NOT FINAL PRODUCTION RULES
 * ============================================================================
 *
 * CCR · Combat is extracting the authoritative combat rules into `src/rules/`.
 * Once that work is merged, this placeholder module will be replaced by imports
 * from `src/rules/`. Keep all combat tuning isolated in this single file.
 */

export interface CombatRules {
  /** Marker confirming whether these numbers are placeholder test values. */
  readonly isPlaceholderTestValues: boolean;
  readonly maxHp: number;
  readonly maxStamina: number;
  readonly moveSpeed: number;
  readonly sprintSpeed: number;
  readonly sprintStaminaPerSec: number;
  readonly staminaRegenPerSec: number;
  readonly staminaRegenDelaySec: number;
  readonly attackStaminaCost: number;
  readonly attackDamage: number;
  readonly attackRange: number;
  /** Minimum dot-product between facing direction and target vector for a hit. */
  readonly attackArcCos: number;
  readonly attackWindupSec: number;
  readonly attackCooldownSec: number;
  readonly rollStaminaCost: number;
  readonly rollSpeed: number;
  readonly rollDurationSec: number;
  readonly rollInvulnerableSec: number;
  readonly rollCooldownSec: number;
  /** How long attacking or taking damage reveals a player hidden in a bush. */
  readonly bushRevealSec: number;
  readonly playerRadius: number;
}

export const PLACEHOLDER_COMBAT_RULES: CombatRules = Object.freeze({
  isPlaceholderTestValues: true,
  maxHp: 100,
  maxStamina: 100,
  moveSpeed: 5.5,
  sprintSpeed: 7.5,
  sprintStaminaPerSec: 18,
  staminaRegenPerSec: 28,
  staminaRegenDelaySec: 0.6,
  attackStaminaCost: 20,
  attackDamage: 25,
  attackRange: 2.5,
  attackArcCos: 0.2,
  attackWindupSec: 0.15,
  attackCooldownSec: 0.55,
  rollStaminaCost: 22,
  rollSpeed: 10.5,
  rollDurationSec: 0.35,
  rollInvulnerableSec: 0.25,
  rollCooldownSec: 0.5,
  bushRevealSec: 1.5,
  playerRadius: 0.5,
});

export interface AttackablePosition {
  x: number;
  z: number;
  alive: boolean;
  invulnerableTicksLeft: number;
}

/**
 * Normalizes a client movement intent vector on the server so clients cannot
 * exceed maximum movement speed by sending out-of-range vectors.
 */
export function normalizeIntentDirection(dx: number, dz: number): { x: number; z: number } {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) {
    return { x: 0, z: 0 };
  }
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) {
    return { x: 0, z: 0 };
  }
  if (len <= 1) {
    return { x: dx, z: dz };
  }
  return { x: dx / len, z: dz / len };
}

/**
 * Evaluates whether a simple melee strike from attacker hits target.
 * Friendly fire is always on: no team check is performed.
 */
export function evaluatePlaceholderHit(
  attackerX: number,
  attackerZ: number,
  dirX: number,
  dirZ: number,
  target: AttackablePosition,
  rules: CombatRules,
): { hit: boolean; damage: number } {
  if (!target.alive || target.invulnerableTicksLeft > 0) {
    return { hit: false, damage: 0 };
  }
  const dx = target.x - attackerX;
  const dz = target.z - attackerZ;
  const dist = Math.hypot(dx, dz);
  if (dist > rules.attackRange + rules.playerRadius) {
    return { hit: false, damage: 0 };
  }
  if (dist < 1e-5) {
    return { hit: true, damage: rules.attackDamage };
  }
  const dot = (dx / dist) * dirX + (dz / dist) * dirZ;
  if (dot < rules.attackArcCos) {
    return { hit: false, damage: 0 };
  }
  return { hit: true, damage: rules.attackDamage };
}
