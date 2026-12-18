#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./lib/config.mjs";
import { readJsonl, log } from "./lib/io.mjs";
import { writeOutputs } from "./lib/export.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();
const inFile = path.resolve(args.in || path.join(root, "data/scored.jsonl"));
const outDir = path.resolve(args["out-dir"] || path.join(root, "output"));
const leads = readJsonl(inFile);
const rows = writeOutputs(leads, outDir);
log(`[export] wrote ${rows.length} leads to ${outDir}`);
