#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, parseArgs } from "./lib/config.mjs";
import { readJsonl, writeJsonl, log } from "./lib/io.mjs";
import { enrichAll } from "./lib/enrich.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();
const configFile = path.resolve(args.config || path.join(root, "config/malang.json"));
const inFile = path.resolve(args.in || path.join(root, "data/leads.jsonl"));
const outFile = path.resolve(args.out || path.join(root, "data/enriched.jsonl"));
const fixturesDir = args.fixtures === true
  ? path.join(root, "fixtures")
  : args.fixtures
    ? path.resolve(args.fixtures)
    : null;
const config = loadConfig(configFile);
const leads = readJsonl(inFile);
const enriched = await enrichAll(leads, { config, fixtureDir: fixturesDir });
writeJsonl(outFile, enriched);
log(`[enrich] wrote ${enriched.length} leads to ${outFile}`);
