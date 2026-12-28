import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

export function splitFrontmatter(source) {
  if (!source.startsWith("---\n") && !source.startsWith("---\r\n")) {
    return { frontmatter: "", body: source };
  }

  const match = source.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  if (!match) return { frontmatter: "", body: source };
  return { frontmatter: match[0], body: source.slice(match[0].length) };
}

export function parseDeck(source) {
  const { frontmatter, body } = splitFrontmatter(source);
  const lines = body.split(/\r?\n/);
  const slides = [];
  let current = [];
  let fence = null;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```|~~~)/);
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1];
      else if (fence === fenceMatch[1]) fence = null;
      current.push(line);
      continue;
    }

    if (!fence && /^\s*---\s*$/.test(line)) {
      slides.push(current.join("\n").trimEnd());
      current = [];
    } else {
      current.push(line);
    }
  }
  slides.push(current.join("\n").trimEnd());

  return {
    frontmatter,
    slides: slides.filter((slide, index) => slide.length > 0 || index === 0),
    unclosedFence: Boolean(fence),
  };
}

export function slideClasses(slide) {
  const matches = [...slide.matchAll(/<!--\s*_class:\s*([^>]+?)\s*-->/g)];
  return matches.flatMap((match) => match[1].trim().split(/\s+/));
}

export function isNumberedSlide(slide) {
  const classes = slideClasses(slide);
  return classes.includes("content") || /<!--\s*my-md-ppt:\s*number\s*-->/.test(slide);
}

export function hasFrontmatterValue(frontmatter, key, value) {
  const pattern = new RegExp(`^${key}\\s*:\\s*${value}\\s*$`, "mi");
  return pattern.test(frontmatter);
}

export function addContentPageNumbers(source) {
  const { frontmatter, slides } = parseDeck(source);
  let page = 0;

  const numberedSlides = slides.map((slide) => {
    if (!isNumberedSlide(slide)) return slide;

    page += 1;
    const marker = "<!-- my-md-ppt: auto-page-number -->";
    const withoutOldMarker = slide.replace(
      /\s*<!--\s*my-md-ppt:\s*auto-page-number\s*-->\s*<div class="page-number en">\d+<\/div>\s*/g,
      "\n",
    ).trimEnd();

    return `${withoutOldMarker}\n\n${marker}\n<div class="page-number en">${page}</div>`;
  });

  return `${frontmatter}${numberedSlides.join("\n\n---\n\n")}\n`;
}

function localAssetReferences(source) {
  const references = [];
  const markdownImages = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  const htmlSources = /\bsrc=["']([^"']+)["']/g;

  for (const match of source.matchAll(markdownImages)) references.push(match[1]);
  for (const match of source.matchAll(htmlSources)) references.push(match[1]);
  return references;
}

export function analyzeDeck(source, inputPath = "presentation.md") {
  const errors = [];
  const warnings = [];
  const { frontmatter, slides, unclosedFence } = parseDeck(source);

  if (!frontmatter) errors.push("Missing YAML frontmatter.");
  if (frontmatter && !hasFrontmatterValue(frontmatter, "marp", "true")) {
    errors.push("Frontmatter must contain `marp: true`.");
  }
  if (frontmatter && !hasFrontmatterValue(frontmatter, "paginate", "false")) {
    errors.push("Frontmatter must contain `paginate: false`; page numbers are injected by the build script.");
  }
  if (unclosedFence) errors.push("Unclosed Markdown code fence detected.");
  if (slides.length === 0) errors.push("No slides found.");

  const firstClasses = slideClasses(slides[0] ?? "");
  const lastClasses = slideClasses(slides.at(-1) ?? "");
  if (!firstClasses.includes("cover")) warnings.push("First slide is not marked as `cover`.");
  if (!lastClasses.includes("closing") && !lastClasses.includes("cover")) {
    warnings.push("Last slide is not marked as `closing` or `cover`.");
  }

  const numbered = slides.filter(isNumberedSlide);
  if (numbered.length === 0) errors.push("No `content` slides found.");

  slides.forEach((slide, index) => {
    const classes = slideClasses(slide);
    const known = new Set(["cover", "content", "closing"]);
    for (const className of classes) {
      if (!known.has(className)) warnings.push(`Slide ${index + 1}: unknown slide class \`${className}\`.`);
    }

    if (isNumberedSlide(slide)) {
      if (!/<div class=["']slide-header["']>/i.test(slide)) {
        errors.push(`Slide ${index + 1}: numbered slide is missing \`.slide-header\`.`);
      }
      if (!/<div class=["']slide-body["']>/i.test(slide)) {
        errors.push(`Slide ${index + 1}: numbered slide is missing \`.slide-body\`.`);
      }
      if (!/<div class=["']slide-header["'][\s\S]*?<h1\b/i.test(slide)) {
        errors.push(`Slide ${index + 1}: numbered slide is missing an h1 inside \`.slide-header\`.`);
      }
    }
  });

  if (/<style\b/i.test(source)) {
    errors.push("Inline `<style>` is not allowed; keep visual rules in a theme CSS file.");
  }
  if (/<div class=["']page-number\b/i.test(source)) {
    errors.push("Manual page numbers are not allowed; the build script adds them automatically.");
  }

  const inputDir = dirname(resolve(inputPath));
  for (const reference of localAssetReferences(source)) {
    if (/^(?:https?:|data:|#|\/\/)/i.test(reference)) continue;
    const cleanReference = reference.split(/[?#]/, 1)[0];
    if (cleanReference && !existsSync(resolve(inputDir, cleanReference))) {
      errors.push(`Missing local asset: ${cleanReference}`);
    }
  }

  return {
    errors,
    warnings,
    slides: slides.length,
    numberedSlides: numbered.length,
    input: basename(inputPath),
  };
}

export function formatDiagnostics(result) {
  const lines = [];
  lines.push(`Slides: ${result.slides}`);
  lines.push(`Numbered content slides: ${result.numberedSlides}`);
  for (const message of result.errors) lines.push(`ERROR  ${message}`);
  for (const message of result.warnings) lines.push(`WARN   ${message}`);
  if (result.errors.length === 0 && result.warnings.length === 0) lines.push("PASS   Deck structure is valid.");
  return lines.join("\n");
}
