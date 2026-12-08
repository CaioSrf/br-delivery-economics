import {
  assertNonNegative,
  assertPercent,
  roundMoney,
  roundPercent,
} from "../money";
import type { MarginBreakdown, PayoutBreakdown, TaxBase, VariableCosts } from "../types";

const DEFAULT_TAX_BASE: TaxBase = "gross";

function validateCosts(costs: VariableCosts): void {
  assertNonNegative("cogs", costs.cogs ?? 0);
  assertNonNegative("packagingCost", costs.packagingCost ?? 0);
  assertNonNegative("ownDeliveryCost", costs.ownDeliveryCost ?? 0);
  assertPercent("taxRate", costs.taxRate ?? 0);

  if (costs.taxBase !== undefined && costs.taxBase !== "gross" && costs.taxBase !== "net-payout") {
    throw new RangeError('taxBase must be either "gross" or "net-payout".');
  }
}

/**
 * Calculates contribution margin from an existing payout statement.
 *
 * This function is deliberately separate from `calculatePayout` so callers can
 * inspect the marketplace statement before deciding which variable costs to
 * include. The library never assumes default costs or margins.
 *
 * @param payout - Payout statement returned by `calculatePayout`.
 * @param costs - Optional variable costs. Omitted values default to zero.
 * @returns Contribution margin, percentages and break-even values.
 * @throws {RangeError} When a cost or tax rate is invalid.
 *
 * @example
 * ```ts
 * const margin = calculateMargin(payout, {
 *   cogs: 8,
 *   packagingCost: 1.5,
 *   taxRate: 6,
 *   ownDeliveryCost: 4,
 * });
 *
 * margin.contributionMargin; // contribution margin in BRL
 * margin.contributionMarginPercent; // percentage of net payout
 * ```
 */
export function calculateMargin(
  payout: PayoutBreakdown,
  costs: VariableCosts = {},
): MarginBreakdown {
  validateCosts(costs);

  const cogs = roundMoney(costs.cogs ?? 0);
  const packagingCost = roundMoney(costs.packagingCost ?? 0);
  const ownDeliveryCost = roundMoney(costs.ownDeliveryCost ?? 0);
  const taxRate = costs.taxRate ?? 0;
  const taxBase = costs.taxBase ?? DEFAULT_TAX_BASE;

  const tax =
    taxBase === "gross"
      ? roundMoney((payout.grossOrderValue * taxRate) / 100)
      : roundMoney((Math.max(0, payout.netPayout) * taxRate) / 100);

  const totalVariableCosts = roundMoney(cogs + packagingCost + tax + ownDeliveryCost);
  const contributionMargin = roundMoney(payout.netPayout - totalVariableCosts);

  const contributionMarginPercent =
    payout.netPayout > 0
      ? roundPercent((contributionMargin / payout.netPayout) * 100)
      : null;
  const contributionMarginOnGrossPercent =
    payout.grossOrderValue > 0
      ? roundPercent((contributionMargin / payout.grossOrderValue) * 100)
      : 0;

  // Effective percentage charged on the commission base:
  // commission + online + service, plus anticipation on what remains.
  const feeRate =
    (payout.appliedFees.commissionPercent +
      payout.appliedFees.onlinePaymentFeePercent +
      payout.appliedFees.serviceFeePercent) /
    100;
  const anticipationRate = payout.appliedFees.anticipationApplied
    ? payout.appliedFees.anticipationFeePercent / 100
    : 0;
  const effectiveFeeRate = feeRate + anticipationRate * (1 - feeRate);

  const storeCouponShare = payout.coupon.storeShare;
  const variableCostsBeforeTax = cogs + packagingCost + ownDeliveryCost;
  const taxRateFraction = taxRate / 100;

  let breakEvenOrderValue: number | null = null;

  if (taxBase === "gross") {
    // CM = (G - couponShare) * (1 - K) - taxRate * G - costs
    const denominator = 1 - effectiveFeeRate - taxRateFraction;
    if (denominator > 0) {
      breakEvenOrderValue =
        (variableCostsBeforeTax + storeCouponShare * (1 - effectiveFeeRate)) / denominator;
    }
  } else {
    // CM = (G - couponShare) * (1 - K) * (1 - taxRate) - costs
    const denominator = (1 - effectiveFeeRate) * (1 - taxRateFraction);
    if (denominator > 0) {
      breakEvenOrderValue = storeCouponShare + variableCostsBeforeTax / denominator;
    }
  }

  if (breakEvenOrderValue !== null && !Number.isFinite(breakEvenOrderValue)) {
    breakEvenOrderValue = null;
  }

  const breakEvenOrderValueRounded =
    breakEvenOrderValue !== null ? roundMoney(Math.max(0, breakEvenOrderValue)) : null;
  const breakEvenItemsGross =
    breakEvenOrderValueRounded !== null
      ? roundMoney(Math.max(0, breakEvenOrderValueRounded - payout.deliveryFee))
      : null;

  return {
    netPayout: payout.netPayout,
    cogs,
    packagingCost,
    ownDeliveryCost,
    tax,
    totalVariableCosts,
    contributionMargin,
    contributionMarginPercent,
    contributionMarginOnGrossPercent,
    breakEvenOrderValue: breakEvenOrderValueRounded,
    breakEvenItemsGross,
    isProfitable: contributionMargin >= 0,
    taxRate,
    taxBase,
  };
}
