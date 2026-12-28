---
name: my-md-ppt
description: Create lively product introduction presentations from user-provided material as Markdown, then validate and render HTML, PDF, or editable native PowerPoint outputs.
---

# my-md-ppt · Product Playful

Use this skill for product introductions, SaaS pitches, feature launches, product updates, customer stories, and demo decks.

## Contract

- Treat supplied material as the source of truth. Never invent facts, metrics, customers, dates, or links.
- Use `[待補：...]` for missing information and report unresolved placeholders.
- Markdown is the canonical content source; `themes/product-playful.css` owns HTML/PDF styling.
- Use `cover`, `content`, and `closing` slide classes.
- Every `content` slide must use `.slide-header` and `.slide-body`.
- Do not add manual page numbers or inline `<style>` blocks.
- PPTX output must use native PowerPoint text boxes, shapes, lines, and page numbers. Never use image-based slide output.

## Visual direction

- Bright purple, coral, yellow, and mint accents on a warm cream background.
- Rounded cards, bold labels, large metrics, and short human copy.
- Energetic and friendly, but aligned to a fixed 16:9 grid.
- Use regular editable shapes; avoid gradients, blobs, and uneditable decorations.

## Supported product components

Use the structures in `templates/product-presentation.md`:

- `pain-point-grid`
- `feature-grid`
- `steps`
- `metric-grid`
- `testimonial`
- `cta`

These components are rendered as native PowerPoint objects.

## Workflow

1. Read the supplied product material and identify audience, problem, promise, proof, and call to action.
2. Build a short narrative: problem → product → experience → proof → customer voice → CTA.
3. Start from `templates/product-presentation.md` or adapt `examples/product-introduction.md`.
4. Run validation and rendering scripts.
5. Report generated paths and unresolved placeholders.

## Commands

```bash
npm install

node scripts/validate-presentation.mjs product.md

node scripts/build-presentation.mjs product.md \
  --format html,pptx,pdf \
  --out-dir dist
```

The exported build defaults to `product-playful`; no engineer theme is included.
