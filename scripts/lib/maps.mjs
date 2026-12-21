function clean(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

/**
 * Canonical, human-readable Google Maps URL: search by business name + address (+ city).
 * Avoids long /data= payloads, tracking params, and raw OSM coordinates that often land on the wrong point.
 */
export function canonicalMapsUrl(lead) {
  const name = clean(lead?.name);
  const address = clean(lead?.address);
  const city = clean(lead?.city);
  if (!name && !address) return null;
  const parts = [name, address].filter(Boolean);
  if (city && !address.toLowerCase().includes(city.toLowerCase())) parts.push(city);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
}

export function normalizeMapsUrl(lead) {
  const next = canonicalMapsUrl(lead);
  if (!next) return { ...lead, maps_url_kind: lead.maps_url_kind || "unavailable" };
  const previous = lead.maps_url || null;
  const changed = previous && previous !== next;
  return {
    ...lead,
    ...(changed && !lead.maps_url_original ? { maps_url_original: previous } : {}),
    maps_url: next,
    maps_url_kind: "search-by-name-address",
  };
}
