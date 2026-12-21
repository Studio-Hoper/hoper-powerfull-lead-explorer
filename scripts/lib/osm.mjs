import { normalizePhone } from "./phone.mjs";
import { log } from "./io.mjs";

const DEFAULT_ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter"
];

function bbox(region) {
  const rect = region?.rectangle;
  if (!rect?.low || !rect?.high) throw new Error(`Region ${region?.name || "?"} has no rectangle`);
  return [
    rect.low.latitude,
    rect.low.longitude,
    rect.high.latitude,
    rect.high.longitude
  ].join(",");
}

function quote(value) {
  return String(value).replace(/"/g, '\\"');
}

export function buildOverpassQuery(config, region) {
  const area = bbox(region);
  const parts = [];
  const tags = config.osm?.tags || [];
  for (const tag of tags) {
    const key = tag.key;
    const value = tag.value;
    if (!key || !value) continue;
    const nameFilter = tag.nameRegex
      ? `["name"~"${quote(tag.nameRegex)}",i]`
      : "";
    if (String(value).includes("|")) {
      parts.push(`nwr["${key}"~"^(${quote(value)})$"]${nameFilter}(${area});`);
    } else {
      parts.push(`nwr["${key}"="${quote(value)}"]${nameFilter}(${area});`);
    }
  }
  const nameRegex = config.osm?.nameRegex;
  if (nameRegex) {
    const requireKeys = config.osm?.nameRequireTagAny || [];
    if (requireKeys.length > 0) {
      for (const key of requireKeys) {
        parts.push(`nwr["name"~"${quote(nameRegex)}",i]["${quote(key)}"](${area});`);
      }
    } else {
      parts.push(`nwr["name"~"${quote(nameRegex)}",i][!"highway"][!"place"][!"boundary"](${area});`);
    }
  }
  if (parts.length === 0) throw new Error("No OSM tags/nameRegex configured");
  return `[out:json][timeout:60];(${parts.join("")});out tags center;`;
}

async function queryOverpass(endpoint, query, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "user-agent": "hoper-powerfull-lead-explorer/1.0 (OSM Overpass; internal research)"
      },
      body: new URLSearchParams({ data: query }).toString()
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Overpass ${response.status}: ${text.slice(0, 200)}`);
    if (text.trim().startsWith("<")) throw new Error("Overpass returned HTML/XML instead of JSON");
    const data = JSON.parse(text);
    if (!Array.isArray(data.elements)) throw new Error("Overpass response has no elements");
    if (data.elements.length === 0) throw new Error("Overpass returned zero elements");
    return data.elements;
  } finally {
    clearTimeout(timer);
  }
}

export async function queryOsm(config, region, fetchImpl = fetch) {
  const query = buildOverpassQuery(config, region);
  const endpoints = [
    process.env.OVERPASS_URL,
    ...(config.osm?.endpoints || []),
    ...DEFAULT_ENDPOINTS
  ].filter(Boolean);

  const errors = [];
  for (const endpoint of [...new Set(endpoints)]) {
    try {
      log(`[osm] ${region.name}: ${endpoint}`);
      return { endpoint, elements: await queryOverpass(endpoint, query, fetchImpl) };
    } catch (error) {
      errors.push(`${endpoint}: ${error.message}`);
      log(`[osm] failed ${endpoint}: ${error.message}`);
    }
  }
  throw new Error(`All Overpass endpoints failed:\n${errors.join("\n")}`);
}

export function mapOsmElement(element, region) {
  const tags = element.tags || {};
  const name = tags.name || tags["name:id"] || tags.operator;
  if (!name) return null;
  if (tags.highway || tags.place || tags.boundary || tags.waterway || tags.railway || tags.natural || tags.landuse) return null;
  if (/^(jalan|gang|jl\.?|gg\.?|lorong)\b/i.test(name)) return null;

  const phoneRaw = tags.phone || tags["contact:phone"] || tags["contact:mobile"] || null;
  const phone = normalizePhone(phoneRaw);
  const website = tags.website || tags["contact:website"] || null;
  const category = tags.shop || tags.craft || tags.amenity || null;
  const lat = element.lat ?? element.center?.lat ?? null;
  const lon = element.lon ?? element.center?.lon ?? null;
  const city = tags["addr:city"] || region.name;
  const address = [
    tags["addr:street"],
    tags["addr:housenumber"],
    tags["addr:postcode"]
  ].filter(Boolean).join(" ") || null;
  const mapsSearch = [name, address, city].filter(Boolean).join(", ");

  return {
    place_id: `osm:${element.type}/${element.id}`,
    name,
    address,
    city,
    primary_type: category,
    types: category ? [category] : [],
    category,
    business_status: "UNKNOWN",
    location: { latitude: lat, longitude: lon },
    phone_raw: phoneRaw,
    phone_e164: phone.e164,
    wa_link: phone.wa_link,
    wa_status: phone.wa_link ? "candidate" : "unavailable",
    is_mobile: phone.is_mobile,
    website,
    // OSM coordinates are often approximate/outdated; search Google Maps by name+address+city instead of raw lat/lon.
    maps_url: mapsSearch ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsSearch)}` : null,
    maps_url_kind: "search-by-name-address",
    osm_url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    rating: null,
    review_count: null,
    opening_hours: tags.opening_hours ? [tags.opening_hours] : [],
    notes: `OSM; ${category || "business"}; ${tags.opening_hours || ""}`.trim(),
    source: {
      query: "osm-overpass",
      keyword: category || "business",
      region: region.name,
      fetched_at: new Date().toISOString(),
      license: "ODbL"
    }
  };
}

export async function discoverOsm({ config, fetchImpl = fetch }) {
  const regions = config.regions || [];
  const leads = [];
  const seen = new Set();

  for (const region of regions) {
    let result;
    try {
      result = await queryOsm(config, region, fetchImpl);
    } catch (error) {
      log(`[osm] skipped ${region.name}: ${error.message}`);
      continue;
    }
    const { elements, endpoint } = result;
    log(`[osm] ${region.name}: ${elements.length} elements via ${endpoint}`);
    const excludeName = config.osm?.excludeNameRegex
      ? new RegExp(config.osm.excludeNameRegex, "i")
      : null;
    for (const element of elements) {
      const lead = mapOsmElement(element, region);
      if (!lead) continue;
      if (excludeName && excludeName.test(lead.name)) continue;
      const dedupeKey = lead.phone_e164
        ? `${lead.name.toLowerCase()}|${lead.phone_e164}`
        : lead.place_id;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      leads.push(lead);
    }
  }

  log(`[osm] ${leads.length} unique leads`);
  return leads;
}
