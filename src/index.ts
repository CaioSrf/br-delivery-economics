import { calculateMargin } from "./calculators/margin";
import { calculatePayout } from "./calculators/payout";
import type { OrderEconomics, OrderInput, VariableCosts } from "./types";

export * from "./types";
export * from "./money";
export * from "./presets";
export * from "./calculators/payout";
export * from "./calculators/margin";
export * from "./calculators/pricing";

/**
 * Convenience wrapper that calculates payout and, when variable costs are
 * provided, contribution margin for the same order.
 *
 * @param input - Order data.
 * @param costs - Optional variable costs. When omitted, `margin` is `null`.
 * @returns Payout statement and optional margin statement.
 * @throws {RangeError} When any input is invalid.
 *
 * @example
 * ```ts
 * const { payout, margin } = calculateOrderEconomics(
 *   {
 *     itemsGross: 40,
 *     deliveryFee: 8,
 *     platform: "ifood-basic",
 *     paymentMethod: "online",
 *   },
 *   {
 *     cogs: 11,
 *     packagingCost: 2,
 *     taxRate: 6,
 *     ownDeliveryCost: 5,
 *   },
 * );
 * ```
 */
export function calculateOrderEconomics(
  input: OrderInput,
  costs?: VariableCosts,
): OrderEconomics {
  const payout = calculatePayout(input);

  return {
    payout,
    margin: costs ? calculateMargin(payout, costs) : null,
  };
}
