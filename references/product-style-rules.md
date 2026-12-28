# Product Playful style rules

## Intent

Use this theme for product launches, SaaS introductions, feature announcements, growth updates, and customer-facing product stories. It should feel energetic and human without becoming noisy.

## Visual language

- Use solid color blocks, rounded rectangles, bold labels, and friendly short copy.
- Keep the 16:9 grid, fixed title position, and consistent body start position.
- Use one strong idea per slide and no more than three cards in a feature or pain-point row.
- Accent colors: purple `#6C63FF`, coral `#FF6B5E`, yellow `#FFD166`, and mint `#61E7B1`.
- Main text: navy `#172033`; background: warm cream `#FFF9F0`.
- Do not use gradients, blobs, or decorative shapes that cannot be represented as native PPTX objects.

## Supported editable components

- `feature-grid`
- `pain-point-grid`
- `steps`
- `metric-grid`
- `testimonial`
- `cta`

These components are rendered as native PowerPoint text boxes, rounded rectangles, and lines by `scripts/render-native-pptx.mjs`.
