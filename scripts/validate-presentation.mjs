#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { analyzeDeck, formatDiagnostics } from "./lib/deck.mjs";

const args = process.argv.slice(2);
const input = args.find((arg) => !arg.startsWith("-"));
const json = args.includes("--json");
const strict = args.includes("--strict");

if (!input || args.includes("--help") || args.includes("-h")) {
  console.log("Usage: node scripts/validate-presentation.mjs <presentation.md> [--strict] [--json]");
  process.exit(input ? 0 : 2);
}

const inputPath = resolve(input);
const source = await readFile(inputPath, "utf8");
const result = analyzeDeck(source, inputPath);

if (json) console.log(JSON.stringify(result, null, 2));
else console.log(formatDiagnostics(result));

if (result.errors.length > 0 || (strict && result.warnings.length > 0)) process.exit(1);
