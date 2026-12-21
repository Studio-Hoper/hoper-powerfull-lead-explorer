import { isDigitalNeed, needsWithLabels, parseNeeds, needLabel } from "./needs.mjs";

const DEFAULT_MARKETPLACE_HOSTS = [
  "shopee.co.id",
  "tokopedia.com",
  "tiktok.com",
  "lazada.co.id",
  "blibli.com",
  "bukalapak.com",
];

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "query";
}

const INDUSTRY_PRESETS = {
  tekstil: {
    slug: "tekstil",
    match: /tekstil|textile|garmen|garment|konveksi|kain|busana|pakaian/i,
    keywords: [
      "industri tekstil",
      "pabrik tekstil",
      "pabrik garmen",
      "konveksi",
      "grosir kain",
      "toko tekstil",
      "produsen pakaian",
      "konveksi seragam",
    ],
    nicheKeywords: [
      "tekstil",
      "textile",
      "kain",
      "garmen",
      "garment",
      "konveksi",
      "pakaian",
      "baju",
      "seragam",
      "busana",
      "batik",
      "bordir",
      "jahit",
      "sablon",
      "eksportir garmen",
      "produsen pakaian",
      "grosir kain",
    ],
    osm: {
      tags: [
        { key: "craft", value: "textile|tailor|dressmaker" },
        { key: "shop", value: "clothes|fabric|tailor" },
        { key: "office", value: "company", nameRegex: "tekstil|textile|garmen|garment|konveksi|kain" },
        { key: "man_made", value: "works", nameRegex: "tekstil|textile|garmen|garment|konveksi|kain" },
        { key: "industrial", value: "textile|clothing|garment" },
      ],
      nameRegex: "tekstil|textile|garmen|garment|konveksi|kain|baju|pakaian|seragam|busana|batik|bordir|jahit|sablon",
      excludeNameRegex: "universitas|sekolah|kampus|rumah sakit|dinas|pemerintah|bank|masjid|gereja",
    },
  },
};

export function industryProfile(industry) {
  const label = String(industry || "").trim();
  if (!label) throw new Error("Parameter --industry wajib diisi untuk mode formula.");
  const presetEntry = Object.entries(INDUSTRY_PRESETS).find(([, preset]) => preset.match.test(label));
  if (presetEntry) {
    const [slug, preset] = presetEntry;
    return {
      label,
      slug,
      preset: slug,
      keywords: [...preset.keywords],
      nicheKeywords: [...preset.nicheKeywords],
      osm: JSON.parse(JSON.stringify(preset.osm)),
    };
  }

  const stop = new Set(["industri", "industry", "usaha", "bisnis", "toko", "jasa", "dan", "di", "yang"]);
  const tokens = label
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !stop.has(word));
  const core = tokens.length ? tokens : [label.toLowerCase()];
  return {
    label,
    slug: slugify(label),
    preset: null,
    keywords: [
      label,
      `pabrik ${label}`,
      `produsen ${label}`,
      `grosir ${label}`,
      `distributor ${label}`,
      `toko ${label}`,
    ],
    nicheKeywords: [...new Set([...core, label.toLowerCase()])],
    osm: {
      tags: [],
      nameRegex: core.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
    },
  };
}

function rectangleFromBbox(bboxText) {
  const parts = String(bboxText || "").split(/[,\s]+/).map(Number).filter((value) => Number.isFinite(value));
  if (parts.length !== 4) {
    throw new Error('Format --bbox harus "south,west,north,east" (contoh: "-7.45,108.08,-7.20,108.36").');
  }
  const [south, west, north, east] = parts;
  return {
    low: { latitude: Math.min(south, north), longitude: Math.min(west, east) },
    high: { latitude: Math.max(south, north), longitude: Math.max(west, east) },
  };
}

export async function resolveRegion(regionName, { bbox = null, fetchImpl = fetch } = {}) {
  const name = String(regionName || "").trim();
  if (!name) throw new Error("Parameter --region wajib diisi untuk mode formula.");
  if (bbox) {
    return { name, rectangle: rectangleFromBbox(bbox), source: "bbox" };
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(name)}`;
  let response;
  try {
    response = await fetchImpl(url, {
      headers: {
        "user-agent": "hoper-powerfull-lead-explorer/1.0 (internal lead research; region geocoding)",
        accept: "application/json",
      },
    });
  } catch (error) {
    throw new Error(`Gagal geocode daerah "${name}": ${error.message}. Isi --bbox "south,west,north,east" untuk mode OSM.`);
  }
  if (!response.ok) {
    throw new Error(`Gagal geocode daerah "${name}" (HTTP ${response.status}). Isi --bbox untuk mode OSM.`);
  }
  const results = await response.json();
  if (!Array.isArray(results) || results.length === 0 || !Array.isArray(results[0].boundingbox)) {
    throw new Error(`Daerah "${name}" tidak ditemukan di Nominatim. Isi --bbox untuk mode OSM.`);
  }
  const [south, north, west, east] = results[0].boundingbox.map(Number);
  return {
    name,
    display_name: results[0].display_name || name,
    rectangle: {
      low: { latitude: Math.min(south, north), longitude: Math.min(west, east) },
      high: { latitude: Math.max(south, north), longitude: Math.max(west, east) },
    },
    source: "nominatim",
  };
}

export function buildProfileConfig({
  industry,
  regionName,
  region = null,
  needs,
  source = "auto",
  minReviews = 10,
  minLeads = 50,
  includeOwnWebsite = false,
}) {
  const industryInfo = industryProfile(industry);
  const needKeys = parseNeeds(needs);
  if (needKeys.length === 0) {
    throw new Error("Parameter --needs wajib diisi. Contoh: --needs \"company profile, desain media sosial, katalog digital (web/pdf)\"");
  }
  const areaName = String(regionName || region?.name || "").trim();
  if (!areaName) throw new Error("Parameter --region wajib diisi untuk mode formula.");
  const digitalMode = needKeys.some(isDigitalNeed);
  const reviewMinimum = Number(minReviews);
  const leadMinimum = Number(minLeads);

  return {
    profile: {
      formula: "{industri} + {daerah} + {kebutuhan}",
      industry: industryInfo.label,
      region: region?.display_name || areaName,
      area_name: areaName,
      needs: needsWithLabels(needKeys),
      source,
      min_reviews: Number.isFinite(reviewMinimum) ? reviewMinimum : 10,
      min_leads: Number.isFinite(leadMinimum) ? leadMinimum : 50,
      include_own_website: Boolean(includeOwnWebsite),
      dedupe: "unique by place_id / normalized name+phone; rerun updates same lead",
      generated_at: new Date().toISOString(),
    },
    niche: `${industryInfo.slug}_${slugify(areaName)}`,
    country: "ID",
    language: "id",
    currency: "IDR",
    minReviews: Number.isFinite(reviewMinimum) ? reviewMinimum : 10,
    minLeads: Number.isFinite(leadMinimum) ? leadMinimum : 50,
    includeOwnWebsite: Boolean(includeOwnWebsite),
    regions: [region || { name: areaName, rectangle: null }],
    keywords: industryInfo.keywords,
    nicheKeywords: industryInfo.nicheKeywords,
    marketplaceHosts: DEFAULT_MARKETPLACE_HOSTS,
    serviceTargets: needKeys,
    scoring: {
      mode: digitalMode ? "digital_services" : "erp",
      priorityA: digitalMode ? 90 : 75,
      priorityB: digitalMode ? 80 : 55,
    },
    search: {
      pageSize: 20,
      maxPagesPerQuery: 3,
      requestDelayMs: 120,
      detailsDelayMs: 80,
    },
    osm: industryInfo.osm,
  };
}

export function describeNeeds(keys) {
  return (keys || []).map((key) => needLabel(key)).join(", ");
}
