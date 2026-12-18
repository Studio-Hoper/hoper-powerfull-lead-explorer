#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, parseArgs } from "./lib/config.mjs";
import { readJsonl, writeJsonl, log } from "./lib/io.mjs";
import { scoreAll } from "./lib/score.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();
const configFile = path.resolve(args.config || path.join(root, "config/malang.json"));
const inFile = path.resolve(args.in || path.join(root, "data/enriched.jsonl"));
const outFile = path.resolve(args.out || path.join(root, "data/scored.jsonl"));
const config = loadConfig(configFile);
const leads = readJsonl(inFile);
const scored = scoreAll(leads, config);
writeJsonl(outFile, scored);
log(`[score] wrote ${scored.length} leads to ${outFile}`);
