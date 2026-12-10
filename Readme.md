
# Made-to-Measure Curtain Configurator

A custom Shopify Dawn theme implementation using Liquid, Vanilla JavaScript (ES6), Web Components, Metaobjects and the Shopify Ajax Cart API.

## 1. Metaobject Configuration

### Create the Metaobject Definition

Navigate to Shopify Admin > Settings > Custom data > Metaobjects.

Create a new definition:

- Name: Curtain Pricing Tier
- Type: curtain_pricing_tier
- Storefront access: Enabled

Add the following fields:

| Field Name | Field Key | Type |
|---|---|---|
| Minimum Width | minimum_width | Integer |
| Maximum Width | maximum_width | Integer |
| Panels Required | panels_required | Integer |
| Base Price | base_price | Decimal |
| Price Per Drop Tier | price_per_drop_tier | Decimal |

### Create Pricing Entries

Create the following three Metaobject entries:

| Min Width (cm) | Max Width (cm) | Panels | Base Price | Price Per Drop Tier |
|---|---|---|---|---|
| 50 | 120 | 1 | 60 | 15 |
| 121 | 240 | 2 | 120 | 30 |
| 241 | 360 | 3 | 180 | 45 |

### Create the Product Metafield

Navigate to Shopify Admin > Settings > Custom data > Products.

Create a product metafield with the following settings:

- Name: Curtain Pricing Rules
- Namespace and key: custom.curtain_pricing_rules
- Type: Metaobject reference
- Accepts: List of entries
- Reference: Curtain Pricing Tier

Assign all three pricing entries to the curtain product.

### Configure the Product

Create the following product options:

- Color: Natural Beige, Charcoal, Ivory
- Drop: 150, 200, 250
- Fabric Panels: 1, 2, 3

Create all 27 variant combinations and configure their prices according to the pricing matrix below.

Assign the `curtain` product template and configure the fabric swatches through the Shopify theme editor.

## 2. Mathematical Pricing Calculation

The configurator dynamically identifies the applicable pricing tier based on the customer's selected width.

Each tier determines the required fabric panels, base price and additional drop pricing.

The pricing formula is:

**Final Price = Base Price + (Price Per Drop Tier × Drop Multiplier)**

Drop multipliers are configurable through the section settings:

| Drop | Multiplier |
|---|---|
| 150 cm | 0 |
| 200 cm | 1 |
| 250 cm | 2 |

### Pricing Matrix

| Panels | 150 cm | 200 cm | 250 cm |
|---|---|---|---|
| 1 | 60 | 75 | 90 |
| 2 | 120 | 150 | 180 |
| 3 | 180 | 225 | 270 |

### Example Calculation

Customer selection:

- Color: Charcoal
- Width: 150 cm
- Drop: 250 cm

The selected width falls within the 121–240 cm pricing tier.

- Required panels: 2
- Base price: 120
- Price per drop tier: 30
- Drop multiplier: 2

**Final Price = 120 + (30 × 2) = 180 PKR**

Width ranges, pricing amounts, panel requirements and drop multipliers are retrieved from merchant-configurable data rather than hardcoded values.

The arithmetic calculation is implemented in JavaScript, using integer minor currency units to minimize floating-point pricing errors.

## 3. Cart Serialization and Technical Decisions

### Variant-Based Pricing

Shopify's native Ajax Cart API does not support arbitrary client-side price overrides.

Therefore, the configurator resolves an actual Shopify variant based on the selected fabric, drop and calculated panel count.

The calculated price is validated against the Shopify variant price before enabling Add to Cart.

### Ajax Cart Payload

The resolved variant is submitted through Shopify's Ajax Cart API.

Endpoint: POST /cart/add.js

Example payload:

```json
{
  "id": 71558194102385,
  "quantity": 1,
  "properties": {
    "Width": "150 cm",
    "Drop": "250 cm",
    "_fabric_panels": "2"
  }
}
```

### Public and Private Properties

- `Width`: Customer-selected curtain width.
- `Drop`: Customer-selected curtain drop.
- `_fabric_panels`: Internal panel count required for fulfillment.

Width and Drop are public line item properties visible to the customer.

The underscore-prefixed `_fabric_panels` property is private and excluded from the customer-facing storefront cart templates while remaining available in order data.

Different custom measurements are preserved as separate cart configurations through their line item properties.

### Cart Rendering

The Ajax request includes the required section IDs and current page URL to retrieve updated cart HTML.

Shopify's Section Rendering API refreshes the cart drawer, cart notification and cart count without requiring a full page reload.

### Technical Considerations

- No jQuery or external JavaScript libraries are used.
- Pricing data is serialized from Liquid into JSON.
- JavaScript is implemented using a reusable custom element.
- Invalid configurations and unavailable variants disable Add to Cart.
- Dynamic price containers reserve space to minimize layout shifts.
- Metaobject pricing and Shopify variant prices must remain synchronized.
- Shopify-hosted checkout may display the internal Fabric Panels variant option despite storefront filtering.
- Client-side validation does not replace server-side fulfillment validation.

## Metaobject Configuration Screenshots

![Metaobject Definition](docs/screenshots/metaobject-definition.png)

![Metaobject Entries](docs/screenshots/metaobject-entries.png)

![Product Metafield](docs/screenshots/product-metafield.png)
