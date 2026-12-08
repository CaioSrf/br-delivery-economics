import { describe, expect, it } from "vitest";
import {
  calculateMargin,
  calculateOrderEconomics,
  calculatePayout,
} from "../src/index";

const partnerOrder = {
  itemsGross: 50,
  platform: "ifood-partner-delivery",
  paymentMethod: "online",
} as const;

describe("calculateMargin", () => {
  it("calculates contribution margin with CMV, packaging and tax", () => {
    const payout = calculatePayout(partnerOrder);
    const margin = calculateMargin(payout, {
      cogs: 12,
      packagingCost: 2,
      taxRate: 6,
    });

    expect(payout.netPayout).toBe(36.9);
    expect(margin.cogs).toBe(12);
    expect(margin.packagingCost).toBe(2);
    expect(margin.tax).toBe(3);
    expect(margin.totalVariableCosts).toBe(17);
    expect(margin.contributionMargin).toBe(19.9);
    expect(margin.contributionMarginPercent).toBe(53.93);
    expect(margin.contributionMarginOnGrossPercent).toBe(39.8);
    expect(margin.isProfitable).toBe(true);
    expect(margin.breakEvenOrderValue).toBe(20.65);
    expect(margin.breakEvenItemsGross).toBe(20.65);
  });

  it("supports tax on net payout when the accountant requires it", () => {
    const payout = calculatePayout(partnerOrder);
    const margin = calculateMargin(payout, {
      cogs: 12,
      packagingCost: 2,
      taxRate: 6,
      taxBase: "net-payout",
    });

    expect(margin.tax).toBe(2.21);
    expect(margin.totalVariableCosts).toBe(16.21);
    expect(margin.contributionMargin).toBe(20.69);
    expect(margin.contributionMarginPercent).toBe(56.07);
    expect(margin.breakEvenOrderValue).toBe(20.18);
    expect(margin.taxBase).toBe("net-payout");
  });

  it("returns a null margin from the convenience wrapper when costs are omitted", () => {
    const result = calculateOrderEconomics(partnerOrder);

    expect(result.payout.netPayout).toBe(36.9);
    expect(result.margin).toBeNull();
  });

  it("includes the coupon store share in the break-even calculation", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      coupon: { discountAmount: 20, storeSharePercent: 50 },
    });
    const margin = calculateMargin(payout, {
      cogs: 10,
      taxRate: 6,
    });

    expect(margin.breakEvenOrderValue).toBe(23.45);
    expect(margin.breakEvenItemsGross).toBe(23.45);
  });

  it("returns a 100% margin when no variable costs are provided", () => {
    const payout = calculatePayout(partnerOrder);
    const margin = calculateMargin(payout);

    expect(margin.totalVariableCosts).toBe(0);
    expect(margin.contributionMargin).toBe(36.9);
    expect(margin.contributionMarginPercent).toBe(100);
    expect(margin.contributionMarginOnGrossPercent).toBe(73.8);
    expect(margin.breakEvenOrderValue).toBe(0);
    expect(margin.breakEvenItemsGross).toBe(0);
  });

  it("reports a negative contribution margin when costs exceed the payout", () => {
    const payout = calculatePayout({
      itemsGross: 20,
      platform: "ifood-basic",
      paymentMethod: "online",
    });
    const margin = calculateMargin(payout, {
      cogs: 20,
      packagingCost: 2,
      taxRate: 6,
    });

    expect(payout.netPayout).toBe(16.96);
    expect(margin.totalVariableCosts).toBe(23.2);
    expect(margin.contributionMargin).toBe(-6.24);
    expect(margin.contributionMarginPercent).toBe(-36.79);
    expect(margin.isProfitable).toBe(false);
    expect(margin.breakEvenOrderValue).toBe(27.92);
  });

  it("includes the restaurant's own courier cost", () => {
    const payout = calculatePayout(partnerOrder);
    const margin = calculateMargin(payout, {
      cogs: 10,
      packagingCost: 1,
      ownDeliveryCost: 6,
      taxRate: 6,
    });

    expect(margin.ownDeliveryCost).toBe(6);
    expect(margin.totalVariableCosts).toBe(20);
    expect(margin.contributionMargin).toBe(16.9);
  });

  it("returns null for break-even when fees plus tax exceed the order value", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      feeOverrides: { commissionPercent: 60 },
    });
    const margin = calculateMargin(payout, {
      cogs: 10,
      taxRate: 50,
    });

    expect(margin.breakEvenOrderValue).toBeNull();
    expect(margin.breakEvenItemsGross).toBeNull();
  });

  it("rejects invalid cost input", () => {
    const payout = calculatePayout(partnerOrder);

    expect(() => calculateMargin(payout, { cogs: -1 })).toThrow(/cannot be negative/);
    expect(() => calculateMargin(payout, { packagingCost: -1 })).toThrow(
      /cannot be negative/,
    );
    expect(() => calculateMargin(payout, { ownDeliveryCost: -1 })).toThrow(
      /cannot be negative/,
    );
    expect(() => calculateMargin(payout, { taxRate: 101 })).toThrow(/between 0 and 100/);
    expect(() =>
      calculateMargin(payout, { taxBase: "invalid" as never }),
    ).toThrow(/taxBase/);
  });
});
