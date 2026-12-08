import { assertNonNegative, assertPercent, roundMoney } from "../money";
import { resolvePlatformFees } from "../presets";
import type {
  PlatformFees,
  SuggestedPriceInput,
  SuggestedPriceResult,
  TaxBase,
} from "../types";
import { calculateMargin } from "./margin";
import { calculatePayout } from "./payout";

const DEFAULT_COUPON_STORE_SHARE_PERCENT = 100;
const DEFAULT_TAX_BASE: TaxBase = "gross";

function validateFees(fees: Required<PlatformFees>): void {
  assertPercent("commissionPercent", fees.commissionPercent);
  assertPercent("onlinePaymentFeePercent", fees.onlinePaymentFeePercent);
  assertPercent("serviceFeePercent", fees.serviceFeePercent);
  assertPercent("anticipationFeePercent", fees.anticipationFeePercent);
}

function emptyResult(targetMarginPercent: number): SuggestedPriceResult {
  return {
    price: null,
    grossOrderValue: null,
    netPayout: null,
    contributionMargin: null,
    contributionMarginPercent: null,
    targetMarginPercent,
    achievable: false,
  };
}

/**
 * Calculates the menu price needed to reach a target contribution margin.
 *
 * The target is expressed as a percentage of the **net payout**, matching the
 * `contributionMarginPercent` returned by `calculateMargin`. The function
 * accounts for marketplace commission, online payment fee, service fee,
 * anticipation, coupon co-participation, sales tax, COGS, packaging and the
 * restaurant's own courier cost.
 *
 * Returns `price: null` and `achievable: false` when the target is
 * mathematically impossible (for example, when fees plus tax plus the target
 * margin reach or exceed 100% of the order value).
 *
 * @param input - Costs, fees and target margin.
 * @returns The suggested menu price and the expected economics at that price.
 * @throws {RangeError} When any input is invalid.
 *
 * @example
 * ```ts
 * const result = calculateSuggestedPrice({
 *   platform: "ifood-basic",
 *   paymentMethod: "online",
 *   targetMarginPercent: 20,
 *   cogs: 10,
 *   packagingCost: 2,
 *   taxRate: 6,
 * });
 *
 * result.price; // suggested menu price in BRL
 * ```
 */
export function calculateSuggestedPrice(input: SuggestedPriceInput): SuggestedPriceResult {
  assertPercent("targetMarginPercent", input.targetMarginPercent);

  if (input.paymentMethod !== "online" && input.paymentMethod !== "on-delivery") {
    throw new RangeError('paymentMethod must be either "online" or "on-delivery".');
  }

  assertNonNegative("cogs", input.cogs);
  assertNonNegative("packagingCost", input.packagingCost ?? 0);
  assertNonNegative("ownDeliveryCost", input.ownDeliveryCost ?? 0);
  assertNonNegative("deliveryFee", input.deliveryFee ?? 0);
  assertPercent("taxRate", input.taxRate ?? 0);

  if (
    input.taxBase !== undefined &&
    input.taxBase !== "gross" &&
    input.taxBase !== "net-payout"
  ) {
    throw new RangeError('taxBase must be either "gross" or "net-payout".');
  }

  if (input.anticipation?.feePercent !== undefined) {
    assertPercent("anticipation.feePercent", input.anticipation.feePercent);
  }

  const fees = resolvePlatformFees(input.platform, input.feeOverrides);
  validateFees(fees);

  const deliveryFee = roundMoney(input.deliveryFee ?? 0);
  const cogs = roundMoney(input.cogs);
  const packagingCost = roundMoney(input.packagingCost ?? 0);
  const ownDeliveryCost = roundMoney(input.ownDeliveryCost ?? 0);
  const taxRate = input.taxRate ?? 0;
  const taxBase = input.taxBase ?? DEFAULT_TAX_BASE;

  const couponDiscount = roundMoney(input.coupon?.discountAmount ?? 0);
  assertNonNegative("coupon.discountAmount", couponDiscount);

  const couponStoreSharePercent =
    input.coupon?.storeSharePercent ?? DEFAULT_COUPON_STORE_SHARE_PERCENT;
  assertPercent("coupon.storeSharePercent", couponStoreSharePercent);

  const storeCouponShare = roundMoney(
    (couponDiscount * couponStoreSharePercent) / 100,
  );

  const onlineFeeRate =
    input.paymentMethod === "online" ? fees.onlinePaymentFeePercent / 100 : 0;
  const feeRate =
    fees.commissionPercent / 100 + onlineFeeRate + fees.serviceFeePercent / 100;

  const anticipationRate =
    input.anticipation?.enabled === true
      ? (input.anticipation.feePercent ?? fees.anticipationFeePercent) / 100
      : 0;
  const effectiveFeeRate = feeRate + anticipationRate * (1 - feeRate);

  const variableCosts = roundMoney(cogs + packagingCost + ownDeliveryCost);
  const taxRateFraction = taxRate / 100;
  const targetMargin = input.targetMarginPercent / 100;

  let grossOrderValue: number | null = null;

  if (taxBase === "gross") {
    // CM = (G - couponShare) * (1 - K) - taxRate * G - costs
    // Target: CM = targetMargin * (G - couponShare) * (1 - K)
    const denominator = (1 - effectiveFeeRate) * (1 - targetMargin) - taxRateFraction;
    if (denominator > 0) {
      grossOrderValue =
        (variableCosts + storeCouponShare * (1 - effectiveFeeRate) * (1 - targetMargin)) /
        denominator;
    }
  } else {
    // CM = (G - couponShare) * (1 - K) * (1 - taxRate) - costs
    // Target: CM = targetMargin * (G - couponShare) * (1 - K)
    const denominator = (1 - effectiveFeeRate) * (1 - taxRateFraction - targetMargin);
    if (denominator > 0) {
      grossOrderValue = storeCouponShare + variableCosts / denominator;
    }
  }

  if (
    grossOrderValue === null ||
    !Number.isFinite(grossOrderValue) ||
    grossOrderValue < storeCouponShare
  ) {
    return emptyResult(input.targetMarginPercent);
  }

  const roundedGrossOrderValue = roundMoney(grossOrderValue);
  const price = roundMoney(Math.max(0, roundedGrossOrderValue - deliveryFee));

  if (price <= 0) {
    return {
      price: 0,
      grossOrderValue: roundMoney(deliveryFee),
      netPayout: null,
      contributionMargin: null,
      contributionMarginPercent: null,
      targetMarginPercent: input.targetMarginPercent,
      achievable: true,
    };
  }

  const payout = calculatePayout({
    itemsGross: price,
    deliveryFee,
    platform: input.platform,
    paymentMethod: input.paymentMethod,
    coupon: input.coupon,
    anticipation: input.anticipation,
    feeOverrides: input.feeOverrides,
  });
  const margin = calculateMargin(payout, {
    cogs,
    packagingCost,
    taxRate,
    taxBase,
    ownDeliveryCost,
  });

  return {
    price,
    grossOrderValue: payout.grossOrderValue,
    netPayout: payout.netPayout,
    contributionMargin: margin.contributionMargin,
    contributionMarginPercent: margin.contributionMarginPercent,
    targetMarginPercent: input.targetMarginPercent,
    achievable: true,
  };
}
