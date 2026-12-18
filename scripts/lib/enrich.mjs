import fs from "node:fs";
import path from "node:path";
import { log } from "./io.mjs";

const SOCIAL_HOSTS = ["instagram.com", "facebook.com", "wa.me", "whatsapp.com", "t.me"];
const SOCIAL_PROFILE_HOSTS = ["instagram.com", "facebook.com", "tiktok.com", "youtube.com", "linkedin.com", "twitter.com", "x.com", "pinterest.com"];
const SOCIAL_ONLY_HOSTS = ["instagram.com", "facebook.com", "wa.me", "whatsapp.com", "t.me", "tiktok.com", "linktr.ee", "linkin.bio", "twitter.com", "x.com"];
const PRODUCT_PATH = /\/(produk|product|katalog|catalog|shop|store|p(?:\/|$))/i;
const ABOUT_PATH = /\/(tentang|about|profil|company|profil-perusahaan|about-us)(?:\/|$)/i;
const CONTACT_PATH = /\/(kontak|contact|hubungi|contact-us)(?:\/|$)/i;
const PAGE_PATH = /\/(produk|product|katalog|catalog|shop|store|tentang|about|profil|company|kontak|contact|hubungi|grosir|wholesale|outlet|toko|layanan|service)/i;

export function isSocialOnlyUrl(value) {
  try {
    const host = new URL(String(value || "")).hostname.toLowerCase().replace(/^www\./, "");
    return SOCIAL_ONLY_HOSTS.some((candidate) => host === candidate || host.endsWith(`.${candidate}`));
  } catch {
    return false;
  }
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

export function textOf(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function extractLinks(html, baseUrl) {
  const links = [];
  const regex = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = regex.exec(String(html || "")))) {
    const href = match[1].trim();
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    try {
      links.push(new URL(href, baseUrl).href);
    } catch {
      // Ignore malformed links.
    }
  }
  return [...new Set(links)];
}

function hostMatches(host, hosts) {
  const normalized = host.toLowerCase().replace(/^www\./, "");
  return hosts.some((candidate) => {
    const c = String(candidate).toLowerCase();
    return normalized === c || normalized.endsWith(`.${c}`);
  });
}

function hasAny(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}

export function extractSignals(html, baseUrl, config = {}) {
  const lowerHtml = String(html || "").toLowerCase();
  const text = textOf(html);
  const lowerText = text.toLowerCase();
  const links = extractLinks(html, baseUrl);
  const hosts = links.map((link) => {
    try {
      return new URL(link);
    } catch {
      return null;
    }
  }).filter(Boolean);

  const marketplaceHosts = config.marketplaceHosts || [];
  const marketplace_links = [...new Set(links.filter((link) => {
    try {
      return hostMatches(new URL(link).hostname, marketplaceHosts);
    } catch {
      return false;
    }
  }))];
  const social_links = [...new Set(links.filter((link) => {
    try {
      return hostMatches(new URL(link).hostname, SOCIAL_HOSTS);
    } catch {
      return false;
    }
  }))];
  const social_profiles = [...new Set(links.filter((link) => {
    try {
      return hostMatches(new URL(link).hostname, SOCIAL_PROFILE_HOSTS);
    } catch {
      return false;
    }
  }))];
  const product_links = [...new Set(links.filter((link) => {
    try {
      const url = new URL(link);
      return url.origin === new URL(baseUrl).origin && PRODUCT_PATH.test(url.pathname);
    } catch {
      return false;
    }
  }))];
  const sameOriginLinks = links.filter((link) => {
    try {
      const url = new URL(link);
      return url.origin === new URL(baseUrl).origin;
    } catch {
      return false;
    }
  });
  const has_about_page = ABOUT_PATH.test(new URL(baseUrl).pathname) ||
    text.toLowerCase().includes("tentang kami") ||
    sameOriginLinks.some((link) => ABOUT_PATH.test(new URL(link).pathname));
  const has_contact_page = CONTACT_PATH.test(new URL(baseUrl).pathname) ||
    sameOriginLinks.some((link) => CONTACT_PATH.test(new URL(link).pathname));
  const has_catalog_page = PRODUCT_PATH.test(new URL(baseUrl).pathname) ||
    product_links.length > 0 ||
    sameOriginLinks.some((link) => PRODUCT_PATH.test(new URL(link).pathname));

  let platform = null;
  if (/cdn\.shopify\.com|shopify\.theme|shopify/i.test(lowerHtml)) platform = "shopify";
  else if (/woocommerce|wc-api|wp-content\/plugins\/woocommerce/i.test(lowerHtml)) platform = "woocommerce";
  else if (/\bodoo\b|website_sale/i.test(lowerHtml)) platform = "odoo";
  else if (/wp-content|wordpress/i.test(lowerHtml)) platform = "wordpress";
  else if (/magento|mage\/catalog/i.test(lowerHtml)) platform = "magento";

  const erpSignals = [];
  for (const [name, pattern] of [
    ["odoo", /\bodoo\b/i],
    ["accurate", /\baccurate\b/i],
    ["olsera", /\bolsera\b/i],
    ["majoo", /\bmajoo\b/i],
    ["pawoon", /\bpawoon\b/i],
    ["netsuite", /\bnetsuite\b/i],
    ["sap", /\bsap business one\b/i]
  ]) {
    if (pattern.test(lowerHtml) || pattern.test(lowerText)) erpSignals.push(name);
  }

  const nicheKeywords = config.nicheKeywords || [];
  const industry_signals = nicheKeywords.filter((keyword) => lowerText.includes(String(keyword).toLowerCase()));

  return {
    fetched_url: baseUrl,
    platform,
    links,
    marketplace_links,
    social_links,
    social_profiles,
    product_links,
    product_count_estimate: product_links.length,
    has_about_page,
    has_contact_page,
    has_catalog_page,
    has_cart: /keranjang|\bcart\b|tambah ke|beli sekarang|add to cart/i.test(lowerText),
    has_checkout: /checkout|pembayaran|bayar sekarang|proceed to pay/i.test(lowerText),
    wholesale: hasAny(lowerText, [/\bgrosir\b/, /\breseller\b/, /\bdistributor\b/, /harga khusus/, /minimal pembelian/]),
    workshop: hasAny(lowerText, [/\bbengkel\b/, /\bservice\b/, /\bservis\b/, /\bpasang\b/, /instalasi/, /tune up/, /modifikasi/]),
    outlet_mentions: hasAny(lowerText, [/\bcabang\b/, /\boutlet\b/, /\btoko cabang\b/]),
    erp_detected: erpSignals.length > 0,
    erp_signals: erpSignals,
    industry_signals,
    // Kept only while choosing pages; stripped before output.
    candidate_pages: [...new Set(links.filter((link) => {
      try {
        const url = new URL(link);
        return url.origin === new URL(baseUrl).origin && PAGE_PATH.test(url.pathname);
      } catch {
        return false;
      }
    }))]
  };
}

function mergeSignals(target, incoming) {
  const merged = { ...target };
  merged.platform = merged.platform || incoming.platform;
  for (const key of ["marketplace_links", "social_links", "social_profiles", "product_links", "erp_signals", "industry_signals"]) {
    merged[key] = [...new Set([...(merged[key] || []), ...(incoming[key] || [])])];
  }
  merged.product_count_estimate = Math.max(
    Number(merged.product_count_estimate) || 0,
    Number(incoming.product_count_estimate) || 0
  );
  for (const key of ["has_cart", "has_checkout", "wholesale", "workshop", "outlet_mentions", "erp_detected", "has_about_page", "has_contact_page", "has_catalog_page"]) {
    merged[key] = Boolean(merged[key] || incoming[key]);
  }
  return merged;
}

export function normalizeUrl(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

async function fetchHtml(url, { fetchImpl = fetch, fixtureDir = null, timeoutMs = 10000 } = {}) {
  if (fixtureDir && new URL(url).hostname === "fixture.local") {
    const file = path.join(fixtureDir, "website.html");
    if (!fs.existsSync(file)) throw new Error(`Missing fixture: ${file}`);
    return fs.readFileSync(file, "utf8");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "hoper-powerfull-lead-explorer/1.0 (internal lead research; contact owner for removal)",
        accept: "text/html,application/xhtml+xml"
      }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (type && !/text\/html|application\/xhtml/i.test(type)) {
      throw new Error(`Unsupported content-type: ${type}`);
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function enrichLead(lead, {
  config = {},
  fetchImpl = fetch,
  fixtureDir = null,
  maxPages = 5,
  timeoutMs = 10000
} = {}) {
  const website = normalizeUrl(lead.website);
  if (!website) {
    return {
      ...lead,
      website: null,
      website_kind: "none",
      channels: {
        website: false,
        marketplace: 0,
        social: 0,
        whatsapp_link: Boolean(lead.wa_link)
      },
      enrichment: {
        fetched: false,
        website_kind: "none",
        social_profiles: [],
        has_about_page: false,
        has_contact_page: false,
        has_catalog_page: false,
        product_count_estimate: 0,
        errors: ["website missing"],
        fetched_at: new Date().toISOString()
      }
    };
  }

  if (isSocialOnlyUrl(website)) {
    return {
      ...lead,
      website,
      website_kind: "social",
      channels: {
        website: false,
        marketplace: 0,
        social: 1,
        whatsapp_link: Boolean(lead.wa_link)
      },
      enrichment: {
        fetched: false,
        website_kind: "social",
        social_profiles: [website],
        social_links: [website],
        product_count_estimate: 0,
        has_about_page: false,
        has_contact_page: false,
        has_catalog_page: false,
        errors: ["social/contact link only; not a company website"],
        pages_fetched: [],
        fetched_at: new Date().toISOString()
      }
    };
  }

  const errors = [];
  let merged = null;
  const pagesFetched = [];
  let homeSignals;
  try {
    const html = await fetchHtml(website, { fetchImpl, fixtureDir, timeoutMs });
    homeSignals = extractSignals(html, website, config);
    merged = homeSignals;
    pagesFetched.push(website);
  } catch (error) {
    errors.push(`${website}: ${error.message}`);
  }

  if (merged) {
    const candidates = (homeSignals.candidate_pages || [])
      .filter((url) => url !== website)
      .slice(0, Math.max(0, maxPages - 1));
    for (const url of candidates) {
      try {
        const html = await fetchHtml(url, { fetchImpl, fixtureDir, timeoutMs });
        const signals = extractSignals(html, url, config);
        merged = mergeSignals(merged, signals);
        pagesFetched.push(url);
      } catch (error) {
        errors.push(`${url}: ${error.message}`);
      }
    }
  }

  const enrichment = merged
    ? {
        fetched: true,
        website_kind: "website",
        platform: merged.platform,
        product_count_estimate: merged.product_count_estimate,
        has_cart: merged.has_cart,
        has_checkout: merged.has_checkout,
        wholesale: merged.wholesale,
        workshop: merged.workshop,
        outlet_mentions: merged.outlet_mentions,
        erp_detected: merged.erp_detected,
        erp_signals: merged.erp_signals,
        industry_signals: merged.industry_signals,
        marketplace_links: merged.marketplace_links,
        social_links: merged.social_links,
        social_profiles: merged.social_profiles,
        product_links: merged.product_links.slice(0, 20),
        has_about_page: merged.has_about_page,
        has_contact_page: merged.has_contact_page,
        has_catalog_page: merged.has_catalog_page,
        pages_fetched: pagesFetched,
        errors,
        fetched_at: new Date().toISOString()
      }
    : {
        fetched: false,
        website_kind: "website",
        product_count_estimate: 0,
        social_profiles: [],
        has_about_page: false,
        has_contact_page: false,
        has_catalog_page: false,
        errors,
        pages_fetched: [],
        fetched_at: new Date().toISOString()
      };

  return {
    ...lead,
    website,
    website_kind: "website",
    channels: {
      website: true,
      marketplace: enrichment.marketplace_links?.length || 0,
      social: enrichment.social_links?.length || 0,
      whatsapp_link: Boolean(lead.wa_link)
    },
    enrichment
  };
}

export async function enrichAll(leads, options = {}) {
  const output = [];
  for (const [index, lead] of leads.entries()) {
    const enriched = await enrichLead(lead, options);
    output.push(enriched);
    log(`[enrich] ${index + 1}/${leads.length}: ${lead.name || lead.place_id} -> ${enriched.enrichment?.fetched ? "ok" : "skipped"}`);
  }
  return output;
}
