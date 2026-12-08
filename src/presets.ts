import type { FeeOverrides, Platform, PlatformFees } from "./types";

/**
 * Reference fee presets for the supported channels.
 *
 * These are starting points based on publicly advertised rates, not a
 * substitute for the restaurant's contract or payout statement. Every rate can
 * be overridden per order with `feeOverrides`.
 *
 * References checked in 2026:
 * - iFood Basic: 12% commission + 3.2% online payment.
 * - iFood Partner Delivery: 23% commission + 3.2% online payment.
 * - iFood anticipation: approximately 1.59%.
 * - 99Food: 8.9% with platform delivery and 10.9% with own delivery, plus 3.2%
 *   online payment. The preset uses 8.9%; override `commissionPercent` to 10.9
 *   for own-delivery contracts.
 */
export const PLATFORM_PRESETS: Readonly<Record<Platform, Required<PlatformFees>>> = {
  "ifood-basic": {
    commissionPercent: 12,
    onlinePaymentFeePercent: 3.2,
    serviceFeePercent: 0,
    anticipationFeePercent: 1.59,
  },
  "ifood-partner-delivery": {
    commissionPercent: 23,
    onlinePaymentFeePercent: 3.2,
    serviceFeePercent: 0,
    anticipationFeePercent: 1.59,
  },
  "99food": {
    commissionPercent: 8.9,
    onlinePaymentFeePercent: 3.2,
    serviceFeePercent: 0,
    anticipationFeePercent: 0,
  },
  direct: {
    commissionPercent: 0,
    onlinePaymentFeePercent: 0,
    serviceFeePercent: 0,
    anticipationFeePercent: 0,
  },
};

/**
 * Returns a defensive copy of the preset for a platform.
 *
 * @param platform - Marketplace or sales channel.
 * @returns The default fee configuration for the platform.
 */
export function getPlatformPreset(platform: Platform): Required<PlatformFees> {
  const preset = PLATFORM_PRESETS[platform];
  if (!preset) {
    throw new RangeError(`Unsupported platform: ${String(platform)}.`);
  }
  return { ...preset };
}

/**
 * Merges a platform preset with per-order overrides.
 *
 * @param platform - Marketplace or sales channel.
 * @param overrides - Optional fee overrides.
 * @returns The effective fee configuration.
 */
export function resolvePlatformFees(
  platform: Platform,
  overrides: FeeOverrides = {},
): Required<PlatformFees> {
  return { ...getPlatformPreset(platform), ...overrides };
}
