#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import PptxGenJS from "pptxgenjs";
import { parse } from "node-html-parser";
import { isNumberedSlide, parseDeck, slideClasses } from "./lib/deck.mjs";

const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const MARGIN_X = 0.75;
const PRODUCT_COLORS = {
  navy: "172033",
  blue: "6C63FF",
  coral: "FF6B5E",
  yellow: "FFD166",
  mint: "61E7B1",
  background: "FFF9F0",
  cover: "FFF2D9",
  white: "FFFFFF",
  border: "E8DECE",
};
const PRODUCT_FONTS = {
  chinese: "標楷體",
  latin: "Times New Roman",
};
const THEMES = {
  "product-playful": {
    name: "product-playful",
    colors: PRODUCT_COLORS,
    fonts: PRODUCT_FONTS,
    playful: true,
  },
};
let COLORS = PRODUCT_COLORS;
let FONTS = PRODUCT_FONTS;
let ACTIVE_THEME = THEMES["product-playful"];
const SHAPES = {
  line: "line",
  rect: "rect",
  roundRect: "roundRect",
};

function hasChinese(text) {
  return /[\u3400-\u9fff]/u.test(text);
}

function fontFor(text, forceLatin = false) {
  return forceLatin || !hasChinese(text) ? FONTS.latin : FONTS.chinese;
}

function cleanText(text = "") {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/\\\s*\n/g, "\n")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .trim();
}

function textFromNode(node) {
  return cleanText(node?.textContent ?? "");
}

function className(node) {
  return node?.getAttribute("class") ?? "";
}

function hasClass(node, name) {
  return className(node).split(/\s+/).includes(name);
}

function extractRoot(slide) {
  return parse(slide);
}

function findFirst(root, selector) {
  return root.querySelector(selector);
}

function addText(slide, text, options = {}) {
  if (!text) return;
  const forceLatin = options.forceLatin ?? false;
  const { forceLatin: _, ...pptxOptions } = options;
  slide.addText(text, {
    margin: 0,
    breakLine: false,
    fontFace: fontFor(text, forceLatin),
    color: COLORS.navy,
    fit: "shrink",
    valign: "mid",
    ...pptxOptions,
  });
}

function addRichText(slide, text, options = {}) {
  const cleaned = cleanText(text);
  if (!cleaned) return;
  const runs = cleaned.split(/(\n)/).filter(Boolean).map((part) => ({
    text: part,
    options: {
      breakLine: part === "\n",
      fontFace: fontFor(part, options.forceLatin),
    },
  }));
  const { forceLatin: _, ...pptxOptions } = options;
  slide.addText(runs, {
    margin: 0,
    color: COLORS.navy,
    fit: "shrink",
    valign: "top",
    ...pptxOptions,
  });
}

function addBorder(slide, x, y, w, color = COLORS.blue, width = 1.25) {
  slide.addShape(SHAPES.line, {
    x,
    y,
    w,
    h: 0,
    line: { color, width },
  });
}

function addCard(slide, {
  x,
  y,
  w,
  h,
  accent = false,
  accentColor = COLORS.blue,
  fill = COLORS.white,
}) {
  slide.addShape(ACTIVE_THEME.playful ? SHAPES.roundRect : SHAPES.rect, {
    x,
    y,
    w,
    h,
    fill: { color: fill },
    line: { color: accent ? accentColor : COLORS.border, width: accent ? 1.25 : 0.75 },
  });
  if (accent) {
    slide.addShape(ACTIVE_THEME.playful ? SHAPES.roundRect : SHAPES.rect, {
      x,
      y,
      w: 0.06,
      h,
      fill: { color: accentColor },
      line: { color: accentColor, transparency: 100 },
    });
  }
}

function addPlayfulDecor(slide, kind = "content") {
  if (!ACTIVE_THEME.playful) return;
  if (kind === "cover") {
    slide.addShape(SHAPES.roundRect, {
      x: 10.55,
      y: 0.55,
      w: 1.35,
      h: 1.35,
      rotate: 8,
      fill: { color: COLORS.coral },
      line: { color: COLORS.coral, transparency: 100 },
    });
    slide.addShape(SHAPES.roundRect, {
      x: 11.45,
      y: 1.55,
      w: 0.72,
      h: 0.72,
      rotate: -12,
      fill: { color: COLORS.yellow },
      line: { color: COLORS.yellow, transparency: 100 },
    });
    slide.addShape(SHAPES.roundRect, {
      x: 10.1,
      y: 5.85,
      w: 0.78,
      h: 0.78,
      rotate: -10,
      fill: { color: COLORS.mint },
      line: { color: COLORS.mint, transparency: 100 },
    });
  } else {
    slide.addShape(SHAPES.roundRect, {
      x: 11.75,
      y: 0.48,
      w: 0.42,
      h: 0.42,
      rotate: 10,
      fill: { color: COLORS.coral },
      line: { color: COLORS.coral, transparency: 100 },
    });
    slide.addShape(SHAPES.roundRect, {
      x: 12.25,
      y: 0.72,
      w: 0.25,
      h: 0.25,
      fill: { color: COLORS.yellow },
      line: { color: COLORS.yellow, transparency: 100 },
    });
  }
}

function parseMarkdownLines(text) {
  const lines = cleanText(text).split("\n").map((line) => line.trim()).filter(Boolean);
  const blocks = [];
  let list = [];

  const flushList = () => {
    if (list.length) {
      blocks.push({ type: "list", items: list });
      list = [];
    }
  };

  for (const line of lines) {
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const bullet = line.match(/^[-*+]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (heading) {
      flushList();
      blocks.push({ type: `h${heading[0].match(/^#+/)[0].length}`, text: cleanText(heading[1]) });
    } else if (bullet || ordered) {
      list.push(cleanText((bullet ?? ordered)[1]));
    } else {
      flushList();
      blocks.push({ type: "paragraph", text: cleanText(line) });
    }
  }
  flushList();
  return blocks;
}

function childDivs(node) {
  return (node?.childNodes ?? []).filter(
    (child) => child.tagName?.toLowerCase() === "div",
  );
}

function renderRichBlocks(slide, node, area) {
  const blocks = parseMarkdownLines(node?.innerHTML ?? node?.textContent ?? "");
  let y = area.y;
  for (const block of blocks) {
    if (y >= area.y + area.h) break;
    if (block.type === "list") {
      addText(slide, block.items.map((item) => `• ${item}`).join("\n"), {
        x: area.x,
        y,
        w: area.w,
        h: Math.min(1.8, area.y + area.h - y),
        fontSize: 18,
        breakLine: true,
        valign: "top",
      });
      y += Math.min(1.8, 0.42 * block.items.length + 0.2);
    } else {
      const fontSize = block.type === "h2" ? 20 : block.type === "h3" ? 16 : 18;
      const bold = block.type !== "paragraph";
      const height = block.type === "paragraph" ? 0.55 : 0.4;
      addText(slide, block.text, {
        x: area.x,
        y,
        w: area.w,
        h: height,
        fontSize,
        bold,
        breakLine: false,
        valign: "top",
      });
      y += height + 0.12;
    }
  }
}

function renderSkillGrid(slide, grid, area) {
  const cards = childDivs(grid);
  const columns = 3;
  const gap = 0.2;
  const cardW = (area.w - gap * (columns - 1)) / columns;
  const rows = Math.max(1, Math.ceil(cards.length / columns));
  const cardH = Math.min(1.05, (area.h - gap * (rows - 1)) / rows);

  cards.forEach((card, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const x = area.x + col * (cardW + gap);
    const y = area.y + row * (cardH + gap);
    addCard(slide, { x, y, w: cardW, h: cardH });
    addText(slide, textFromNode(card), {
      x: x + 0.18,
      y: y + 0.1,
      w: cardW - 0.36,
      h: cardH - 0.2,
      fontSize: 17,
      bold: true,
      align: "center",
    });
  });
}

function cardHeading(card) {
  const heading = card.querySelector("h1, h2, h3, h4");
  return heading ? textFromNode(heading) : "";
}

function cardBody(card) {
  const heading = card.querySelector("h1, h2, h3, h4");
  return cleanText((card.textContent ?? "").replace(heading?.textContent ?? "", ""));
}

function renderProjectGrid(slide, grid, area) {
  const cards = childDivs(grid);
  const gap = 0.2;
  const cardW = (area.w - gap * 2) / 3;
  const cardH = Math.min(2.15, area.h);
  cards.slice(0, 3).forEach((card, index) => {
    const x = area.x + index * (cardW + gap);
    addCard(slide, { x, y: area.y, w: cardW, h: cardH, accent: true });
    addText(slide, cardHeading(card), {
      x: x + 0.26,
      y: area.y + 0.22,
      w: cardW - 0.45,
      h: 0.35,
      fontSize: 16,
      bold: true,
    });
    addRichText(slide, cardBody(card), {
      x: x + 0.26,
      y: area.y + 0.7,
      w: cardW - 0.45,
      h: cardH - 0.9,
      fontSize: 15,
    });
  });
}

function renderFeatureGrid(slide, grid, area, painPoint = false) {
  const cards = childDivs(grid);
  const gap = 0.2;
  const cardW = (area.w - gap * 2) / 3;
  const cardH = Math.min(2.45, area.h);
  const accents = painPoint
    ? [COLORS.coral, COLORS.yellow, COLORS.mint]
    : [COLORS.blue, COLORS.coral, COLORS.mint];

  cards.slice(0, 3).forEach((card, index) => {
    const x = area.x + index * (cardW + gap);
    const accent = accents[index % accents.length];
    addCard(slide, {
      x,
      y: area.y,
      w: cardW,
      h: cardH,
      accent: true,
      accentColor: accent,
      fill: painPoint ? "FFF7F2" : COLORS.white,
    });
    addText(slide, String(index + 1).padStart(2, "0"), {
      x: x + 0.25,
      y: area.y + 0.2,
      w: 0.55,
      h: 0.3,
      fontSize: 14,
      bold: true,
      color: accent,
      forceLatin: true,
    });
    addText(slide, cardHeading(card), {
      x: x + 0.25,
      y: area.y + 0.65,
      w: cardW - 0.5,
      h: 0.4,
      fontSize: 18,
      bold: true,
    });
    addRichText(slide, cardBody(card), {
      x: x + 0.25,
      y: area.y + 1.2,
      w: cardW - 0.5,
      h: cardH - 1.4,
      fontSize: 14,
    });
  });
}

function renderSteps(slide, grid, area) {
  const cards = childDivs(grid);
  const gap = 0.14;
  const cardW = (area.w - gap * 3) / 4;
  const cardH = Math.min(2.2, area.h);
  cards.slice(0, 4).forEach((card, index) => {
    const x = area.x + index * (cardW + gap);
    const accent = [COLORS.blue, COLORS.coral, COLORS.yellow, COLORS.mint][index];
    addCard(slide, {
      x,
      y: area.y,
      w: cardW,
      h: cardH,
      accent: true,
      accentColor: accent,
    });
    const strong = card.querySelector("strong");
    addText(slide, textFromNode(strong) || String(index + 1).padStart(2, "0"), {
      x: x + 0.22,
      y: area.y + 0.2,
      w: 0.6,
      h: 0.3,
      fontSize: 16,
      bold: true,
      color: accent,
      forceLatin: true,
    });
    addText(slide, cardHeading(card), {
      x: x + 0.22,
      y: area.y + 0.7,
      w: cardW - 0.44,
      h: 0.35,
      fontSize: 16,
      bold: true,
    });
    addRichText(slide, cardBody(card).replace(textFromNode(strong), ""), {
      x: x + 0.22,
      y: area.y + 1.2,
      w: cardW - 0.44,
      h: cardH - 1.4,
      fontSize: 13,
    });
  });
}

function renderTestimonial(slide, node, area) {
  addCard(slide, {
    x: area.x,
    y: area.y,
    w: area.w,
    h: Math.min(2.65, area.h),
    accent: true,
    accentColor: COLORS.coral,
    fill: ACTIVE_THEME.playful ? "FFF7F2" : COLORS.white,
  });
  const quote = node.querySelector("blockquote, .quote");
  const author = node.querySelector("cite, .author");
  const fallback = cleanText(node.textContent ?? "");
  const quoteText = textFromNode(quote) || fallback;
  const displayQuote = /^[“"]/u.test(quoteText) ? quoteText : `“${quoteText}”`;
  addText(slide, displayQuote, {
    x: area.x + 0.45,
    y: area.y + 0.48,
    w: area.w - 0.9,
    h: 0.95,
    fontSize: 22,
    bold: true,
    color: COLORS.navy,
    valign: "top",
  });
  addText(slide, textFromNode(author) || "Customer feedback", {
    x: area.x + 0.45,
    y: area.y + 1.8,
    w: area.w - 0.9,
    h: 0.3,
    fontSize: 14,
    color: COLORS.blue,
    bold: true,
  });
}

function renderMetricGrid(slide, grid, area) {
  const cards = childDivs(grid);
  const gap = 0.2;
  const cardW = (area.w - gap * 2) / 3;
  const cardH = Math.min(1.6, area.h);
  cards.slice(0, 3).forEach((card, index) => {
    const x = area.x + index * (cardW + gap);
    addCard(slide, { x, y: area.y, w: cardW, h: cardH, fill: COLORS.blue });
    const children = childDivs(card);
    const strong = card.querySelector("strong");
    const span = card.querySelector("span");
    addText(slide, textFromNode(strong) || textFromNode(children[0]), {
      x: x + 0.2,
      y: area.y + 0.2,
      w: cardW - 0.4,
      h: 0.48,
      fontSize: 25,
      bold: true,
      color: COLORS.white,
      forceLatin: true,
    });
    addText(slide, textFromNode(span) || textFromNode(children[1]), {
      x: x + 0.2,
      y: area.y + 0.85,
      w: cardW - 0.4,
      h: 0.35,
      fontSize: 14,
      color: COLORS.white,
    });
  });
}

function renderArchitecture(slide, grid, area) {
  const cards = childDivs(grid);
  const gap = 0.18;
  const cardW = (area.w - gap * 3) / 4;
  const cardH = Math.min(1.2, area.h);
  cards.slice(0, 4).forEach((card, index) => {
    const x = area.x + index * (cardW + gap);
    addCard(slide, { x, y: area.y, w: cardW, h: cardH });
    addText(slide, textFromNode(card), {
      x: x + 0.1,
      y: area.y + 0.15,
      w: cardW - 0.2,
      h: cardH - 0.3,
      fontSize: 15,
      bold: true,
      align: "center",
    });
    if (index < Math.min(cards.length, 4) - 1) {
      addText(slide, "→", {
        x: x + cardW + 0.02,
        y: area.y + 0.37,
        w: gap - 0.04,
        h: 0.3,
        fontSize: 16,
        align: "center",
        forceLatin: true,
      });
    }
  });
}

function renderBody(slide, bodyNode, area) {
  if (!bodyNode) return;
  const grid = bodyNode.querySelector(
    ".skill-grid, .project-grid, .feature-grid, .pain-point-grid, .steps, .metric-grid, .architecture",
  );
  if (grid) {
    if (hasClass(grid, "skill-grid")) renderSkillGrid(slide, grid, area);
    else if (hasClass(grid, "project-grid")) renderProjectGrid(slide, grid, area);
    else if (hasClass(grid, "feature-grid")) renderFeatureGrid(slide, grid, area);
    else if (hasClass(grid, "pain-point-grid")) renderFeatureGrid(slide, grid, area, true);
    else if (hasClass(grid, "steps")) renderSteps(slide, grid, area);
    else if (hasClass(grid, "metric-grid")) renderMetricGrid(slide, grid, area);
    else renderArchitecture(slide, grid, area);
    return;
  }
  const testimonial = bodyNode.querySelector(".testimonial");
  if (testimonial) {
    renderTestimonial(slide, testimonial, area);
    return;
  }
  renderRichBlocks(slide, bodyNode, area);
}

function renderCoverLike(slide, source, closing = false) {
  slide.background = { color: COLORS.cover };
  addPlayfulDecor(slide, closing ? "closing" : "cover");
  const blocks = parseMarkdownLines(
    source.replace(/<!--[\s\S]*?-->/g, "").trim(),
  );
  const titleBlock = blocks.find((block) => block.type === "h1");
  const subtitleBlock = blocks.find((block) => block.type === "h2");
  const title = titleBlock?.text || "Presentation";
  const subtitle = subtitleBlock?.text || "";
  const remaining = blocks
    .filter((block) => block !== titleBlock && block !== subtitleBlock)
    .map((block) => block.type === "list" ? block.items.join("\n") : block.text)
    .filter(Boolean)
    .join("\n");
  const y = closing ? 2.55 : 2.05;
  if (ACTIVE_THEME.playful && !closing) {
    addText(slide, "PRODUCT STORY", {
      x: MARGIN_X,
      y: 1.35,
      w: 2.15,
      h: 0.28,
      fontSize: 12,
      bold: true,
      color: COLORS.blue,
      charSpacing: 1.5,
      forceLatin: true,
    });
  }
  addText(slide, title, {
    x: MARGIN_X,
    y,
    w: SLIDE_W - MARGIN_X * 2,
    h: 0.62,
    fontSize: 29,
    bold: true,
  });
  if (subtitle) {
    addText(slide, subtitle, {
      x: MARGIN_X,
      y: y + 0.78,
      w: SLIDE_W - MARGIN_X * 2,
      h: 0.5,
      fontSize: 18,
    });
  }
  if (remaining) {
    addRichText(slide, remaining, {
      x: MARGIN_X,
      y: y + 1.65,
      w: SLIDE_W - MARGIN_X * 2,
      h: 1.3,
      fontSize: 15,
    });
  }
}

function renderContentSlide(pptx, slide, source, pageNumber) {
  slide.background = { color: COLORS.background };
  addPlayfulDecor(slide);
  const root = extractRoot(source);
  const header = findFirst(root, ".slide-header");
  const body = findFirst(root, ".slide-body");
  const eyebrow = textFromNode(findFirst(header, ".eyebrow"));
  const titleNode = findFirst(header, "h1");
  const title = textFromNode(titleNode) || "Untitled";

  if (ACTIVE_THEME.playful) {
    slide.addShape(SHAPES.roundRect, {
      x: MARGIN_X,
      y: 0.5,
      w: 1.72,
      h: 0.34,
      fill: { color: COLORS.blue },
      line: { color: COLORS.blue, transparency: 100 },
    });
    addText(slide, eyebrow, {
      x: MARGIN_X + 0.12,
      y: 0.57,
      w: 1.48,
      h: 0.16,
      fontSize: 10,
      bold: true,
      color: COLORS.white,
      charSpacing: 0.9,
      forceLatin: true,
    });
  } else {
    addText(slide, eyebrow, {
      x: MARGIN_X,
      y: 0.58,
      w: 11.8,
      h: 0.22,
      fontSize: 13,
      bold: true,
      color: COLORS.blue,
      charSpacing: 1.2,
      forceLatin: true,
    });
  }
  addText(slide, title, {
    x: MARGIN_X,
    y: 0.96,
    w: 11.8,
    h: 0.4,
    fontSize: 25,
    bold: true,
  });
  addBorder(slide, MARGIN_X, 1.5, SLIDE_W - MARGIN_X * 2, ACTIVE_THEME.playful ? COLORS.coral : COLORS.blue);
  renderBody(slide, body, {
    x: MARGIN_X,
    y: 1.79,
    w: SLIDE_W - MARGIN_X * 2,
    h: 4.75,
  });
  addText(slide, String(pageNumber), {
    x: 11.65,
    y: 7.08,
    w: 0.93,
    h: 0.2,
    fontSize: 13,
    bold: true,
    color: COLORS.blue,
    align: "right",
    forceLatin: true,
  });
}

export async function renderNativePptx(source, outputPath, themeName = "product-playful") {
  ACTIVE_THEME = THEMES[themeName] ?? THEMES["product-playful"];
  COLORS = ACTIVE_THEME.colors;
  FONTS = ACTIVE_THEME.fonts;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "my-md-ppt";
  pptx.subject = "Editable Markdown presentation";
  pptx.title = "my-md-ppt presentation";
  pptx.company = "my-md-ppt";
  pptx.lang = "zh-TW";
  pptx.theme = {
    headFontFace: FONTS.latin,
    bodyFontFace: FONTS.chinese,
    lang: "zh-TW",
  };
  pptx.defineLayout({ name: "MY_MD_PPT_WIDE", width: SLIDE_W, height: SLIDE_H });
  pptx.layout = "MY_MD_PPT_WIDE";

  const { slides } = parseDeck(source);
  let pageNumber = 0;
  for (const slideSource of slides) {
    const slide = pptx.addSlide();
    const classes = slideClasses(slideSource);
    if (classes.includes("content") || isNumberedSlide(slideSource)) {
      pageNumber += 1;
      renderContentSlide(pptx, slide, slideSource, pageNumber);
    } else if (classes.includes("closing")) {
      renderCoverLike(slide, slideSource, true);
    } else {
      renderCoverLike(slide, slideSource, false);
    }
  }
  await pptx.writeFile({ fileName: outputPath });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const input = process.argv[2];
  const outputIndex = process.argv.indexOf("--output");
  const output = outputIndex >= 0 ? process.argv[outputIndex + 1] : null;
  if (!input || !output) {
    console.error("Usage: node scripts/render-native-pptx.mjs <input.md> --output <output.pptx>");
    process.exit(2);
  }
  const themeIndex = process.argv.indexOf("--theme");
  const theme = themeIndex >= 0 ? process.argv[themeIndex + 1] : "product-playful";
  await renderNativePptx(await readFile(input, "utf8"), resolve(output), theme);
  console.log(`Created ${resolve(output)}`);
}
