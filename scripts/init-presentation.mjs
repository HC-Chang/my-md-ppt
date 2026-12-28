#!/usr/bin/env node

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

function usage() {
  console.log(`Usage:
  node scripts/init-presentation.mjs --out presentation.md [options]

Options:
  --out <file>       Markdown output path (required)
  --theme <name>     Theme name (default: product-playful)
  --title <text>     Presentation title
  --subtitle <text>  Presentation subtitle
  --author <text>    Presenter name
  --force            Overwrite an existing file
`);
}

const args = process.argv.slice(2);
const value = (flag, fallback = "") => {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] ?? fallback : fallback;
};

if (args.includes("--help") || args.includes("-h")) {
  usage();
  process.exit(0);
}

const output = value("--out");
if (!output) {
  usage();
  process.exit(2);
}

const outputPath = resolve(output);
if (existsSync(outputPath) && !args.includes("--force")) {
  throw new Error(`File already exists: ${outputPath}. Use --force to overwrite it.`);
}

const theme = value("--theme", "product-playful");
const title = value("--title", "Presentation Title");
const subtitle = value("--subtitle", "Subtitle");
const author = value("--author", "Presenter Name");

const source = `---
marp: true
theme: ${theme}
paginate: false
---

<!-- _class: cover -->

# ${title}
## ${subtitle}

${author}

---

<!-- _class: content -->

<div class="slide-header">
  <div class="eyebrow en">01 / OVERVIEW</div>
  <h1 class="en">Overview</h1>
</div>

<div class="slide-body">

[待補：本頁核心訊息]

</div>

---

<!-- _class: closing -->

# Thank You
## Q&A

${author}
`;

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, source, "utf8");
console.log(`Created ${outputPath}`);
