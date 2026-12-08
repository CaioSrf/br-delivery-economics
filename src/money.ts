/** Monetary and percentage helpers shared by the calculators. */

/**
 * Rounds a monetary value to cents using half-up rounding.
 *
 * @param value - Value in BRL.
 * @returns The value rounded to two decimal places.
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Rounds a percentage to two decimal places.
 *
 * @param value - Percentage value.
 * @returns The percentage rounded to two decimal places.
 */
export function roundPercent(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Clamps a number between a minimum and a maximum.
 *
 * @param value - Value to clamp.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns The clamped value.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Ensures a value is a finite number.
 *
 * @throws {RangeError} When the value is `NaN`, `Infinity` or `-Infinity`.
 */
export function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number.`);
  }
}

/**
 * Ensures a value is finite and greater than or equal to zero.
 *
 * @throws {RangeError} When the value is not finite or is negative.
 */
export function assertNonNegative(name: string, value: number): void {
  assertFinite(name, value);
  if (value < 0) {
    throw new RangeError(`${name} cannot be negative.`);
  }
}

/**
 * Ensures a value is finite and strictly greater than zero.
 *
 * @throws {RangeError} When the value is not finite or is not positive.
 */
export function assertPositive(name: string, value: number): void {
  assertFinite(name, value);
  if (value <= 0) {
    throw new RangeError(`${name} must be greater than zero.`);
  }
}

/**
 * Ensures a value is a valid percentage between 0 and 100 (inclusive).
 *
 * @throws {RangeError} When the value is outside the allowed range.
 */
export function assertPercent(name: string, value: number): void {
  assertFinite(name, value);
  if (value < 0 || value > 100) {
    throw new RangeError(`${name} must be between 0 and 100.`);
  }
}
