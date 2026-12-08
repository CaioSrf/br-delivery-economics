/**
 * Public types for `br-delivery-economics`.
 *
 * The library models a single delivery order. All monetary values are in
 * Brazilian reais (BRL) and all percentages are expressed as percentage points
 * (for example, `12` means 12%).
 */

/**
 * Supported marketplace / sales channel identifiers.
 *
 * - `ifood-basic`: iFood Basic plan, where the restaurant handles delivery.
 * - `ifood-partner-delivery`: iFood Partner Delivery plan, where iFood handles delivery.
 * - `99food`: 99Food marketplace. The default preset uses the platform-delivery
 *   commission; use `feeOverrides.commissionPercent` for the own-delivery rate.
 * - `direct`: the restaurant's own channel (website, WhatsApp, phone).
 */
export type Platform = "ifood-basic" | "ifood-partner-delivery" | "99food" | "direct";

/** How the customer pays for the order. */
export type PaymentMethod = "online" | "on-delivery";

/**
 * The revenue base used to calculate sales tax.
 *
 * - `gross`: tax is charged on the full order value (items + delivery fee).
 *   This is the default and matches the common Brazilian understanding of
 *   tax on gross sales.
 * - `net-payout`: tax is charged on the amount the restaurant receives after
 *   marketplace deductions. Use this only when your accountant confirms it.
 */
export type TaxBase = "gross" | "net-payout";

/**
 * Coupon / promotional subsidy rules.
 *
 * The total discount is always granted to the customer. `storeSharePercent`
 * defines how much of that discount is funded by the restaurant. The remainder
 * is considered platform-funded and does not reduce the restaurant's payout.
 */
export interface CouponRules {
  /** Total discount granted to the customer, in BRL. Must be >= 0. */
  discountAmount: number;
  /**
   * Percentage of the discount funded by the restaurant, from 0 to 100.
   *
   * - `100`: the restaurant funds the whole coupon.
   * - `50`: a 50/50 co-participation campaign.
   * - `0`: the marketplace funds the whole coupon.
   *
   * Defaults to `100` when omitted.
   */
  storeSharePercent?: number;
}

/**
 * Marketplace fee rates. Every rate is a percentage of the commission base,
 * except `anticipationFeePercent`, which is applied to the payout after the
 * other marketplace fees.
 */
export interface PlatformFees {
  /** Marketplace commission, in percent. */
  commissionPercent: number;
  /** Online payment processing fee, in percent. Applied only to online payments. */
  onlinePaymentFeePercent: number;
  /** Additional platform service fee deducted from the restaurant, in percent. */
  serviceFeePercent?: number;
  /** Receivables anticipation fee, in percent of the post-fee payout. */
  anticipationFeePercent?: number;
}

/** Partial overrides for the selected platform preset. */
export type FeeOverrides = Partial<PlatformFees>;

/** Receivables anticipation options. */
export interface AnticipationOptions {
  /**
   * Whether the restaurant anticipates the payout. Defaults to `false`.
   * When `true`, the platform preset's anticipation rate is used unless
   * `feePercent` is provided.
   */
  enabled?: boolean;
  /** Optional anticipation fee override, in percent. */
  feePercent?: number;
}

/**
 * Input required to calculate the payout of a single order.
 *
 * Only `itemsGross`, `platform` and `paymentMethod` are mandatory. Delivery
 * fees, coupons, service fees and anticipation are optional.
 */
export interface OrderInput {
  /** Gross value of the items before discounts, in BRL. Must be > 0. */
  itemsGross: number;
  /** Delivery fee charged to the customer, in BRL. Defaults to 0. */
  deliveryFee?: number;
  /** Marketplace or sales channel. */
  platform: Platform;
  /** Customer payment method. */
  paymentMethod: PaymentMethod;
  /** Coupon / subsidy rules. Omit when there is no coupon. */
  coupon?: CouponRules;
  /**
   * Service fee charged to the customer at checkout and retained by the
   * platform, in BRL. It affects what the customer pays but not the restaurant
   * payout. Defaults to 0.
   */
  customerServiceFee?: number;
  /** Optional receivables anticipation configuration. */
  anticipation?: AnticipationOptions;
  /** Overrides for the platform preset rates. */
  feeOverrides?: FeeOverrides;
}

/** Fee rates actually applied to the order. */
export interface AppliedFees {
  commissionPercent: number;
  onlinePaymentFeePercent: number;
  serviceFeePercent: number;
  anticipationFeePercent: number;
  /** Whether the anticipation fee was applied to this order. */
  anticipationApplied: boolean;
}

/** Detailed coupon split between the restaurant and the marketplace. */
export interface CouponBreakdown {
  /** Total discount granted to the customer, in BRL. */
  discountAmount: number;
  /** Portion funded by the restaurant, in BRL. */
  storeShare: number;
  /** Portion funded by the marketplace, in BRL. */
  platformShare: number;
  /** Percentage of the discount funded by the restaurant. */
  storeSharePercent: number;
}

/**
 * Full payout statement for a single order.
 *
 * The formulas are:
 *
 * ```text
 * grossOrderValue = itemsGross + deliveryFee
 * commissionBase  = max(0, grossOrderValue - coupon.storeShare)
 * commission      = commissionBase * commissionPercent / 100
 * onlineFee       = online ? commissionBase * onlinePaymentFeePercent / 100 : 0
 * serviceFee      = commissionBase * serviceFeePercent / 100
 * netPayout       = grossOrderValue
 *                   - coupon.storeShare
 *                   - commission
 *                   - onlineFee
 *                   - serviceFee
 *                   - anticipationFee
 * ```
 */
export interface PayoutBreakdown {
  /** Gross item value, in BRL. */
  itemsGross: number;
  /** Delivery fee charged to the customer, in BRL. */
  deliveryFee: number;
  /** Items plus delivery fee, in BRL. */
  grossOrderValue: number;
  /** Coupon split between restaurant and marketplace. */
  coupon: CouponBreakdown;
  /** Base used for commission, online payment fee and service fee, in BRL. */
  commissionBase: number;
  /** Marketplace commission, in BRL. */
  commission: number;
  /** Online payment processing fee, in BRL. Zero for on-delivery payments. */
  onlinePaymentFee: number;
  /** Additional platform service fee deducted from the restaurant, in BRL. */
  serviceFee: number;
  /** Receivables anticipation fee, in BRL. Zero when anticipation is disabled. */
  anticipationFee: number;
  /** Sum of commission, online fee, service fee and anticipation fee, in BRL. */
  totalPlatformFees: number;
  /** Sum of coupon store share and all platform fees, in BRL. */
  totalDeductions: number;
  /** Amount the restaurant receives, in BRL. Can be negative in extreme cases. */
  netPayout: number;
  /** Amount the customer pays at checkout, in BRL. */
  customerPaid: number;
  /** Portion of the coupon funded by the marketplace, in BRL. */
  platformFundedCoupon: number;
  /** Portion of the coupon funded by the restaurant, in BRL. */
  storeFundedCoupon: number;
  /** `netPayout / grossOrderValue`, in percent. */
  netPayoutPercent: number;
  /** `totalPlatformFees / grossOrderValue`, in percent. */
  platformFeePercent: number;
  /** `totalDeductions / grossOrderValue`, in percent. */
  totalDeductionPercent: number;
  /** Rates actually used in the calculation. */
  appliedFees: AppliedFees;
}

/**
 * Optional variable costs used to calculate contribution margin.
 *
 * The library never assumes a market-average margin or cost. Every value must
 * come from the user's own operation.
 */
export interface VariableCosts {
  /** Cost of goods sold (ingredients / CMV), in BRL. Defaults to 0. */
  cogs?: number;
  /** Packaging cost, in BRL. Defaults to 0. */
  packagingCost?: number;
  /** Sales tax rate, in percent. Defaults to 0. */
  taxRate?: number;
  /** Revenue base used for tax. Defaults to `gross`. */
  taxBase?: TaxBase;
  /** Real cost of the restaurant's own courier, in BRL. Defaults to 0. */
  ownDeliveryCost?: number;
}

/**
 * Contribution margin statement for a single order.
 *
 * ```text
 * contributionMargin = netPayout - cogs - packagingCost - tax - ownDeliveryCost
 * contributionMarginPercent = contributionMargin / netPayout
 * ```
 */
export interface MarginBreakdown {
  /** Net payout used as the margin base, in BRL. */
  netPayout: number;
  /** Cost of goods sold, in BRL. */
  cogs: number;
  /** Packaging cost, in BRL. */
  packagingCost: number;
  /** Sales tax paid on this order, in BRL. */
  tax: number;
  /** Own courier cost, in BRL. */
  ownDeliveryCost: number;
  /** Sum of all variable costs, in BRL. */
  totalVariableCosts: number;
  /** Contribution margin in BRL. Can be negative. */
  contributionMargin: number;
  /**
   * Contribution margin as a percentage of net payout.
   * `null` when net payout is zero or negative, because the percentage would
   * not be meaningful.
   */
  contributionMarginPercent: number | null;
  /** Contribution margin as a percentage of the gross order value. */
  contributionMarginOnGrossPercent: number;
  /**
   * Gross order value (items + delivery fee) needed for contribution margin to
   * reach zero. `null` when break-even is mathematically impossible with the
   * current fee and tax structure.
   */
  breakEvenOrderValue: number | null;
  /** Item value needed for break-even, in BRL. Delivery fee is excluded. */
  breakEvenItemsGross: number | null;
  /** Whether the order has a non-negative contribution margin. */
  isProfitable: boolean;
  /** Tax rate used, in percent. */
  taxRate: number;
  /** Tax base used. */
  taxBase: TaxBase;
}

/** Combined payout and margin result for a single order. */
export interface OrderEconomics {
  /** Marketplace payout statement. Always present. */
  payout: PayoutBreakdown;
  /** Contribution margin statement. `null` when no variable costs are provided. */
  margin: MarginBreakdown | null;
}

/**
 * Input for reverse pricing.
 *
 * `targetMarginPercent` is the desired contribution margin as a percentage of
 * the net payout, matching the denominator used by `MarginBreakdown`.
 */
export interface SuggestedPriceInput {
  /** Marketplace or sales channel. */
  platform: Platform;
  /** Customer payment method. */
  paymentMethod: PaymentMethod;
  /** Desired contribution margin as a percentage of net payout, from 0 to 100. */
  targetMarginPercent: number;
  /** Cost of goods sold (ingredients / CMV), in BRL. Must be >= 0. */
  cogs: number;
  /** Packaging cost, in BRL. Defaults to 0. */
  packagingCost?: number;
  /** Sales tax rate, in percent. Defaults to 0. */
  taxRate?: number;
  /** Revenue base used for tax. Defaults to `gross`. */
  taxBase?: TaxBase;
  /** Real cost of the restaurant's own courier, in BRL. Defaults to 0. */
  ownDeliveryCost?: number;
  /** Delivery fee charged to the customer, in BRL. Defaults to 0. */
  deliveryFee?: number;
  /** Coupon / subsidy rules. Omit when there is no coupon. */
  coupon?: CouponRules;
  /** Optional receivables anticipation configuration. */
  anticipation?: AnticipationOptions;
  /** Overrides for the platform preset rates. */
  feeOverrides?: FeeOverrides;
}

/** Result of reverse pricing. */
export interface SuggestedPriceResult {
  /**
   * Suggested menu price for the items, in BRL.
   * `null` when the target margin cannot be reached with the given fee and tax
   * structure.
   */
  price: number | null;
  /** Suggested gross order value (items + delivery fee), in BRL. */
  grossOrderValue: number | null;
  /** Net payout expected at the suggested price, in BRL. */
  netPayout: number | null;
  /** Contribution margin expected at the suggested price, in BRL. */
  contributionMargin: number | null;
  /** Contribution margin as a percentage of net payout at the suggested price. */
  contributionMarginPercent: number | null;
  /** Target margin used, in percent. */
  targetMarginPercent: number;
  /** Whether a valid price was found. */
  achievable: boolean;
}
