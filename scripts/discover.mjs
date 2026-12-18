#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, parseArgs, num } from "./lib/config.mjs";
import { discoverAll } from "./lib/places.mjs";
import { discoverOsm } from "./lib/osm.mjs";
import { writeJsonl, log, loadEnvFile } from "./lib/io.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();
loadEnvFile(path.join(root, ".env"));

const configFile = path.resolve(args.config || path.join(root, "config/malang.json"));
const outFile = path.resolve(args.out || path.join(root, "data/leads.jsonl"));
const fixturesDir = args.fixtures === true
  ? path.join(root, "fixtures")
  : args.fixtures
    ? path.resolve(args.fixtures)
    : null;
const config = loadConfig(configFile);
const apiKey = process.env.GOOGLE_MAPS_API_KEY;
const source = args.source || (fixturesDir ? "fixtures" : "osm");

const leads = source === "osm"
  ? await discoverOsm({ config })
  : await discoverAll({
      config,
      apiKey,
      fixturesDir: source === "fixtures" ? fixturesDir : null,
      maxQueries: args["max-queries"] ? num(args["max-queries"], Infinity) : Infinity,
      maxDetails: args["max-details"] ? num(args["max-details"], Infinity) : Infinity
    });
writeJsonl(outFile, leads);
log(`[discover] wrote ${leads.length} leads to ${outFile}`);
