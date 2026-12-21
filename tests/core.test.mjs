import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizePhone } from "../scripts/lib/phone.mjs";
import { extractSignals, enrichLead } from "../scripts/lib/enrich.mjs";
import { scoreLead, usesServiceScoring } from "../scripts/lib/score.mjs";
import { toCsv, exportableLeads } from "../scripts/lib/export.mjs";
import { buildOverpassQuery, mapOsmElement } from "../scripts/lib/osm.mjs";
import { parseNeeds } from "../scripts/lib/needs.mjs";
import { buildProfileConfig, industryProfile } from "../scripts/lib/profile.mjs";
import { parseArgs } from "../scripts/lib/config.mjs";
import { dedupeLeads, mergeUniqueLeads, filterByMinReviews, filterByArea, filterByWebsite } from "../scripts/lib/dedupe.mjs";
import { normalizeMapsUrl, canonicalMapsUrl } from "../scripts/lib/maps.mjs";
import { classifySegment, SERVICE_KEYS } from "../scripts/lib/segments.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "fixtures/website.html"), "utf8");
const config = JSON.parse(fs.readFileSync(path.join(root, "config/malang.json"), "utf8"));

test("normalizes Indonesian mobile numbers and creates WA candidate", () => {
  const phone = normalizePhone("0812-3456-7890");
  assert.equal(phone.e164, "+6281234567890");
  assert.equal(phone.wa_link, "https://wa.me/6281234567890");
  assert.equal(phone.is_mobile, true);
});

test("keeps landlines off WhatsApp", () => {
  const phone = normalizePhone("(0341) 123456");
  assert.equal(phone.e164, "+62341123456");
  assert.equal(phone.wa_link, null);
  assert.equal(phone.is_mobile, false);
});

test("extracts channels, catalog, workshop, and wholesale signals", () => {
  const signals = extractSignals(html, "https://fixture.local/", config);
  assert.equal(signals.marketplace_links.length, 2);
  assert.ok(signals.social_links.length >= 2);
  assert.ok(signals.product_count_estimate >= 9);
  assert.equal(signals.wholesale, true);
  assert.equal(signals.workshop, true);
  assert.equal(signals.erp_detected, false);
});

test("scores a multi-channel parts shop as priority A", () => {
  const signals = extractSignals(html, "https://fixture.local/", config);
  const lead = {
    name: "Motor Parts Malang",
    primary_type: "store",
    types: ["store"],
    address: "Jl. Contoh No. 1, Kota Malang",
    phone_e164: "+6281234567890",
    is_mobile: true,
    wa_link: "https://wa.me/6281234567890",
    website: "https://fixture.local/",
    opening_hours: ["Monday: 08:00–17:00"],
    business_status: "OPERATIONAL",
    channels: {
      website: true,
      marketplace: signals.marketplace_links.length,
      social: signals.social_links.length,
      whatsapp_link: true
    },
    enrichment: {
      ...signals,
      fetched: true
    }
  };
  const scored = scoreLead(lead, config);
  assert.equal(scored.priority, "A");
  assert.ok(scored.score >= 75);
  assert.ok(scored.evidence.some((item) => item.includes("marketplace")));
});

test("marks permanently closed leads as X", () => {
  const scored = scoreLead({
    name: "Sparepart Motor Lama",
    address: "Jl. Contoh",
    business_status: "CLOSED_PERMANENTLY",
    phone_e164: "+6281200000000",
    is_mobile: true,
    enrichment: { fetched: false }
  }, config);
  assert.equal(scored.priority, "X");
});

test("builds Overpass query for configured tags and region", () => {
  const query = buildOverpassQuery(config, config.regions[0]);
  assert.match(query, /shop/);
  assert.match(query, /motorcycle/);
  assert.match(query, /-8\.05,112\.56,-7\.9,112\.7/);
});

test("maps OSM shop tags to a lead", () => {
  const lead = mapOsmElement({
    type: "node",
    id: 123,
    lat: -7.98,
    lon: 112.63,
    tags: {
      name: "Toko Motor Contoh",
      shop: "motorcycle",
      phone: "0812-3456-7890",
      website: "https://contoh.test",
      "addr:street": "Jl. Contoh",
      "addr:housenumber": "1",
      "addr:city": "Kota Malang",
      opening_hours: "Mo-Sa 08:00-17:00"
    }
  }, { name: "Kota Malang" });
  assert.equal(lead.place_id, "osm:node/123");
  assert.equal(lead.phone_e164, "+6281234567890");
  assert.equal(lead.wa_link, "https://wa.me/6281234567890");
  assert.equal(lead.category, "motorcycle");
  assert.equal(lead.osm_url, "https://www.openstreetmap.org/node/123");
  assert.equal(lead.source.license, "ODbL");
});

test("drops leads without a phone from output", () => {
  const rows = exportableLeads([
    { name: "With phone", phone_e164: "+6281234567890" },
    { name: "Without phone", phone_e164: null, phone_raw: null }
  ]);
  assert.deepEqual(rows.map((row) => row.name), ["With phone"]);
});

test("exports valid CSV with escaped quotes and arrays", () => {
  const csv = toCsv([{
    name: 'Toko "Motor", Malang',
    priority: "A",
    score: 80,
    evidence: ["one", "two"],
    unknowns: [],
    modules_fit: {}
  }]);
  assert.match(csv, /"Toko ""Motor"", Malang"/);
  assert.match(csv, /"\[""one"",""two""\]"/);
});

test("parses formula needs with common Indonesian aliases", () => {
  assert.deepEqual(
    parseNeeds("company profile, perombakan desain media sosial, katalog digital (web/pdf)"),
    ["company_profile", "social_media_design", "catalog_digital"]
  );
  assert.throws(() => parseNeeds("kebutuhan tidak dikenal"), /Kebutuhan tidak dikenal/);
});

test("builds a textile profile from industry + region + needs", () => {
  const profileConfig = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "company profile, desain media sosial, katalog digital (web/pdf)",
    source: "google-maps-browser"
  });
  assert.equal(profileConfig.profile.formula, "{industri} + {daerah} + {kebutuhan}");
  assert.equal(profileConfig.profile.industry, "industri tekstil");
  assert.equal(profileConfig.profile.region, "Kota Tasikmalaya");
  assert.equal(profileConfig.profile.needs.length, 3);
  assert.equal(profileConfig.scoring.mode, "digital_services");
  assert.equal(usesServiceScoring(profileConfig), true);
  assert.equal(industryProfile("industri tekstil").preset, "tekstil");
  assert.match(profileConfig.osm.nameRegex, /konveksi/);
});

test("extracts profile pages and social profiles for service scoring", () => {
  const signals = extractSignals(html, "https://fixture.local/", config);
  assert.equal(signals.has_about_page, true);
  assert.equal(signals.has_contact_page, true);
  assert.equal(signals.has_catalog_page, true);
  assert.ok(signals.social_profiles.some((link) => link.includes("instagram.com")));
});

test("scores a textile lead with no digital presence for company profile and catalog needs", () => {
  const serviceConfig = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "company profile, desain media sosial, katalog digital (web/pdf)",
    source: "google-maps-browser"
  });
  const scored = scoreLead({
    name: "Konveksi Seragam Tasik",
    category: "Konveksi",
    primary_type: "Konveksi",
    types: ["Konveksi"],
    address: "Jl. Contoh No. 1, Kota Tasikmalaya",
    notes: "Google Maps; Konveksi; buka Senin-Sabtu",
    phone_e164: "+6281234567890",
    is_mobile: true,
    wa_link: "https://wa.me/6281234567890",
    opening_hours: ["Senin 08.00-17.00"],
    business_status: "OPERATIONAL",
    website: null,
    channels: { website: false, marketplace: 0, social: 0, whatsapp_link: true },
    enrichment: {
      fetched: false,
      website_kind: "none",
      product_count_estimate: 0,
      social_profiles: [],
      has_about_page: false,
      has_catalog_page: false
    }
  }, serviceConfig);
  assert.equal(scored.priority, "A");
  assert.equal(scored.scoring_mode, "digital_services");
  assert.equal(scored.primary_service, "company_profile");
  assert.equal(scored.service_scores.catalog_digital.score, 100);
  assert.ok(scored.evidence.some((item) => /not listed in source/i.test(item)));
  assert.ok(scored.unknowns.some((item) => /website presence unknown/i.test(item)));
  assert.equal(Object.values(scored.score_breakdown).reduce((a, b) => a + b, 0), scored.score);
});

test("treats social-only URLs as social presence, not a company website", async () => {
  const enriched = await enrichLead({
    name: "Toko Tekstil Contoh",
    website: "https://instagram.com/contohtextile",
    phone_e164: "+6281234567890",
    is_mobile: true
  }, { config });
  assert.equal(enriched.website_kind, "social");
  assert.equal(enriched.channels.website, false);
  assert.equal(enriched.channels.social, 1);
  assert.equal(enriched.enrichment.website_kind, "social");
  assert.ok(enriched.enrichment.errors.some((message) => /social\/contact link only/i.test(message)));
});

test("exports formula metadata and recommended service columns", () => {
  const meta = {
    profile: {
      formula: "{industri} + {daerah} + {kebutuhan}",
      industry: "industri tekstil",
      region: "Kota Tasikmalaya",
      needs: [{ key: "company_profile", label: "Company profile (profil perusahaan / web)" }]
    }
  };
  const csv = toCsv([{
    name: "Konveksi Contoh",
    priority: "A",
    score: 90,
    primary_service: "company_profile",
    recommended_services: [{ key: "company_profile", label: "Company profile (profil perusahaan / web)", score: 100, reason: "no website" }],
    service_scores: { company_profile: { score: 100, reason: "no website" } },
    evidence: [],
    unknowns: [],
    modules_fit: {}
  }], meta);
  assert.match(csv, /profile_formula/);
  assert.match(csv, /\{industri\} \+ \{daerah\} \+ \{kebutuhan\}/);
  assert.match(csv, /Company profile \(profil perusahaan \/ web\) \(100\)/);
});

test("filters known reviews below minimum but keeps unknown review counts (OSM)", () => {
  const rows = filterByMinReviews([
    { name: "A", review_count: 10 },
    { name: "B", review_count: 9 },
    { name: "C", review_count: null },
    { name: "D" }
  ], 10);
  assert.deepEqual(rows.map((row) => row.name), ["A", "C", "D"]);
});

test("dedupes repeated searches and preserves unique rows across reruns", () => {
  const first = [
    { place_id: "gmaps:1", name: "Toko A", phone_e164: "+628111111111", score: 90 },
    { place_id: "gmaps:2", name: "Toko B", phone_e164: "+628222222222", score: 80 }
  ];
  const second = [
    { place_id: "gmaps:1", name: "Toko A", phone_e164: "+628111111111", score: 95 },
    { place_id: "gmaps:3", name: "Toko C", phone_e164: "+628333333333", score: 85 }
  ];
  assert.equal(dedupeLeads([...first, ...second]).length, 3);
  const merged = mergeUniqueLeads(first, second);
  assert.equal(merged.length, 3);
  assert.equal(merged.find((row) => row.place_id === "gmaps:1").score, 95);
  const rerun = mergeUniqueLeads(merged, second);
  assert.equal(rerun.length, 3);
});

test("profile defaults to minimum 10 reviews and target 50 unique leads", () => {
  const profileConfig = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "company profile"
  });
  assert.equal(profileConfig.minReviews, 10);
  assert.equal(profileConfig.minLeads, 50);
  assert.equal(profileConfig.profile.min_reviews, 10);
  assert.equal(profileConfig.profile.min_leads, 50);
});

test("filters leads outside the target area while keeping matching city/address leads", () => {
  const cfg = { profile: { area_name: "Kota & Kabupaten Tasikmalaya" } };
  const rows = filterByArea([
    { name: "Lokal", address: "Jl. Contoh, Kota Tasikmalaya" },
    { name: "Luar", address: "Jl. Raya Laswi, Kabupaten Bandung", city: "Kabupaten Bandung" },
    { name: "Kota field", city: "Kabupaten Tasikmalaya", address: null }
  ], cfg);
  assert.deepEqual(rows.map((row) => row.name), ["Lokal", "Kota field"]);
});

test("accepts compact key:value CLI args and slash-separated needs", () => {
  const parsed = parseArgs([
    "industry:industri tekstil",
    "region:Kota Tasikmalaya",
    "needs:company profile/desain/katalog/erp"
  ]);
  assert.equal(parsed.industry, "industri tekstil");
  assert.equal(parsed.region, "Kota Tasikmalaya");
  assert.equal(parsed.needs, "company profile/desain/katalog/erp");
  assert.deepEqual(parseNeeds(parsed.needs), [
    "company_profile",
    "social_media_design",
    "catalog_digital",
    "erp"
  ]);
  assert.deepEqual(parseNeeds("company profile, katalog digital (web/pdf)"), [
    "company_profile",
    "catalog_digital"
  ]);
});

test("OSM Google Maps URL searches by name+address instead of raw OSM coordinates", () => {
  const lead = mapOsmElement({
    type: "node",
    id: 124,
    lat: -7.98,
    lon: 112.63,
    tags: {
      name: "Toko Motor Contoh",
      shop: "motorcycle",
      "addr:street": "Jl. Contoh",
      "addr:housenumber": "1",
      "addr:city": "Kota Malang"
    }
  }, { name: "Kota Malang" });
  assert.equal(lead.maps_url_kind, "search-by-name-address");
  assert.equal(lead.maps_url, "https://www.google.com/maps/search/?api=1&query=Toko%20Motor%20Contoh%2C%20Jl.%20Contoh%201%2C%20Kota%20Malang");
  assert.equal(lead.location.latitude, -7.98);
  assert.match(lead.osm_url, /openstreetmap\.org\/node\/124/);
});

test("filters out own websites by default but keeps social-only links and supports --dengan-website", () => {
  const leads = [
    { name: "Tanpa web", website_kind: "none" },
    { name: "Sosial saja", website_kind: "social", website: "https://instagram.com/x" },
    { name: "Punya web", website_kind: "website", website: "https://contoh.id" }
  ];
  assert.deepEqual(filterByWebsite(leads, false).map((x) => x.name), ["Tanpa web", "Sosial saja"]);
  assert.deepEqual(filterByWebsite(leads, true).map((x) => x.name), ["Tanpa web", "Sosial saja", "Punya web"]);
});

test("profile defaults to excluding own websites and exposes includeOwnWebsite option", () => {
  const base = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "company profile"
  });
  assert.equal(base.includeOwnWebsite, false);
  assert.equal(base.profile.include_own_website, false);
  const withSite = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "company profile",
    includeOwnWebsite: true
  });
  assert.equal(withSite.includeOwnWebsite, true);
  assert.equal(withSite.profile.include_own_website, true);
});

test("normalizes Google Maps URLs to canonical name+address search and preserves original", () => {
  const lead = {
    name: "YD TEXTILE",
    address: "Jl. Tentara Pelajar No.36, Kota Tasikmalaya",
    city: "Kota Tasikmalaya",
    maps_url: "https://www.google.com/maps/place/YD+TEXTILE/data=!4m7!3m6!1sabc!8m2!3d-7.32!4d108.22?entry=ttu"
  };
  const normalized = normalizeMapsUrl(lead);
  assert.equal(
    normalized.maps_url,
    "https://www.google.com/maps/search/?api=1&query=YD%20TEXTILE%2C%20Jl.%20Tentara%20Pelajar%20No.36%2C%20Kota%20Tasikmalaya"
  );
  assert.equal(normalized.maps_url_kind, "search-by-name-address");
  assert.equal(normalized.maps_url_original, lead.maps_url);
  assert.equal(canonicalMapsUrl({ name: "Toko A", city: "Kota Malang" }), "https://www.google.com/maps/search/?api=1&query=Toko%20A%2C%20Kota%20Malang");
});

test("parses all five service needs with new labels and marketing boost aliases", () => {
  assert.deepEqual(
    parseNeeds("company profile website/katalog e-commerce/marketing boost/social media & marketing design/erp"),
    ["company_profile", "catalog_digital", "marketing_boost", "social_media_design", "erp"]
  );
  assert.deepEqual(parseNeeds("maps/gmb/seo"), ["marketing_boost"]);
  assert.deepEqual(parseNeeds("erp (b2b)"), ["erp"]);
});

test("classifies segments and applies the exact matrix V / V-X / X", () => {
  const konvensional = classifySegment(
    { review_count: 10, rating: 4.2, website: null },
    { website_kind: "none", social_profiles: [] },
    { social: 0 }
  );
  assert.equal(konvensional.label, "Bisnis Konvensional");
  assert.deepEqual(konvensional.fit, {
    marketing_boost: "V",
    social_media_design: "V / X",
    company_profile: "X",
    catalog_digital: "X",
    erp: "X"
  });
  assert.deepEqual(konvensional.offered_services, ["marketing_boost", "social_media_design"]);

  const onGo = classifySegment(
    { review_count: 25, rating: 4.1, website: null },
    { website_kind: "none", social_profiles: [] },
    { social: 0 }
  );
  assert.equal(onGo.label, "Bisnis On The Go/Mulai Berkembang");
  assert.deepEqual(onGo.fit, {
    marketing_boost: "X",
    social_media_design: "V",
    company_profile: "V / X",
    catalog_digital: "V / X",
    erp: "X"
  });

  const settle = classifySegment(
    { review_count: 60, rating: 4.5, website: "https://contoh.id" },
    { website_kind: "website", social_profiles: ["https://instagram.com/contoh"] },
    { social: 1 }
  );
  assert.equal(settle.label, "Bisnis Settle/Proper");
  assert.deepEqual(settle.fit, {
    marketing_boost: "X",
    social_media_design: "X",
    company_profile: "V",
    catalog_digital: "V",
    erp: "V / X"
  });

  const unknown = classifySegment(
    { review_count: null, rating: null, website: null },
    { website_kind: "none", social_profiles: [] },
    { social: 0 }
  );
  assert.equal(unknown.label, "unknown");
  assert.equal(unknown.fit, null);
});

test("service scoring filters matrix X needs and emits segment + offered services", () => {
  const cfg = buildProfileConfig({
    industry: "industri tekstil",
    regionName: "Kota Tasikmalaya",
    needs: "marketing boost/social media & marketing design/company profile website/katalog e-commerce/erp"
  });
  const konvensional = scoreLead({
    name: "Konveksi Contoh",
    category: "Konveksi",
    primary_type: "Konveksi",
    types: ["Konveksi"],
    address: "Jl. Contoh, Kota Tasikmalaya",
    notes: "buka Senin-Sabtu",
    phone_e164: "+6281234567890",
    is_mobile: true,
    review_count: 10,
    rating: 4.2,
    website: null,
    opening_hours: ["Senin 08.00-17.00"],
    business_status: "OPERATIONAL",
    channels: { website: false, marketplace: 0, social: 0, whatsapp_link: true },
    enrichment: {
      fetched: false,
      website_kind: "none",
      product_count_estimate: 0,
      social_profiles: [],
      has_about_page: false,
      has_catalog_page: false
    }
  }, cfg);
  assert.equal(konvensional.segment, "Bisnis Konvensional");
  assert.deepEqual(konvensional.services_fit.marketing_boost, "V");
  assert.deepEqual(konvensional.services_fit.company_profile, "X");
  assert.equal(konvensional.service_scores.company_profile.fit, "X");
  assert.ok(konvensional.recommended_services.every((s) => s.fit !== "X"));
  assert.deepEqual(konvensional.recommended_services.map((s) => s.key).sort(), ["marketing_boost", "social_media_design"]);
  assert.equal(konvensional.primary_service, "marketing_boost");

  const settle = scoreLead({
    name: "PT Tekstil Contoh",
    category: "Pabrik tekstil",
    primary_type: "Pabrik tekstil",
    types: ["Pabrik tekstil"],
    address: "Jl. Contoh, Kota Tasikmalaya",
    phone_e164: "+6281234567890",
    is_mobile: true,
    review_count: 60,
    rating: 4.5,
    website: "https://contoh.id",
    opening_hours: ["Senin 08.00-17.00"],
    business_status: "OPERATIONAL",
    channels: { website: true, marketplace: 0, social: 1, whatsapp_link: true },
    enrichment: {
      fetched: true,
      website_kind: "website",
      product_count_estimate: 0,
      social_profiles: ["https://instagram.com/contoh"],
      has_about_page: true,
      has_catalog_page: false,
      has_cart: false,
      has_checkout: false
    }
  }, cfg);
  assert.equal(settle.segment, "Bisnis Settle/Proper");
  assert.deepEqual(settle.services_fit.marketing_boost, "X");
  assert.ok(settle.recommended_services.every((s) => s.key !== "marketing_boost" && s.key !== "social_media_design"));
  assert.ok(settle.recommended_services.some((s) => s.key === "company_profile"));
  assert.ok(settle.offered_services.includes("erp"));
  assert.deepEqual(SERVICE_KEYS, ["marketing_boost", "social_media_design", "company_profile", "catalog_digital", "erp"]);
});
