# my-md-ppt

Create presentations from Markdown content, style HTML and PDF with separate CSS themes, and render PPTX as editable native PowerPoint objects. The workflow separates slide content from visual styling, so decks are not limited to one visual style. Use a template and its theme as a starting point, or provide a custom Marp CSS theme for HTML/PDF output.

## Included files

```text
my-md-ppt/
├── SKILL.md
├── README.md
├── LICENSE
├── themes/product-playful.css
├── templates/product-presentation.md
├── examples/product-introduction.md
├── references/product-style-rules.md
├── scripts/
│   ├── build-presentation.mjs
│   ├── init-presentation.mjs
│   ├── render-native-pptx.mjs
│   ├── validate-presentation.mjs
│   └── lib/deck.mjs
├── package.json
└── package-lock.json
```

**Version:** 0.1.0

**License:** [Apache-2.0](./LICENSE)

## Templates

### `product-presentation`

Use this template for lively product introductions and updates. Its matching CSS theme uses:

- Warm cream background with purple, coral, yellow, and mint accents.
- Rounded cards, bold labels, large numbers, and clear product storytelling.
- Fixed 16:9 geometry for consistency.
- No gradients or blobs.
- Editable PowerPoint shapes and text.

## Install

```bash
npm install
npm install -g @marp-team/marp-cli
```

Chrome, Chromium, or Edge is required for PDF output. PPTX is generated natively through `pptxgenjs`.

## Use a template

```bash
cp templates/product-presentation.md product.md
```

Or start with the complete example:

```bash
cp examples/product-introduction.md product.md
```

Replace the placeholder text with facts from the supplied material. Missing facts should remain marked as `[待補：...]`.

## Validate and build

```bash
node scripts/validate-presentation.mjs product.md

node scripts/build-presentation.mjs product.md \
  --format html,pptx,pdf \
  --out-dir dist
```

To render HTML or PDF with a custom Marp CSS theme, pass its file with `--theme-set` and its theme name with `--theme`.

The build automatically:

1. Validates the Markdown.
2. Adds content-only page numbers to HTML/PDF.
3. Renders HTML/PDF with Marp.
4. Renders PPTX as native editable text boxes, rounded rectangles, lines, and page numbers.

Cover and closing slides do not receive page numbers.

## Product components

```html
<div class="pain-point-grid">...</div>
<div class="feature-grid">...</div>
<div class="steps">...</div>
<div class="metric-grid">...</div>
<div class="testimonial">...</div>
<div class="cta">...</div>
```

Use `templates/product-presentation.md` for the complete structure. The native PPTX renderer supports the listed components without rasterizing the slide.

## Outputs

```text
dist/
├── product.html
├── product.pdf
└── product.pptx
```
