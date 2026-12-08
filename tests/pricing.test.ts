import { describe, expect, it } from "vitest";
import { calculateSuggestedPrice } from "../src/index";

describe("calculateSuggestedPrice", () => {
  it("prices a menu item for a 20% contribution margin", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 20,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
    });

    expect(result.achievable).toBe(true);
    expect(result.price).toBe(19.4);
    expect(result.grossOrderValue).toBe(19.4);
    expect(result.netPayout).toBe(16.45);
    expect(result.contributionMargin).toBe(3.29);
    expect(result.contributionMarginPercent).toBe(20);
    expect(result.targetMarginPercent).toBe(20);
  });

  it("prices a menu item for a 30% contribution margin", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 30,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
    });

    expect(result.price).toBe(22.49);
    expect(result.contributionMargin).toBe(5.72);
    expect(result.contributionMarginPercent).toBe(29.99);
  });

  it("accounts for a 50/50 coupon and a charged delivery fee", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 20,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
      deliveryFee: 4,
      coupon: { discountAmount: 10, storeSharePercent: 50 },
    });

    expect(result.price).toBe(20.89);
    expect(result.grossOrderValue).toBe(24.89);
    expect(result.contributionMargin).toBe(3.37);
    expect(result.contributionMarginPercent).toBeGreaterThanOrEqual(19.95);
    expect(result.contributionMarginPercent).toBeLessThanOrEqual(20.05);
  });

  it("accounts for on-delivery payment and the restaurant's own courier", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "on-delivery",
      targetMarginPercent: 15,
      cogs: 8,
      packagingCost: 1,
      taxRate: 6,
      ownDeliveryCost: 5,
      deliveryFee: 6,
    });

    expect(result.price).toBe(14.35);
    expect(result.grossOrderValue).toBe(20.35);
    expect(result.contributionMargin).toBe(2.69);
    expect(result.contributionMarginPercent).toBeGreaterThanOrEqual(14.95);
    expect(result.contributionMarginPercent).toBeLessThanOrEqual(15.05);
  });

  it("supports tax on net payout", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 20,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
      taxBase: "net-payout",
    });

    expect(result.price).toBe(19.12);
    expect(result.contributionMarginPercent).toBeGreaterThanOrEqual(19.95);
    expect(result.contributionMarginPercent).toBeLessThanOrEqual(20.05);
  });

  it("returns unachievable when fees plus tax plus target reach 100%", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 95,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
    });

    expect(result.achievable).toBe(false);
    expect(result.price).toBeNull();
    expect(result.grossOrderValue).toBeNull();
    expect(result.netPayout).toBeNull();
    expect(result.contributionMargin).toBeNull();
    expect(result.contributionMarginPercent).toBeNull();
  });

  it("supports anticipation in the price build-up", () => {
    const result = calculateSuggestedPrice({
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 20,
      cogs: 10,
      packagingCost: 2,
      taxRate: 6,
      anticipation: { enabled: true },
    });

    expect(result.achievable).toBe(true);
    expect(result.price).toBeGreaterThan(19.4);
    expect(result.contributionMarginPercent).toBeGreaterThanOrEqual(19.95);
    expect(result.contributionMarginPercent).toBeLessThanOrEqual(20.05);
  });

  it("rejects invalid pricing input", () => {
    const base = {
      platform: "ifood-basic",
      paymentMethod: "online",
      targetMarginPercent: 20,
      cogs: 10,
    } as const;

    expect(() =>
      calculateSuggestedPrice({ ...base, targetMarginPercent: 101 }),
    ).toThrow(/between 0 and 100/);
    expect(() => calculateSuggestedPrice({ ...base, cogs: -1 })).toThrow(
      /cannot be negative/,
    );
    expect(() => calculateSuggestedPrice({ ...base, taxRate: 101 })).toThrow(
      /between 0 and 100/,
    );
    expect(() =>
      calculateSuggestedPrice({
        ...base,
        coupon: { discountAmount: 5, storeSharePercent: 150 },
      }),
    ).toThrow(/between 0 and 100/);
    expect(() =>
      calculateSuggestedPrice({ ...base, taxBase: "invalid" as never }),
    ).toThrow(/taxBase/);
    expect(() =>
      calculateSuggestedPrice({ ...base, platform: "invalid" as never }),
    ).toThrow(/Unsupported platform/);
    expect(() =>
      calculateSuggestedPrice({ ...base, paymentMethod: "cash" as never }),
    ).toThrow(/paymentMethod/);
  });
});
