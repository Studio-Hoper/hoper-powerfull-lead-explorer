function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function leadIdentityKeys(lead) {
  const keys = [];
  const placeId = String(lead.place_id || "").trim().toLowerCase();
  if (placeId) keys.push(`pid:${placeId}`);
  const name = normalizeText(lead.name);
  const phone = digits(lead.phone_e164 || lead.phone_raw || "");
  if (name && phone) keys.push(`np:${name}|${phone}`);
  else if (phone) keys.push(`phone:${phone}`);
  else if (name) keys.push(`name:${name}`);
  return keys;
}

export function leadDedupeKey(lead) {
  return leadIdentityKeys(lead)[0] || `${normalizeText(lead.name)}|${normalizeText(lead.address)}`;
}

/**
 * Keep one lead per place/phone/name identity. Later records replace earlier ones.
 */
export function dedupeLeads(leads) {
  const result = [];
  const keyToIndex = new Map();
  for (const lead of leads) {
    const keys = leadIdentityKeys(lead);
    const existingIndex = keys.map((key) => keyToIndex.get(key)).find((index) => index !== undefined);
    if (existingIndex !== undefined) {
      result[existingIndex] = lead;
      for (const key of keys) keyToIndex.set(key, existingIndex);
      continue;
    }
    const index = result.length;
    result.push(lead);
    for (const key of keys) keyToIndex.set(key, index);
  }
  return result;
}

/**
 * Persistent dedupe: current results update matching previous leads; new results append.
 * Rerunning the same search therefore keeps the same unique set instead of duplicating rows.
 */
export function mergeUniqueLeads(previous = [], current = []) {
  const merged = dedupeLeads([...(Array.isArray(previous) ? previous : []), ...(Array.isArray(current) ? current : [])]);
  return merged.sort(
    (a, b) => Number(b.score || 0) - Number(a.score || 0) ||
      Number(b.review_count || 0) - Number(a.review_count || 0) ||
      String(a.name || "").localeCompare(String(b.name || ""))
  );
}

export function filterByMinReviews(leads, minReviews = 0) {
  const minimum = Number(minReviews);
  if (!Number.isFinite(minimum) || minimum <= 0) return leads;
  return leads.filter((lead) => {
    const raw = lead.review_count;
    // OSM tidak menyediakan jumlah review; unknown tidak boleh diperlakukan sebagai "< 10".
    if (raw == null || raw === "") return true;
    const reviews = Number(raw);
    return Number.isFinite(reviews) ? reviews >= minimum : true;
  });
}

export function excludedByMinReviews(leads, minReviews = 0) {
  const minimum = Number(minReviews);
  if (!Number.isFinite(minimum) || minimum <= 0) return [];
  const kept = new Set(filterByMinReviews(leads, minimum));
  return leads.filter((lead) => !kept.has(lead));
}

function areaTokens(config) {
  const name = config?.profile?.area_name || config?.profile?.region || config?.regions?.[0]?.name || "";
  const stop = new Set(["kota", "kabupaten", "kab", "provinsi", "prov", "dan", "and", "raya", "indonesia"]);
  const words = normalizeText(name).split(" ").filter((word) => word.length >= 3 && !stop.has(word));
  const fallback = normalizeText(name).split(" ").filter((word) => word.length >= 3);
  return words.length ? words : fallback;
}

export function filterByArea(leads, config = {}) {
  const tokens = areaTokens(config);
  if (tokens.length === 0) return leads;
  return leads.filter((lead) => {
    const locationText = normalizeText([lead.address, lead.city, lead.notes].filter(Boolean).join(" "));
    if (!locationText) return true;
    return tokens.some((token) => locationText.includes(token));
  });
}

export function excludedByArea(leads, config = {}) {
  const kept = new Set(filterByArea(leads, config));
  return leads.filter((lead) => !kept.has(lead));
}

function websiteKindOf(lead) {
  return lead.website_kind || lead.enrichment?.website_kind || (lead.website ? "website" : "none");
}

/** Default bisnis tanpa website sendiri; social/contact link dihitung bukan website sendiri. */
export function filterByWebsite(leads, includeOwnWebsite = false) {
  if (includeOwnWebsite) return leads;
  return leads.filter((lead) => websiteKindOf(lead) !== "website");
}

export function excludedByWebsite(leads, includeOwnWebsite = false) {
  if (includeOwnWebsite) return [];
  const kept = new Set(filterByWebsite(leads, false));
  return leads.filter((lead) => !kept.has(lead));
}
