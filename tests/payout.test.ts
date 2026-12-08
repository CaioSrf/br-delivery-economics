import { describe, expect, it } from "vitest";
import {
  PLATFORM_PRESETS,
  calculatePayout,
  getPlatformPreset,
} from "../src/index";

describe("calculatePayout", () => {
  it("exposes the reference platform presets", () => {
    expect(PLATFORM_PRESETS["ifood-basic"].commissionPercent).toBe(12);
    expect(PLATFORM_PRESETS["ifood-partner-delivery"].commissionPercent).toBe(23);
    expect(PLATFORM_PRESETS["99food"].commissionPercent).toBe(8.9);
    expect(PLATFORM_PRESETS["direct"].commissionPercent).toBe(0);
    expect(getPlatformPreset("ifood-basic")).not.toBe(
      PLATFORM_PRESETS["ifood-basic"],
    );
  });

  it("supports the 99Food preset and the own-delivery commission override", () => {
    const platformDelivery = calculatePayout({
      itemsGross: 100,
      platform: "99food",
      paymentMethod: "online",
    });
    const ownDelivery = calculatePayout({
      itemsGross: 100,
      platform: "99food",
      paymentMethod: "online",
      feeOverrides: { commissionPercent: 10.9 },
    });

    expect(platformDelivery.commission).toBe(8.9);
    expect(platformDelivery.onlinePaymentFee).toBe(3.2);
    expect(platformDelivery.netPayout).toBe(87.9);

    expect(ownDelivery.commission).toBe(10.9);
    expect(ownDelivery.netPayout).toBe(85.9);
  });

  it("reconciles the real iFood order 9118 with a store-funded coupon", () => {
    const payout = calculatePayout({
      itemsGross: 24.9,
      deliveryFee: 9,
      platform: "ifood-basic",
      paymentMethod: "online",
      coupon: { discountAmount: 5, storeSharePercent: 100 },
    });

    expect(payout.grossOrderValue).toBe(33.9);
    expect(payout.coupon.storeShare).toBe(5);
    expect(payout.coupon.platformShare).toBe(0);
    expect(payout.commissionBase).toBe(28.9);
    expect(payout.commission).toBe(3.47);
    expect(payout.onlinePaymentFee).toBe(0.92);
    expect(payout.totalPlatformFees).toBe(4.39);
    expect(payout.netPayout).toBe(24.51);
    expect(payout.customerPaid).toBe(28.9);
    expect(payout.netPayoutPercent).toBe(72.3);
    expect(payout.platformFeePercent).toBe(12.95);
    expect(payout.totalDeductionPercent).toBe(27.7);
  });

  it("applies the 23% partner-delivery commission only to the fee base", () => {
    const payout = calculatePayout({
      itemsGross: 24.9,
      deliveryFee: 9,
      platform: "ifood-partner-delivery",
      paymentMethod: "online",
      coupon: { discountAmount: 5, storeSharePercent: 100 },
    });

    expect(payout.commission).toBe(6.65);
    expect(payout.onlinePaymentFee).toBe(0.92);
    expect(payout.totalPlatformFees).toBe(7.57);
    expect(payout.netPayout).toBe(21.33);
    expect(payout.netPayoutPercent).toBe(62.92);
  });

  it("charges the online payment fee only for online payments", () => {
    const online = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
    });
    const onDelivery = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "on-delivery",
    });

    expect(online.commission).toBe(12);
    expect(online.onlinePaymentFee).toBe(3.2);
    expect(online.netPayout).toBe(84.8);

    expect(onDelivery.commission).toBe(12);
    expect(onDelivery.onlinePaymentFee).toBe(0);
    expect(onDelivery.netPayout).toBe(88);
  });

  it("applies the anticipation fee to the payout after other platform fees", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      anticipation: { enabled: true },
    });

    expect(payout.commission).toBe(12);
    expect(payout.onlinePaymentFee).toBe(3.2);
    expect(payout.anticipationFee).toBe(1.35);
    expect(payout.totalPlatformFees).toBe(16.55);
    expect(payout.netPayout).toBe(83.45);
    expect(payout.appliedFees.anticipationApplied).toBe(true);
  });

  it("accepts an anticipation fee override", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      anticipation: { enabled: true, feePercent: 2 },
    });

    expect(payout.anticipationFee).toBe(1.7);
    expect(payout.netPayout).toBe(83.1);
    expect(payout.appliedFees.anticipationFeePercent).toBe(2);
  });

  it("supports an additional platform service fee", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      feeOverrides: { serviceFeePercent: 2 },
    });

    expect(payout.serviceFee).toBe(2);
    expect(payout.totalPlatformFees).toBe(17.2);
    expect(payout.netPayout).toBe(82.8);
  });

  it("adds a customer service fee to checkout without touching the payout", () => {
    const payout = calculatePayout({
      itemsGross: 100,
      platform: "ifood-basic",
      paymentMethod: "online",
      customerServiceFee: 5,
    });

    expect(payout.customerPaid).toBe(105);
    expect(payout.netPayout).toBe(84.8);
  });

  it("uses the direct channel without marketplace fees by default", () => {
    const payout = calculatePayout({
      itemsGross: 50,
      deliveryFee: 5,
      platform: "direct",
      paymentMethod: "online",
    });

    expect(payout.commission).toBe(0);
    expect(payout.onlinePaymentFee).toBe(0);
    expect(payout.netPayout).toBe(55);
    expect(payout.customerPaid).toBe(55);
  });

  it("keeps cent-level consistency when every line is rounded", () => {
    const payout = calculatePayout({
      itemsGross: 0.1,
      deliveryFee: 0.2,
      platform: "ifood-basic",
      paymentMethod: "online",
      coupon: { discountAmount: 0.1, storeSharePercent: 100 },
    });

    expect(payout.netPayout).toBe(
      Math.round(
        (payout.grossOrderValue -
          payout.coupon.storeShare -
          payout.totalPlatformFees) *
          100,
      ) / 100,
    );
  });

  it("rejects invalid order input before producing NaN", () => {
    expect(() =>
      calculatePayout({
        itemsGross: 0,
        platform: "ifood-basic",
        paymentMethod: "online",
      }),
    ).toThrow(/greater than zero/);

    expect(() =>
      calculatePayout({
        itemsGross: Number.NaN,
        platform: "ifood-basic",
        paymentMethod: "online",
      }),
    ).toThrow(/finite number/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        deliveryFee: -1,
        platform: "ifood-basic",
        paymentMethod: "online",
      }),
    ).toThrow(/cannot be negative/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "ifood-basic",
        paymentMethod: "online",
        coupon: { discountAmount: -1 },
      }),
    ).toThrow(/cannot be negative/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "ifood-basic",
        paymentMethod: "online",
        coupon: { discountAmount: 5, storeSharePercent: 150 },
      }),
    ).toThrow(/between 0 and 100/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "ifood-basic",
        paymentMethod: "online",
        feeOverrides: { commissionPercent: 101 },
      }),
    ).toThrow(/between 0 and 100/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "ifood-basic",
        paymentMethod: "online",
        anticipation: { enabled: true, feePercent: -1 },
      }),
    ).toThrow(/between 0 and 100/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "not-a-platform" as never,
        paymentMethod: "online",
      }),
    ).toThrow(/Unsupported platform/);

    expect(() =>
      calculatePayout({
        itemsGross: 10,
        platform: "ifood-basic",
        paymentMethod: "cash" as never,
      }),
    ).toThrow(/paymentMethod/);
  });
});
