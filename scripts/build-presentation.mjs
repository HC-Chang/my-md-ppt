#!/usr/bin/env node

import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { addContentPageNumbers, analyzeDeck, formatDiagnostics } from "./lib/deck.mjs";
import { renderNativePptx } from "./render-native-pptx.mjs";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const defaultTheme = join(skillRoot, "themes", "product-playful.css");
const themeFiles = {
  "product-playful": join(skillRoot, "themes", "product-playful.css"),
};

function usage() {
  console.log(`Usage:
  node scripts/build-presentation.mjs <input.md> [options]

Options:
  --format <list>       html,pptx,pdf (default: html)
  --out-dir <dir>       Output directory (default: dist)
  --theme <name>        Theme name: product-playful
  --theme-set <file>    Theme CSS path (default: built-in product-playful.css)
  --pptx-editable       Compatibility flag; PPTX is natively editable by default
  --skip-validation     Skip structural validation
  --strict              Treat validation warnings as errors
  --help                Show this help
`);
}

function parseArgs(argv) {
  const options = {
    formats: ["html"],
    outDir: "dist",
    theme: "product-playful",
    themeExplicit: false,
    themeSet: null,
    themeSetExplicit: false,
    skipValidation: false,
    strict: false,
    input: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    }
    if (arg === "--format" || arg === "--formats") {
      options.formats = (argv[++i] ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      continue;
    }
    if (arg === "--out-dir") {
      options.outDir = argv[++i] ?? options.outDir;
      continue;
    }
    if (arg === "--theme") {
      options.theme = argv[++i] ?? options.theme;
      options.themeExplicit = true;
      continue;
    }
    if (arg === "--theme-set") {
      options.themeSet = argv[++i] ?? defaultTheme;
      options.themeSetExplicit = true;
      continue;
    }
    if (arg === "--pptx-editable") {
      // Kept as a compatibility flag. PPTX is now always generated natively.
      continue;
    }
    if (arg === "--skip-validation") {
      options.skipValidation = true;
      continue;
    }
    if (arg === "--strict") {
      options.strict = true;
      continue;
    }
    if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    if (!options.input) options.input = arg;
  }

  if (!options.input) throw new Error("Missing input Markdown file.");
  const allowed = new Set(["html", "pptx", "pdf"]);
  for (const format of options.formats) {
    if (!allowed.has(format)) throw new Error(`Unsupported format: ${format}`);
  }
  if (options.formats.length === 0) throw new Error("At least one output format is required.");
  return options;
}

function runMarp(tempMarkdown, outputPath, format, options, themeSet) {
  const args = [
    tempMarkdown,
    "--theme-set",
    themeSet,
    "--theme",
    options.theme,
    "--output",
    outputPath,
  ];

  if (format === "html") args.push("--html");
  if (format === "pdf") args.push("--pdf", "--allow-local-files");

  const result = spawnSync("marp", args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Marp failed for ${format} with exit code ${result.status}.`);
}

const options = parseArgs(process.argv.slice(2));
const inputPath = resolve(options.input);
const source = await readFile(inputPath, "utf8");
if (!options.themeExplicit) {
  const frontmatterTheme = source.match(/^theme\s*:\s*([^\s#]+)\s*$/mi)?.[1];
  if (frontmatterTheme) options.theme = frontmatterTheme;
}
if (options.theme !== "product-playful") {
  throw new Error("This exported skill only supports the `product-playful` theme.");
}
const outputDir = resolve(options.outDir);
const configuredThemeSet = options.themeSetExplicit
  ? options.themeSet
  : (themeFiles[options.theme] ?? defaultTheme);
const themeSet = isAbsolute(configuredThemeSet)
  ? configuredThemeSet
  : resolve(configuredThemeSet);
const baseName = basename(inputPath, extname(inputPath));

if (!options.skipValidation) {
  const validation = analyzeDeck(source, inputPath);
  console.log(formatDiagnostics(validation));
  if (validation.errors.length > 0 || (options.strict && validation.warnings.length > 0)) {
    process.exit(1);
  }
}

const tempDir = await mkdtemp(join(tmpdir(), "my-md-ppt-"));
const tempMarkdown = join(tempDir, `${baseName}.md`);

try {
  await mkdir(outputDir, { recursive: true });
  await writeFile(tempMarkdown, addContentPageNumbers(source), "utf8");
  for (const format of options.formats) {
    const outputPath = join(outputDir, `${baseName}.${format}`);
    if (format === "pptx") {
      await renderNativePptx(source, outputPath, options.theme);
    } else {
      runMarp(tempMarkdown, outputPath, format, options, themeSet);
    }
    console.log(`Created ${outputPath}`);
  }
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
