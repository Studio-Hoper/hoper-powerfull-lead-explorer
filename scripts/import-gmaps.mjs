#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./lib/config.mjs";
import { normalizePhone } from "./lib/phone.mjs";
import { isSocialOnlyUrl } from "./lib/enrich.mjs";
import { writeJsonl, log } from "./lib/io.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const args = parseArgs();

function cleanPhone(value) {
  return String(value || "").replace(/[^\d+()\-\s]/g, " ").replace(/\s+/g, " ").trim();
}

function cityFromAddress(address, fallback) {
  const match = String(address || "").match(/\b(Kota|Kabupaten)\s+([A-Za-z ]+?)(?:,|\s+\d{5})/i);
  return match ? `${match[1]} ${match[2].trim()}` : fallback;
}

const inputFile = path.resolve(args.in || args.input || path.join(root, "output", "maps-place-details.json"));
const outFile = path.resolve(args.out || path.join(root, "output", "google-maps-leads.jsonl"));
const fallbackRegion = String(args.region || "Indonesia");
const data = JSON.parse(fs.readFileSync(inputFile, "utf8"));
const records = Array.isArray(data) ? data : data.places || [];
if (!Array.isArray(records) || records.length === 0) {
  throw new Error(`Tidak ada data lead Google Maps di ${inputFile}`);
}

const leads = [];
for (const record of records) {
  const card = record.card || {};
  const detail = record.detail || {};
  const rawPhone = cleanPhone(detail.phone || card.phoneCard || "");
  const phone = normalizePhone(rawPhone);
  const address = detail.address || null;
  const name = detail.title || record.name || card.name || "";
  if (!name) continue;
  const category = detail.category || card.category || "business";
  const website = detail.website || null;
  const status = detail.closedPerm
    ? "CLOSED_PERMANENTLY"
    : detail.closedTemp
      ? "CLOSED_TEMPORARILY"
      : "OPERATIONAL";
  const websiteKind = !website ? "none" : isSocialOnlyUrl(website) ? "social" : "website";
  const notes = [
    "Google Maps (browser-assisted research)",
    category,
    detail.hours || "",
    detail.noWebsiteHint ? "Maps menampilkan 'Tambahkan situs web'" : "",
  ].filter(Boolean).join("; ");

  leads.push({
    place_id: record.place_id || `gmaps:${name}`,
    name,
    address,
    city: cityFromAddress(address, fallbackRegion),
    primary_type: category,
    types: [category],
    category,
    business_status: status,
    location: detail.location || null,
    phone_raw: rawPhone || null,
    phone_e164: phone.e164,
    wa_link: phone.wa_link,
    wa_status: phone.wa_link ? "candidate" : "unavailable",
    is_mobile: phone.is_mobile,
    website,
    website_kind: websiteKind,
    maps_url: detail.maps_url || null,
    rating: card.rating ?? null,
    review_count: card.reviews ?? null,
    opening_hours: detail.hours ? [detail.hours] : [],
    notes,
    source: {
      method: "google-maps-browser",
      query: card.query || record.query || null,
      keyword: category,
      region: fallbackRegion,
      fetched_at: new Date().toISOString(),
      html_snapshot: record.place_id ? `html/places/${String(record.place_id).replace(/^gmaps:/, "")}.html` : null,
    },
  });
}

writeJsonl(outFile, leads);
log(`[import-gmaps] wrote ${leads.length} leads to ${outFile}`);
