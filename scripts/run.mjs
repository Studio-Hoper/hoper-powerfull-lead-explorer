#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, normalizeConfig, parseArgs, num } from "./lib/config.mjs";
import { buildProfileConfig, resolveRegion } from "./lib/profile.mjs";
import { discoverAll } from "./lib/places.mjs";
import { discoverOsm } from "./lib/osm.mjs";
import { enrichAll } from "./lib/enrich.mjs";
import { scoreAll } from "./lib/score.mjs";
import { writeOutputs } from "./lib/export.mjs";
import { writeJson, writeJsonl, readJsonl, log, loadEnvFile } from "./lib/io.mjs";
import { dedupeLeads, mergeUniqueLeads, filterByMinReviews, excludedByMinReviews, filterByArea, excludedByArea, filterByWebsite, excludedByWebsite } from "./lib/dedupe.mjs";
import { normalizeMapsUrl } from "./lib/maps.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();
loadEnvFile(path.join(root, ".env"));

function readInputLeads(file) {
  const text = fs.readFileSync(file, "utf8").trim();
  if (!text) return [];
  if (text.startsWith("[")) return JSON.parse(text);
  return readJsonl(file);
}

const profileMode = Boolean(args.industry || args.region || args.needs || args.need);
let config;
if (profileMode) {
  if (!args.industry) throw new Error("Parameter --industry wajib diisi untuk mode formula.");
  if (!args.region) throw new Error("Parameter --region wajib diisi untuk mode formula.");
  const needs = args.needs || args.need;
  if (!needs) throw new Error('Parameter --needs wajib diisi. Contoh: --needs "company profile, desain media sosial, katalog digital (web/pdf)"');
  const needsString = Array.isArray(needs) ? needs.join(",") : String(needs);
  const offlineRegion = Boolean(args.input || args["skip-discover"] || args.fixtures || args["dry-run"]);
  const region = offlineRegion
    ? { name: String(args.region), rectangle: null }
    : await resolveRegion(String(args.region), { bbox: args.bbox || null });
  const sourceLabel = args.input
    ? "google-maps-browser"
    : args.source || (args.fixtures ? "fixtures" : "osm");
  const minReviews = args["min-reviews"] == null || args["min-reviews"] === true ? 10 : num(args["min-reviews"], 10);
  const minLeads = args["min-leads"] == null || args["min-leads"] === true ? 50 : num(args["min-leads"], 50);
  const includeOwnWebsite = args["dengan-website"] === true || args["dengan-website"] === "true" || args["dengan-website"] === "1";
  config = normalizeConfig(buildProfileConfig({
    industry: String(args.industry),
    regionName: String(args.region),
    region,
    needs: needsString,
    source: sourceLabel,
    minReviews,
    minLeads,
    includeOwnWebsite,
  }));
} else {
  const configFile = path.resolve(args.config || path.join(root, "config/malang.json"));
  config = loadConfig(configFile);
}

const outDir = path.resolve(
  args.out || (profileMode ? path.join(root, "output", config.niche) : path.join(root, "output"))
);
const fixturesDir = args.fixtures === true
  ? path.join(root, "fixtures")
  : args.fixtures
    ? path.resolve(args.fixtures)
    : null;
const apiKey = process.env.GOOGLE_MAPS_API_KEY;
const rawFile = path.join(outDir, "raw.jsonl");
const enrichedFile = path.join(outDir, "enriched.jsonl");
const scoredFile = path.join(outDir, "scored.jsonl");

const dryRun = args["dry-run"] === true || args["dry-run"] === "true";
if (dryRun) {
  const source = args.input ? "input" : args.source || (fixturesDir ? "fixtures" : "osm");
  const queries = config.regions.length * config.keywords.length;
  const pagesPerQuery = Math.min(3, Math.max(1, Number(config.search?.maxPagesPerQuery) || 3));
  let estimate;
  if (source === "osm") {
    estimate = {
      provider: "OpenStreetMap/Overpass",
      billable: false,
      overpass_queries: config.regions.length,
      note: "1 query Overpass per region; gratis, tanpa API key; OSM tidak menyediakan review_count sehingga filter min-review hanya berlaku untuk review diketahui.",
    };
  } else if (source === "places") {
    estimate = {
      provider: "Google Places API (New)",
      billable: true,
      keywords: config.keywords.length,
      regions: config.regions.length,
      queries,
      max_requests: queries * pagesPerQuery,
      note: "Text Search Enterprise; maksimal halaman per keyword mengikuti --halaman/limit; cek kuota gratis sebelum run.",
    };
  } else if (source === "fixtures") {
    estimate = { provider: "fixtures", billable: false, note: "Dry-run network-free memakai fixture." };
  } else {
    let inputCount = null;
    if (args.input && fs.existsSync(path.resolve(String(args.input)))) {
      inputCount = readInputLeads(path.resolve(String(args.input))).length;
    }
    estimate = { provider: "input JSONL", billable: false, input_leads: inputCount, note: "Tidak ada request jaringan saat membaca input." };
  }
  const includeOwnWebsite = config.includeOwnWebsite !== false;
  const plan = {
    dry_run: true,
    formula: config.profile?.formula || null,
    industry: config.profile?.industry || config.niche || null,
    region: config.profile?.region || config.profile?.area_name || config.regions[0]?.name || null,
    needs: (config.profile?.needs || []).map((need) => need.key || need),
    source,
    min_reviews: Number(config.minReviews) || 0,
    min_leads: Number(config.minLeads) || 0,
    filter: {
      exclude_own_website: !includeOwnWebsite,
      include_social_only: true,
      area_filter: true,
      dedupe: "unique place_id / normalized name+phone; persistent merge in same out dir",
    },
    estimated: estimate,
    output_dir: outDir,
    note: "GATE 4: tampilkan plan ini ke user dan minta persetujuan sebelum menjalankan tanpa --dry-run.",
  };
  writeJson(path.join(outDir, "plan.json"), plan);
  const lines = [
    "# Plan Lead Explorer",
    "",
    `- Formula: ${plan.formula || "-"}`,
    `- Industri: ${plan.industry || "-"}`,
    `- Daerah: ${plan.region || "-"}`,
    `- Kebutuhan: ${(config.profile?.needs || []).map((need) => need.label).join(", ") || "-"}`,
    `- Sumber: ${source} (${estimate.provider})`,
    `- Minimum review: ${plan.min_reviews}`,
    `- Target minimal lead unique: ${plan.min_leads}`,
    `- Filter website: ${includeOwnWebsite ? "termasuk bisnis yang sudah punya website sendiri" : "hanya bisnis tanpa website sendiri (social/contact link tetap masuk)"}`,
    `- Estimasi: ${estimate.billable ? "BERBAYAR" : "gratis/tanpa biaya"} — ${JSON.stringify(estimate)}`,
    `- Output: ${outDir}`,
    "",
    "Gate 4: minta persetujuan user sebelum menjalankan tanpa `--dry-run`.",
    "",
  ];
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "plan.md"), lines.join("\n"));
  log(lines.join("\n"));
  log(`[run] DRY-RUN selesai; plan ditulis ke ${path.join(outDir, "plan.md")} dan plan.json`);
  process.exit(0);
}

let leads;
if (args.input) {
  const inputFile = path.resolve(String(args.input));
  leads = readInputLeads(inputFile);
  writeJsonl(rawFile, leads);
  log(`[run] loaded ${leads.length} leads from ${inputFile}`);
} else if (args["skip-discover"]) {
  leads = readJsonl(rawFile);
  log(`[run] loaded ${leads.length} raw leads from ${rawFile}`);
} else {
  const source = args.source || (fixturesDir ? "fixtures" : "osm");
  leads = source === "osm"
    ? await discoverOsm({ config })
    : await discoverAll({
        config,
        apiKey,
        fixturesDir: source === "fixtures" ? fixturesDir : null,
        maxQueries: args["max-queries"] ? num(args["max-queries"], Infinity) : Infinity,
        maxDetails: args["max-details"] ? num(args["max-details"], Infinity) : Infinity,
      });
  writeJsonl(rawFile, leads);
  log(`[run] wrote ${leads.length} raw leads to ${rawFile}`);
}

let enriched;
if (args["skip-enrich"]) {
  enriched = readJsonl(enrichedFile);
  log(`[run] loaded ${enriched.length} enriched leads from ${enrichedFile}`);
} else {
  enriched = await enrichAll(leads, { config, fixtureDir: fixturesDir });
  enriched = enriched.map(normalizeMapsUrl);
  writeJsonl(enrichedFile, enriched);
  log(`[run] wrote ${enriched.length} enriched leads to ${enrichedFile}`);
}
if (args["skip-enrich"]) enriched = enriched.map(normalizeMapsUrl);

const scored = scoreAll(enriched, config);
const minReviews = Number(config.minReviews) || 0;
const minLeads = Number(config.minLeads) || 0;
const areaScoped = profileMode ? filterByArea(scored, config) : scored;
const rejectedOutOfArea = profileMode ? excludedByArea(scored, config) : [];
if (rejectedOutOfArea.length) {
  writeJsonl(path.join(outDir, "rejected-out-of-area.jsonl"), rejectedOutOfArea);
  log(`[run] excluded ${rejectedOutOfArea.length} leads di luar area target`);
}
const includeOwnWebsite = config.includeOwnWebsite !== false;
const websiteScoped = filterByWebsite(areaScoped, includeOwnWebsite);
const rejectedOwnWebsite = excludedByWebsite(areaScoped, includeOwnWebsite);
if (rejectedOwnWebsite.length) {
  writeJsonl(path.join(outDir, "rejected-own-website.jsonl"), rejectedOwnWebsite);
  log(`[run] excluded ${rejectedOwnWebsite.length} leads dengan website sendiri (pakai --dengan-website untuk ikutkan)`);
}
const qualified = filterByMinReviews(websiteScoped, minReviews);
const rejectedMinReviews = excludedByMinReviews(websiteScoped, minReviews);
if (rejectedMinReviews.length) {
  writeJsonl(path.join(outDir, "rejected-min-reviews.jsonl"), rejectedMinReviews);
  log(`[run] excluded ${rejectedMinReviews.length} leads dengan review < ${minReviews}`);
}

function sameProfile(previous, current) {
  if (!previous || !current) return false;
  const prevNeeds = (previous.needs || []).map((need) => need.key || need).join(",");
  const curNeeds = (current.needs || []).map((need) => need.key || need).join(",");
  const prevArea = previous.area_name || previous.region || "";
  const curArea = current.area_name || current.region || "";
  const prevWebsite = previous.include_own_website ?? true;
  const curWebsite = current.include_own_website ?? true;
  return previous.industry === current.industry && prevArea === curArea && prevNeeds === curNeeds && prevWebsite === curWebsite;
}

let finalRows = qualified;
let previousMerged = 0;
if (profileMode && args["no-merge"] !== true) {
  const previousProfileFile = path.join(outDir, "profile.json");
  let canMerge = true;
  if (fs.existsSync(previousProfileFile)) {
    try {
      const previousProfile = JSON.parse(fs.readFileSync(previousProfileFile, "utf8"));
      canMerge = sameProfile(previousProfile.profile, config.profile);
    } catch {
      canMerge = false;
    }
  } else if (fs.existsSync(path.join(outDir, "leads.jsonl"))) {
    canMerge = false;
  }
  if (canMerge) {
    const previousFile = path.join(outDir, "leads.jsonl");
    const previousRows = fs.existsSync(previousFile) ? readJsonl(previousFile) : [];
    previousMerged = previousRows.length;
    finalRows = mergeUniqueLeads(previousRows, finalRows);
    finalRows = profileMode ? filterByArea(finalRows, config) : finalRows;
    finalRows = filterByWebsite(finalRows, includeOwnWebsite);
    finalRows = filterByMinReviews(finalRows, minReviews);
    if (previousMerged) {
      log(`[run] merged ${previousMerged} lead lama; total unique setelah dedupe: ${finalRows.length}`);
    }
  }
} else {
  finalRows = dedupeLeads(finalRows);
}

const contactable = finalRows.filter((lead) => Boolean(lead.phone_e164 || lead.phone_raw));
const meetsMinLeads = minLeads <= 0 || contactable.length >= minLeads;
if (minLeads > 0 && !meetsMinLeads) {
  log(`[run] PERINGATAN: hanya ${contactable.length} lead unik dengan kontak; target minimal ${minLeads}. Perluas query/area atau ambil detail lebih banyak.`);
}

writeJsonl(scoredFile, scored);
const meta = {
  profile: config.profile || null,
  serviceTargets: config.serviceTargets || [],
  scoringMode: config.scoring?.mode || "erp",
  minReviews,
  minLeads,
  qualifiedCount: contactable.length,
  meetsMinLeads,
  rejectedMinReviews: rejectedMinReviews.length,
  rejectedOutOfArea: rejectedOutOfArea.length,
  rejectedOwnWebsite: rejectedOwnWebsite.length,
  includeOwnWebsite,
  previousMerged,
  dedupe: profileMode ? "persistent-by-place_id-and-phone" : "run-only",
};
if (config.profile) {
  writeJson(path.join(outDir, "profile.json"), {
    profile: config.profile,
    regions: config.regions,
    keywords: config.keywords,
    nicheKeywords: config.nicheKeywords,
    serviceTargets: config.serviceTargets,
    scoring: config.scoring,
    minReviews: config.minReviews,
    minLeads: config.minLeads,
    includeOwnWebsite: config.includeOwnWebsite,
    dedupe: { strategy: "unique place_id / normalized name+phone", persistent: true },
  });
}
writeOutputs(finalRows, outDir, meta);
log(`[run] wrote ${contactable.length} unique qualified leads to ${outDir} (target ${minLeads}, min reviews ${minReviews})`);
if (!meetsMinLeads) process.exitCode = 2;
