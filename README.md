# br-delivery-economics

Framework-agnostic unit economics for Brazilian food delivery marketplaces.

Calculate the real payout of a delivery order, the contribution margin after
your own costs, the break-even point, and the menu price needed to hit a target
margin — with iFood, 99Food, or your own channel.

[![GitHub](https://img.shields.io/badge/GitHub-CaioSrf%2Fbr--delivery--economics-181717?logo=github)](https://github.com/CaioSrf/br-delivery-economics)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Why this library exists

A restaurant owner looking at an iFood statement sees a sequence of deductions:
commission, online payment fee, store-funded promotions, platform-funded
promotions, service fees, and sometimes an anticipation fee. The number at the
bottom is not the menu price, and it is not profit either.

Most delivery calculators stop at “gross sales minus commission”. That is not
enough to run a restaurant. To know whether an order is actually healthy, you
also need to subtract COGS, packaging, sales tax, and the real cost of your own
courier when you handle delivery.

`br-delivery-economics` separates those layers:

1. **Marketplace payout** — what the platform actually transfers to the
   restaurant.
2. **Contribution margin** — what remains after the restaurant's variable costs.
3. **Reverse pricing** — the menu price required to reach a contribution margin
   target informed by the user.

The library has **zero runtime dependencies**, no React or DOM assumptions, and
no opinion about your costs or margins. Every business number comes from you.

## What it calculates

- iFood Basic and iFood Partner Delivery commissions
- 99Food and direct-channel orders
- Online payment fees, charged only when the customer pays online
- Receivables anticipation fees
- Store-funded, platform-funded, and 50/50 co-participation coupons
- Customer service fees and platform service fees
- Net payout and a complete deduction statement
- Contribution margin in BRL and percentage
- Break-even order value and break-even item value
- Reverse pricing for a user-defined contribution margin target

## Install

```bash
npm install br-delivery-economics
```

The package ships ESM, CommonJS, and TypeScript declarations.

```ts
// ESM
import { calculatePayout } from "br-delivery-economics";

// CommonJS
const { calculatePayout } = require("br-delivery-economics");
```

Requires Node.js 18 or newer.

## Quick start

### Example 1 — Net payout only

You only want to know what the marketplace will pay for one order. No COGS, no
packaging, no tax.

```ts
import { calculatePayout } from "br-delivery-economics";

const payout = calculatePayout({
  itemsGross: 24.9,
  deliveryFee: 9,
  platform: "ifood-basic",
  paymentMethod: "online",
  coupon: {
    discountAmount: 5,
    storeSharePercent: 100,
  },
});

console.log(payout.grossOrderValue); // 33.90
console.log(payout.commissionBase); // 28.90
console.log(payout.commission); // 3.47
console.log(payout.onlinePaymentFee); // 0.92
console.log(payout.netPayout); // 24.51
console.log(payout.netPayoutPercent); // 72.3
```

The commission base is the order value after the **restaurant's** coupon share.
This is the behavior that reconciles real iFood statements:

```text
gross order      = 24.90 + 9.00 = 33.90
store coupon     = 5.00
commission base  = 33.90 - 5.00 = 28.90
commission (12%) = 3.47
online fee (3.2%)= 0.92
net payout       = 33.90 - 5.00 - 3.47 - 0.92 = 24.51
```

A platform-funded coupon does not reduce the payout. See
[Coupon co-participation](#coupon-co-participation).

### Example 2 — Full contribution margin

Now inform the variable costs of your own operation. The library will not assume
a market-average CMV, packaging cost, tax rate, or courier cost.

```ts
import { calculateOrderEconomics } from "br-delivery-economics";

const { payout, margin } = calculateOrderEconomics(
  {
    itemsGross: 50,
    platform: "ifood-partner-delivery",
    paymentMethod: "online",
  },
  {
    cogs: 12,
    packagingCost: 2,
    taxRate: 6,
    // ownDeliveryCost: 0, // use the real courier cost when you deliver yourself
  },
);

console.log(payout.netPayout); // 36.90
console.log(margin?.totalVariableCosts); // 17.00
console.log(margin?.contributionMargin); // 19.90
console.log(margin?.contributionMarginPercent); // 53.93
console.log(margin?.contributionMarginOnGrossPercent); // 39.80
console.log(margin?.breakEvenOrderValue); // 20.65
```

The formulas:

```text
contribution margin = net payout - cogs - packaging - tax - own courier cost
contribution margin % = contribution margin / net payout
```

Tax is charged on the gross order value by default, because that is the common
Brazilian interpretation of tax on sales. If your accountant uses a different
base, set `taxBase: "net-payout"`.

`margin` is `null` when you call `calculateOrderEconomics` without costs. You
can also call `calculatePayout` and `calculateMargin` separately.

### Example 3 — Reverse pricing for a menu item

You know your costs and the margin you want. The library returns the menu price
needed to get there.

```ts
import { calculateSuggestedPrice } from "br-delivery-economics";

const result = calculateSuggestedPrice({
  platform: "ifood-basic",
  paymentMethod: "online",
  targetMarginPercent: 20,
  cogs: 10,
  packagingCost: 2,
  taxRate: 6,
});

console.log(result.price); // 19.40
console.log(result.netPayout); // 16.45
console.log(result.contributionMargin); // 3.29
console.log(result.contributionMarginPercent); // 20
```

`targetMarginPercent` is the contribution margin as a percentage of the **net
payout**, matching the percentage returned by `calculateMargin`.

When the target is impossible — for example, when fees plus tax plus the target
margin reach or exceed 100% of the order value — the function returns:

```ts
{
  price: null,
  achievable: false,
  // ...
}
```

It never returns `NaN` or `Infinity`.

## Coupon co-participation

Use `coupon.storeSharePercent` to describe who funds the promotion.

| `storeSharePercent` | Who pays the discount | Effect on payout |
| --- | --- | --- |
| `100` | Restaurant funds everything | Full discount reduces payout and the fee base |
| `50` | 50/50 co-participation | Half of the discount reduces payout and the fee base |
| `0` | Marketplace funds everything | Discount does not reduce payout or the fee base |

```ts
const order = {
  itemsGross: 100,
  platform: "ifood-basic",
  paymentMethod: "online",
  coupon: { discountAmount: 20 },
} as const;

const storeFunded = calculatePayout({
  ...order,
  coupon: { discountAmount: 20, storeSharePercent: 100 },
});
const split = calculatePayout({
  ...order,
  coupon: { discountAmount: 20, storeSharePercent: 50 },
});
const platformFunded = calculatePayout({
  ...order,
  coupon: { discountAmount: 20, storeSharePercent: 0 },
});

storeFunded.netPayout; // 67.84
split.netPayout; // 76.32
platformFunded.netPayout; // 84.80
```

In all three cases the customer pays `80.00`. The difference is who covers the
missing `20.00`.

## Payment method, service fees, and anticipation

```ts
const payout = calculatePayout({
  itemsGross: 100,
  platform: "ifood-basic",
  paymentMethod: "online",
  customerServiceFee: 5, // charged to the customer, retained by the platform
  anticipation: { enabled: true }, // uses the platform preset rate
  feeOverrides: {
    serviceFeePercent: 0, // optional platform service fee on the restaurant
  },
});
```

- The online payment fee is charged only when `paymentMethod` is `"online"`.
- `customerServiceFee` affects what the customer pays, not the restaurant payout.
- `feeOverrides.serviceFeePercent` is a platform service fee deducted from the
  restaurant.
- `anticipation.enabled` applies the anticipation fee to the payout after all
  other marketplace fees. Use `anticipation.feePercent` to override the preset.
- Every fee rate can be overridden with `feeOverrides`.

## Platform presets

The library includes reference presets, not contractual truth. Always confirm
the rates in your own contract or payout statement.

| Platform | Commission | Online payment | Anticipation |
| --- | ---: | ---: | ---: |
| `ifood-basic` | 12% | 3.2% | 1.59% |
| `ifood-partner-delivery` | 23% | 3.2% | 1.59% |
| `99food` | 8.9% | 3.2% | 0% |
| `direct` | 0% | 0% | 0% |

Notes:

- The 99Food preset uses the platform-delivery commission. For own-delivery
  contracts, override it:
  ```ts
  feeOverrides: { commissionPercent: 10.9 }
  ```
- Anticipation rates are only applied when `anticipation.enabled` is `true`.
- The direct channel has no marketplace fees by default. Add your own gateway or
  card-machine fee with `feeOverrides.onlinePaymentFeePercent` if needed.

You can read or extend a preset programmatically:

```ts
import { PLATFORM_PRESETS, getPlatformPreset, resolvePlatformFees } from "br-delivery-economics";

PLATFORM_PRESETS["ifood-basic"];
getPlatformPreset("99food");
resolvePlatformFees("ifood-basic", { commissionPercent: 12.5 });
```

## API reference

### `calculatePayout(input: OrderInput): PayoutBreakdown`

Calculates the marketplace statement for a single order.

Required fields:

| Field | Type | Description |
| --- | --- | --- |
| `itemsGross` | `number` | Gross item value in BRL. Must be greater than zero. |
| `platform` | `Platform` | `ifood-basic`, `ifood-partner-delivery`, `99food`, or `direct`. |
| `paymentMethod` | `PaymentMethod` | `online` or `on-delivery`. |

Optional fields:

| Field | Type | Description |
| --- | --- | --- |
| `deliveryFee` | `number` | Delivery fee charged to the customer. Defaults to `0`. |
| `coupon` | `CouponRules` | Discount amount and restaurant share (0–100). |
| `customerServiceFee` | `number` | Service fee charged to the customer. Defaults to `0`. |
| `anticipation` | `AnticipationOptions` | Enable anticipation and optionally override its rate. |
| `feeOverrides` | `FeeOverrides` | Override commission, online, service, or anticipation rates. |

The result includes `grossOrderValue`, `coupon`, `commissionBase`, `commission`,
`onlinePaymentFee`, `serviceFee`, `anticipationFee`, `totalPlatformFees`,
`totalDeductions`, `netPayout`, `customerPaid`, percentages, and the applied fee
rates.

### `calculateMargin(payout: PayoutBreakdown, costs?: VariableCosts): MarginBreakdown`

Calculates contribution margin, percentages, and break-even from a payout
statement.

`VariableCosts`:

| Field | Type | Description |
| --- | --- | --- |
| `cogs` | `number` | Cost of goods sold / CMV. Defaults to `0`. |
| `packagingCost` | `number` | Packaging cost. Defaults to `0`. |
| `taxRate` | `number` | Sales tax rate in percent. Defaults to `0`. |
| `taxBase` | `"gross" \| "net-payout"` | Tax base. Defaults to `"gross"`. |
| `ownDeliveryCost` | `number` | Real cost of the restaurant's own courier. Defaults to `0`. |

`contributionMarginPercent` is `null` when net payout is zero or negative.

### `calculateOrderEconomics(input: OrderInput, costs?: VariableCosts): OrderEconomics`

Convenience wrapper returning `{ payout, margin }`. `margin` is `null` when
`costs` is omitted.

### `calculateSuggestedPrice(input: SuggestedPriceInput): SuggestedPriceResult`

Returns the menu price needed to reach `targetMarginPercent`.

Required fields:

| Field | Type | Description |
| --- | --- | --- |
| `platform` | `Platform` | Marketplace or sales channel. |
| `paymentMethod` | `PaymentMethod` | `online` or `on-delivery`. |
| `targetMarginPercent` | `number` | Target contribution margin as a percentage of net payout (0–100). |
| `cogs` | `number` | Cost of goods sold. |

Optional fields: `packagingCost`, `taxRate`, `taxBase`, `ownDeliveryCost`,
`deliveryFee`, `coupon`, `anticipation`, `feeOverrides`.

### Validation

Invalid, negative, non-finite, or out-of-range values throw a `RangeError` with
a descriptive message. The library does not silently coerce invalid input into
`NaN`.

## Design principles

- **Framework agnostic.** No React, DOM, browser, or database dependency.
- **No hidden assumptions.** No default CMV, packaging, tax, or margin target.
- **Deterministic money.** Every fee line is rounded to cents before being
  summed, matching the way marketplace statements are presented.
- **Explicit impossible states.** Reverse pricing returns `null` when the target
  cannot be reached. Break-even returns `null` when the fee and tax structure
  makes it impossible.
- **Small surface area.** Pure functions, serializable inputs and outputs, easy
  to test and to embed in a server, dashboard, CLI, or React app.

## Important disclaimer

This library is an independent open-source project and is not affiliated with
iFood, 99Food, or any other marketplace. Fee presets are reference values based
on publicly advertised rates and may change. Tax treatment varies by regime and
municipality. Always validate the numbers against your contract, payout
statement, and accountant.

## Contributing

Contributions are welcome.

```bash
git clone https://github.com/CaioSrf/br-delivery-economics.git
cd br-delivery-economics
npm install
npm test
npm run typecheck
npm run build
```

Before opening a pull request:

1. Add or update tests for any behavior change.
2. Keep the public API backward compatible whenever possible.
3. Document new inputs and outputs in this README.
4. Cite an official source when changing a platform preset.
5. Run `npm test`, `npm run typecheck`, and `npm run build`.

Bug reports should include the order inputs, the platform, the expected payout,
and the actual payout. Please do not include customer personal data.

## License

MIT © 2026 Caio Freitas. See [LICENSE](LICENSE).
