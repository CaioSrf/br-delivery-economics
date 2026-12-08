import { roundMoney, roundPercent, assertNonNegative, assertPercent, assertPositive } from "../money";
import { PLATFORM_PRESETS, resolvePlatformFees } from "../presets";
import type {
  AnticipationOptions,
  CouponBreakdown,
  OrderInput,
  PayoutBreakdown,
  Platform,
  PlatformFees,
} from "../types";

const DEFAULT_COUPON_STORE_SHARE_PERCENT = 100;

function assertPlatform(platform: Platform): void {
  if (!Object.prototype.hasOwnProperty.call(PLATFORM_PRESETS, platform)) {
    throw new RangeError(`Unsupported platform: ${String(platform)}.`);
  }
}

function validateFees(fees: Required<PlatformFees>): void {
  assertPercent("commissionPercent", fees.commissionPercent);
  assertPercent("onlinePaymentFeePercent", fees.onlinePaymentFeePercent);
  assertPercent("serviceFeePercent", fees.serviceFeePercent);
  assertPercent("anticipationFeePercent", fees.anticipationFeePercent);
}

function validateAnticipation(anticipation: AnticipationOptions | undefined): void {
  if (!anticipation) return;

  if (anticipation.enabled !== undefined && typeof anticipation.enabled !== "boolean") {
    throw new RangeError("anticipation.enabled must be a boolean.");
  }

  if (anticipation.feePercent !== undefined) {
    assertPercent("anticipation.feePercent", anticipation.feePercent);
  }
}

function buildCoupon(input: OrderInput): CouponBreakdown {
  const discountAmount = roundMoney(input.coupon?.discountAmount ?? 0);
  assertNonNegative("coupon.discountAmount", discountAmount);

  const storeSharePercent =
    input.coupon?.storeSharePercent ?? DEFAULT_COUPON_STORE_SHARE_PERCENT;
  assertPercent("coupon.storeSharePercent", storeSharePercent);

  const storeShare = roundMoney((discountAmount * storeSharePercent) / 100);
  const platformShare = roundMoney(discountAmount - storeShare);

  return {
    discountAmount,
    storeShare,
    platformShare,
    storeSharePercent,
  };
}

/**
 * Calculates the marketplace payout for a single order.
 *
 * The commission base is the gross order value minus the restaurant's share of
 * the coupon. A platform-funded coupon therefore does not reduce the payout or
 * the commission base. The online payment fee is charged only when
 * `paymentMethod` is `"online"`. The anticipation fee, when enabled, is applied
 * to the payout after all other marketplace fees.
 *
 * Every fee is rounded to cents before being summed, matching the way
 * marketplace statements usually present each line.
 *
 * @param input - Order data.
 * @returns A detailed payout statement.
 * @throws {RangeError} When any input is invalid.
 *
 * @example
 * ```ts
 * const payout = calculatePayout({
 *   itemsGross: 24.9,
 *   deliveryFee: 9,
 *   platform: "ifood-basic",
 *   paymentMethod: "online",
 *   coupon: { discountAmount: 5, storeSharePercent: 100 },
 * });
 *
 * payout.netPayout; // 24.51
 * ```
 */
export function calculatePayout(input: OrderInput): PayoutBreakdown {
  assertPlatform(input.platform);

  if (input.paymentMethod !== "online" && input.paymentMethod !== "on-delivery") {
    throw new RangeError('paymentMethod must be either "online" or "on-delivery".');
  }

  assertPositive("itemsGross", input.itemsGross);
  assertNonNegative("deliveryFee", input.deliveryFee ?? 0);
  assertNonNegative("customerServiceFee", input.customerServiceFee ?? 0);
  validateAnticipation(input.anticipation);

  const fees = resolvePlatformFees(input.platform, input.feeOverrides);
  validateFees(fees);

  const itemsGross = roundMoney(input.itemsGross);
  const deliveryFee = roundMoney(input.deliveryFee ?? 0);
  const grossOrderValue = roundMoney(itemsGross + deliveryFee);
  const customerServiceFee = roundMoney(input.customerServiceFee ?? 0);
  const coupon = buildCoupon(input);

  // The restaurant's coupon share reduces both the payout and the fee base.
  // The platform-funded share is a marketplace contribution, so it does not.
  const commissionBase = roundMoney(Math.max(0, grossOrderValue - coupon.storeShare));

  const commission = roundMoney((commissionBase * fees.commissionPercent) / 100);
  const onlinePaymentFee =
    input.paymentMethod === "online"
      ? roundMoney((commissionBase * fees.onlinePaymentFeePercent) / 100)
      : 0;
  const serviceFee = roundMoney((commissionBase * fees.serviceFeePercent) / 100);

  const payoutBeforeAnticipation = roundMoney(
    grossOrderValue - coupon.storeShare - commission - onlinePaymentFee - serviceFee,
  );

  const anticipationApplied = input.anticipation?.enabled === true;
  const anticipationFeePercent =
    input.anticipation?.feePercent ?? fees.anticipationFeePercent;
  const anticipationFee = anticipationApplied
    ? roundMoney((Math.max(0, payoutBeforeAnticipation) * anticipationFeePercent) / 100)
    : 0;

  const totalPlatformFees = roundMoney(
    commission + onlinePaymentFee + serviceFee + anticipationFee,
  );
  const totalDeductions = roundMoney(coupon.storeShare + totalPlatformFees);
  const netPayout = roundMoney(grossOrderValue - totalDeductions);

  const customerPaid = roundMoney(
    Math.max(0, grossOrderValue + customerServiceFee - coupon.discountAmount),
  );

  return {
    itemsGross,
    deliveryFee,
    grossOrderValue,
    coupon,
    commissionBase,
    commission,
    onlinePaymentFee,
    serviceFee,
    anticipationFee,
    totalPlatformFees,
    totalDeductions,
    netPayout,
    customerPaid,
    platformFundedCoupon: coupon.platformShare,
    storeFundedCoupon: coupon.storeShare,
    netPayoutPercent:
      grossOrderValue > 0 ? roundPercent((netPayout / grossOrderValue) * 100) : 0,
    platformFeePercent:
      grossOrderValue > 0 ? roundPercent((totalPlatformFees / grossOrderValue) * 100) : 0,
    totalDeductionPercent:
      grossOrderValue > 0 ? roundPercent((totalDeductions / grossOrderValue) * 100) : 0,
    appliedFees: {
      commissionPercent: fees.commissionPercent,
      onlinePaymentFeePercent: fees.onlinePaymentFeePercent,
      serviceFeePercent: fees.serviceFeePercent,
      anticipationFeePercent,
      anticipationApplied,
    },
  };
}
