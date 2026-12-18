import fs from "node:fs";
import path from "node:path";
import { buildQueries } from "./config.mjs";
import { normalizePhone } from "./phone.mjs";
import { log } from "./io.mjs";

const SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const DETAILS_URL = "https://places.googleapis.com/v1/places/";

export const SEARCH_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.primaryType",
  "places.types",
  "places.businessStatus",
  "nextPageToken"
].join(",");

export const DETAILS_FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "nationalPhoneNumber",
  "internationalPhoneNumber",
  "websiteUri",
  "rating",
  "userRatingCount",
  "regularOpeningHours",
  "businessStatus",
  "types",
  "primaryType",
  "googleMapsUri",
  "location"
].join(",");

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson(url, options, { fetchImpl = fetch, retries = 3 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchImpl(url, options);
      const body = await response.text();
      if (!response.ok) {
        throw new Error(`Places API ${response.status}: ${body.slice(0, 500)}`);
      }
      return JSON.parse(body);
    } catch (error) {
      lastError = error;
      const retryable = /Places API (429|500|502|503|504)/.test(error.message) || /fetch failed|network/i.test(error.message);
      if (!retryable || attempt === retries) break;
      await sleep(500 * 2 ** attempt);
    }
  }
  throw lastError;
}

function rectangle(region) {
  const rect = region?.rectangle;
  if (!rect?.low || !rect?.high) return null;
  return {
    low: { latitude: rect.low.latitude, longitude: rect.low.longitude },
    high: { latitude: rect.high.latitude, longitude: rect.high.longitude }
  };
}

export async function searchPage({ apiKey, textQuery, region, pageToken, pageSize = 20, fetchImpl = fetch }) {
  const body = {
    textQuery,
    languageCode: "id",
    regionCode: "ID",
    pageSize
  };
  if (pageToken) body.pageToken = pageToken;
  const rect = rectangle(region);
  if (rect) body.locationRestriction = { rectangle: rect };

  return requestJson(SEARCH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": SEARCH_FIELD_MASK
    },
    body: JSON.stringify(body)
  }, { fetchImpl });
}

export async function placeDetails({ apiKey, placeId, fetchImpl = fetch }) {
  return requestJson(`${DETAILS_URL}${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": DETAILS_FIELD_MASK
    }
  }, { fetchImpl });
}

export function displayName(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.text ?? value.displayName ?? null;
}

export function mapSearchPlace(place, query) {
  const location = place.location || {};
  return {
    place_id: place.id,
    name: displayName(place.displayName),
    address: place.formattedAddress ?? null,
    city: query.region?.name ?? null,
    primary_type: place.primaryType ?? null,
    types: Array.isArray(place.types) ? place.types : [],
    business_status: place.businessStatus ?? null,
    location: {
      latitude: location.latitude ?? null,
      longitude: location.longitude ?? null
    },
    phone_raw: null,
    phone_e164: null,
    wa_link: null,
    wa_status: "unavailable",
    is_mobile: false,
    website: null,
    maps_url: null,
    rating: null,
    review_count: null,
    opening_hours: [],
    source: {
      query: query.textQuery,
      keyword: query.keyword,
      region: query.region?.name ?? null,
      fetched_at: new Date().toISOString()
    }
  };
}

export function mergeDetails(lead, detail) {
  if (!detail) return lead;
  const rawPhone = detail.nationalPhoneNumber || detail.internationalPhoneNumber || lead.phone_raw || null;
  const phone = normalizePhone(rawPhone);
  const openingHours = detail.regularOpeningHours?.weekdayDescriptions;
  return {
    ...lead,
    name: displayName(detail.displayName) || lead.name,
    address: detail.formattedAddress || lead.address,
    phone_raw: rawPhone,
    phone_e164: phone.e164,
    wa_link: phone.wa_link,
    wa_status: phone.wa_link ? "candidate" : "unavailable",
    is_mobile: phone.is_mobile,
    website: detail.websiteUri || lead.website,
    maps_url: detail.googleMapsUri || lead.maps_url,
    rating: detail.rating ?? lead.rating,
    review_count: detail.userRatingCount ?? lead.review_count,
    opening_hours: Array.isArray(openingHours) ? openingHours : lead.opening_hours,
    business_status: detail.businessStatus || lead.business_status,
    primary_type: detail.primaryType || lead.primary_type,
    types: Array.isArray(detail.types) ? detail.types : lead.types,
    location: detail.location
      ? { latitude: detail.location.latitude, longitude: detail.location.longitude }
      : lead.location
  };
}

export function loadFixtures(dir) {
  const searchFile = path.join(dir, "places-search.json");
  const detailsFile = path.join(dir, "place-details.json");
  if (!fs.existsSync(searchFile)) throw new Error(`Missing fixture: ${searchFile}`);
  const rawSearch = JSON.parse(fs.readFileSync(searchFile, "utf8"));
  const places = Array.isArray(rawSearch) ? rawSearch : rawSearch.places || [];
  const details = fs.existsSync(detailsFile)
    ? JSON.parse(fs.readFileSync(detailsFile, "utf8"))
    : {};
  return { places, details };
}

function fixtureDetail(details, placeId) {
  if (!details) return null;
  if (details[placeId]) return details[placeId];
  if (details.places && details.places[placeId]) return details.places[placeId];
  return null;
}

export async function discoverAll({
  config,
  apiKey,
  fixturesDir = null,
  maxQueries = Infinity,
  maxDetails = Infinity,
  fetchImpl = fetch
}) {
  if (!fixturesDir && !apiKey) {
    throw new Error("GOOGLE_MAPS_API_KEY is required unless --fixtures is used");
  }

  const search = config.search || {};
  const pageSize = Math.min(Math.max(Number(search.pageSize) || 20, 1), 20);
  const maxPages = Math.min(Math.max(Number(search.maxPagesPerQuery) || 3, 1), 3);
  const requestDelayMs = Number(search.requestDelayMs) || 0;
  const detailsDelayMs = Number(search.detailsDelayMs) || 0;
  const queries = buildQueries(config).slice(0, Number.isFinite(maxQueries) ? maxQueries : undefined);
  const fixtures = fixturesDir ? loadFixtures(fixturesDir) : null;
  const leads = new Map();

  for (const [queryIndex, query] of queries.entries()) {
    if (fixtures) {
      for (const place of fixtures.places) {
        if (!place?.id) continue;
        if (!leads.has(place.id)) leads.set(place.id, mapSearchPlace(place, query));
      }
      log(`[discover] fixture ${queryIndex + 1}/${queries.length}: ${query.textQuery}`);
      continue;
    }

    let pageToken = null;
    for (let page = 0; page < maxPages; page++) {
      const data = await searchPage({ apiKey, textQuery: query.textQuery, region: query.region, pageToken, pageSize, fetchImpl });
      const places = Array.isArray(data.places) ? data.places : [];
      for (const place of places) {
        if (!place?.id) continue;
        if (!leads.has(place.id)) leads.set(place.id, mapSearchPlace(place, query));
      }
      log(`[discover] ${queryIndex + 1}/${queries.length} page ${page + 1}: ${query.textQuery} -> ${places.length} places (${leads.size} unique)`);
      pageToken = data.nextPageToken || null;
      if (!pageToken) break;
      if (requestDelayMs) await sleep(requestDelayMs);
    }
  }

  const results = [...leads.values()];
  let detailsCount = 0;
  for (const lead of results) {
    if (detailsCount >= maxDetails) break;
    if (fixtures) {
      const detail = fixtureDetail(fixtures.details, lead.place_id);
      if (detail) Object.assign(lead, mergeDetails(lead, detail));
      detailsCount++;
      continue;
    }
    try {
      const detail = await placeDetails({ apiKey, placeId: lead.place_id, fetchImpl });
      Object.assign(lead, mergeDetails(lead, detail));
      detailsCount++;
      if (detailsDelayMs) await sleep(detailsDelayMs);
    } catch (error) {
      lead.enrichment = { ...(lead.enrichment || {}), errors: [error.message] };
      log(`[discover] details failed for ${lead.name || lead.place_id}: ${error.message}`);
    }
  }

  log(`[discover] ${results.length} unique leads`);
  return results;
}
