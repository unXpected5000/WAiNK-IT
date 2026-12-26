# Vehicle data — Indian catalogue, specs & prices

Requirement (owner, 2026-12-26): Indian vehicles/models specifically,
with updated prices and tags, and detailed info per vehicle — fuel type
(electric/diesel/petrol/CNG/hybrid), claimed mileage (ARAI kmpl; km/kg
CNG; km/kWh + range EV), model/make year (generation years), variant,
and estimated prices (new ex-showroom/on-road, used/resale).
**No API keys** for any of this.

## Where the data comes from (no-key, licence-clean)

**Primary source: `india-new-car-prices` (CarUnbox), CC BY 4.0.**
1,856 variants of 224 models from 24 brands; 1,701 with maker
ex-showroom price; per row: brand, model, variant, body, fuel, gearbox,
ex-showroom ₹, engine cc, power, torque, mileage, battery, range,
seats, dimensions, boot, airbags, Bharat NCAP stars, maker source page.
Credit required: "Source: CarUnbox".
https://dev.to/carunbox_in/a-free-csv-of-every-new-car-price-in-india-straight-from-the-carmakers-5lf ·
data: https://raw.githubusercontent.com/SouravAggarwal/india-new-car-prices/main/india-new-car-prices.csv
(Licence checked at import on 2026-12-26: the source repo README states
CC BY 4.0, credit "Source: CarUnbox" with a link.)

**Not used:** scraping CarWale/CarDekho — their terms prohibit scraping/
data-mining/commercial reuse, and paid scraper APIs violate the no-key
rule anyway. Kaggle Indian datasets (used listings, specs) are
per-dataset licence; usable for offline analysis/calibration after a
licence check, not as a redistributed catalogue by default.
https://apis.io/api-terms/cardekho/cardekho-terms-of-service/ ·
https://apis.io/api-terms/carwale/carwale-terms-of-service/ ·
https://www.kaggle.com/datasets/raghavpurohit07/used-car-listings-in-india

**Manual layer (ours):** generation/year bands, facelift years, badge
aliases for OCR matching, rarity tier, tags, discontinued status —
curated by hand for top models, stored in this repo as JSON. Factual
specs (fuel, mileage, years) are facts; we write our own summaries and
never copy aggregator prose/photos.

## Keeping prices updated without keys

1. **Bundled catalogue** in the app (works offline, zero cost).
2. **Refresh with app updates:** re-import the CC BY CSV, diff, bump
   `catalogue_version`, ship. Simple, fully under our control.
3. **Optional static-JSON fetch:** app optionally fetches
   `catalogue.json` from this repo via GitHub raw (no key, no account),
   caches it, falls back to bundled data offline. Privacy note: the
   fetch reveals only an app data check; no user data sent. Decide at
   M3; default OFF until owner approves.
4. Every record carries `updated_at` + `source`; UI shows
   "Prices are estimates · data updated <date>". Stale data degrades
   gracefully into wider estimate ranges, never fake precision.

## Price estimation (on-device, plain code)

- **New ex-showroom:** from catalogue variant row (maker price).
- **New on-road estimate (default Maharashtra):** ex-showroom + road
  tax + registration + insurance heuristic + TCS where applicable.
  Labelled estimate; state selectable later. (The CC BY source also
  publishes a road-tax-by-state file with state document links.)
- **Used/resale estimate range:** depreciation curve on ex-showroom by
  age band, adjusted for fuel/brand demand; shown as a range (±~10%).
  Anchors from Indian market reporting: cars retain roughly 79%/67%/59%
  of on-road price at 1/3/5 years (dealer prices, Autocar India ×
  Spinny study as reported); IRDAI IDV schedule is 5/15/20/30/40/50%
  depreciation to 5 years — a floor reference, not market value.
  https://toffeetools.com/used-car-price-calculator ·
  https://vehicleerp.com/calculators/used-car-depreciation-idv-calculator
  Unknown km/owners/condition ⇒ assume typical (10–12k km/year, good
  condition) and widen the range; user can refine with year/km/owner
  inputs on the card.
- **Discontinued models:** no new price; show last known ex-showroom
  (with year) + used estimate only.

## Variant/fuel/year disambiguation (honest limits)

A single photo rarely proves variant, fuel or exact year: trims share
body shells, CNG/hybrid badges may be absent, facelifts are subtle.
Design therefore:
- Badge OCR (model + trim badges like `ZXI+`, `SX(O)`, `EV`, `CNG`)
  narrows candidates when readable.
- Result card lists **possible variants** (grouped by fuel) with price/
  mileage per variant; user taps to confirm — confirmation is stored
  in the garage entry and improves our labelled data.
- Year shown as **generation band** (e.g. 2020–2023 pre-facelift) unless
  evidence narrows it; user can set exact year for a sharper used-price
  estimate.
- Never display a single fuel/variant/price as fact when evidence is
  ambiguous.

## Vehicle record schema (example: Hyundai Creta, India)

```json
{
  "id": "hyundai-creta-2024",
  "make": "Hyundai",
  "model": "Creta",
  "generation": { "name": "SU2i facelift", "years": [2024, null], "facelift": true },
  "body_type": "SUV",
  "segment": "C-SUV",
  "seats": 5,
  "tags": ["bs6", "sunroof-available", "adas-available"],
  "badge_aliases": ["CRETA"],
  "rarity_tier": "common",
  "variants": [
    {
      "name": "SX(O) 1.5 Petrol CVT",
      "fuel": "petrol",
      "transmission": "CVT",
      "engine_cc": 1497,
      "power_ps": 115,
      "torque_nm": 144,
      "claimed_mileage": { "value": 17.7, "unit": "kmpl", "standard": "ARAI" },
      "price_ex_showroom_inr": 1915000,
      "price_on_road_est_inr": { "state": "MH", "low": 2180000, "high": 2260000 },
      "source": "CarUnbox india-new-car-prices (CC BY 4.0)",
      "updated_at": "2026-12-26"
    },
    {
      "name": "SX(O) 1.5 Diesel AT",
      "fuel": "diesel",
      "transmission": "AT",
      "engine_cc": 1493,
      "power_ps": 116,
      "torque_nm": 250,
      "claimed_mileage": { "value": 19.1, "unit": "kmpl", "standard": "ARAI" },
      "price_ex_showroom_inr": 1999000,
      "price_on_road_est_inr": { "state": "MH", "low": 2270000, "high": 2350000 },
      "source": "CarUnbox india-new-car-prices (CC BY 4.0)",
      "updated_at": "2026-12-26"
    }
  ],
  "used_estimate": {
    "method": "depreciation-curve-v1",
    "assumptions": "typical km, good condition, 1st owner",
    "by_age_years": { "1": [0.72, 0.82], "3": [0.58, 0.68], "5": [0.45, 0.55] },
    "note": "Fraction of ex-showroom; estimate only, not a valuation."
  },
  "disclaimer": "Prices/mileage are indicative estimates from public maker data; verify with a dealer. Data updated 2026-12-26."
}
```

EV variant fields swap `engine_cc` for `battery_kwh`, and
`claimed_mileage` becomes `{ "value": 7.9, "unit": "km/kWh" }` plus
`"range_km_arai": 473`. CNG uses `km/kg`. Hybrid fuel value: `"hybrid"`.
(Example numbers above are illustrative placeholders in the schema
example — real records are imported from the source CSV, not typed
from memory.)
