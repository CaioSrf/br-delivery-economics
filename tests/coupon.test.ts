import { describe, expect, it } from "vitest";
import { calculatePayout } from "../src/index";

const baseOrder = {
  itemsGross: 100,
  platform: "ifood-basic",
  paymentMethod: "online",
} as const;

describe("coupon co-participation", () => {
  it("charges the full coupon to the restaurant at 100% store share", () => {
    const payout = calculatePayout({
      ...baseOrder,
      coupon: { discountAmount: 20, storeSharePercent: 100 },
    });

    expect(payout.coupon.storeShare).toBe(20);
    expect(payout.coupon.platformShare).toBe(0);
    expect(payout.commissionBase).toBe(80);
    expect(payout.commission).toBe(9.6);
    expect(payout.onlinePaymentFee).toBe(2.56);
    expect(payout.netPayout).toBe(67.84);
    expect(payout.customerPaid).toBe(80);
    expect(payout.storeFundedCoupon).toBe(20);
    expect(payout.platformFundedCoupon).toBe(0);
  });

  it("splits a 50/50 coupon and keeps the platform-funded half out of the payout", () => {
    const payout = calculatePayout({
      ...baseOrder,
      coupon: { discountAmount: 20, storeSharePercent: 50 },
    });

    expect(payout.coupon.storeShare).toBe(10);
    expect(payout.coupon.platformShare).toBe(10);
    expect(payout.commissionBase).toBe(90);
    expect(payout.commission).toBe(10.8);
    expect(payout.onlinePaymentFee).toBe(2.88);
    expect(payout.netPayout).toBe(76.32);
    expect(payout.customerPaid).toBe(80);
    expect(payout.platformFundedCoupon).toBe(10);
  });

  it("keeps the full payout when the marketplace funds the entire coupon", () => {
    const payout = calculatePayout({
      ...baseOrder,
      coupon: { discountAmount: 20, storeSharePercent: 0 },
    });

    expect(payout.coupon.storeShare).toBe(0);
    expect(payout.coupon.platformShare).toBe(20);
    expect(payout.commissionBase).toBe(100);
    expect(payout.netPayout).toBe(84.8);
    expect(payout.customerPaid).toBe(80);
    expect(payout.platformFundedCoupon).toBe(20);
  });

  it("defaults to a 100% store-funded coupon", () => {
    const payout = calculatePayout({
      ...baseOrder,
      coupon: { discountAmount: 20 },
    });

    expect(payout.coupon.storeSharePercent).toBe(100);
    expect(payout.coupon.storeShare).toBe(20);
    expect(payout.netPayout).toBe(67.84);
  });

  it("allows a coupon larger than the order without creating negative fees", () => {
    const payout = calculatePayout({
      itemsGross: 10,
      platform: "ifood-basic",
      paymentMethod: "online",
      coupon: { discountAmount: 20, storeSharePercent: 100 },
    });

    expect(payout.commissionBase).toBe(0);
    expect(payout.commission).toBe(0);
    expect(payout.onlinePaymentFee).toBe(0);
    expect(payout.netPayout).toBe(-10);
    expect(payout.customerPaid).toBe(0);
    expect(payout.netPayoutPercent).toBe(-100);
  });

  it("does not make the restaurant pay more than its share when the coupon exceeds the order", () => {
    const payout = calculatePayout({
      itemsGross: 10,
      platform: "ifood-basic",
      paymentMethod: "online",
      coupon: { discountAmount: 20, storeSharePercent: 50 },
    });

    expect(payout.coupon.storeShare).toBe(10);
    expect(payout.coupon.platformShare).toBe(10);
    expect(payout.commissionBase).toBe(0);
    expect(payout.netPayout).toBe(0);
    expect(payout.customerPaid).toBe(0);
  });

  it("adds the customer service fee after the coupon discount", () => {
    const payout = calculatePayout({
      ...baseOrder,
      customerServiceFee: 5,
      coupon: { discountAmount: 20, storeSharePercent: 50 },
    });

    expect(payout.customerPaid).toBe(85);
    expect(payout.netPayout).toBe(76.32);
  });
});
