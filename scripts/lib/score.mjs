import { log } from "./io.mjs";
import { isSocialOnlyUrl } from "./enrich.mjs";
import { DIGITAL_NEED_KEYS, isDigitalNeed, needLabel } from "./needs.mjs";
import { classifySegment } from "./segments.mjs";

function lower(value) {
  return String(value || "").toLowerCase();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

export function usesServiceScoring(config = {}) {
  const targets = Array.isArray(config.serviceTargets) ? config.serviceTargets : [];
  return config.scoring?.mode === "digital_services" || targets.some(isDigitalNeed);
}

function scoreErpLead(lead, config = {}) {
  const enrichment = lead.enrichment || {};
  const channels = lead.channels || {};
  const nicheKeywords = (config.nicheKeywords || []).map(lower);
  const haystack = lower([
    lead.name,
    lead.primary_type,
    Array.isArray(lead.types) ? lead.types.join(" ") : "",
    lead.address,
    Array.isArray(enrichment.industry_signals) ? enrichment.industry_signals.join(" ") : ""
  ].join(" "));
  const nicheMatches = unique(nicheKeywords.filter((keyword) => haystack.includes(keyword)));

  const marketplaceCount = Number(channels.marketplace || enrichment.marketplace_links?.length || 0);
  const socialCount = Number(channels.social || enrichment.social_links?.length || 0);
  const productCount = Number(enrichment.product_count_estimate || 0);
  const hasWebsite = Boolean(lead.website);
  const hasCart = Boolean(enrichment.has_cart);
  const hasCheckout = Boolean(enrichment.has_checkout);
  const noteText = lower(lead.notes);
  const hasWorkshop = Boolean(enrichment.workshop) ||
    /\b(bengkel|service|servis)\b/i.test(lower(lead.name)) ||
    /\b(bengkel|service|servis)\b/i.test(noteText);
  const hasWholesale = Boolean(enrichment.wholesale);
  const hasErp = Boolean(enrichment.erp_detected);
  const hasHours = (Array.isArray(lead.opening_hours) && lead.opening_hours.length > 0) ||
    /24 jam|buka|open/i.test(noteText);
  const hasAddress = Boolean(lead.address);

  const breakdown = {
    industry_fit: nicheMatches.length >= 2 ? 20 : nicheMatches.length === 1 ? 12 : 0,
    channel_complexity: Math.min(
      20,
      (hasWebsite ? 6 : 0) +
        (marketplaceCount > 0 ? 7 : 0) +
        (socialCount > 0 ? 4 : 0) +
        (hasCart ? 3 : 0)
    ),
    catalog_complexity: Math.min(
      15,
      (productCount >= 50 ? 12 : productCount >= 20 ? 10 : productCount >= 5 ? 7 : productCount > 0 ? 4 : 0) +
        (hasWholesale ? 3 : 0)
    ),
    physical_presence: Math.min(
      15,
      (hasWorkshop ? 8 : 0) +
        (hasHours ? 4 : 0) +
        (hasAddress ? 3 : 0)
    ),
    backoffice_gap: Math.min(
      20,
      (enrichment.fetched && !hasErp ? 10 : 0) +
        (enrichment.fetched && !hasCart && (marketplaceCount > 0 || socialCount > 0) ? 6 : 0) +
        (marketplaceCount > 0 && socialCount > 0 ? 4 : 0)
    ),
    contactability: lead.is_mobile ? 10 : lead.phone_e164 ? 5 : 0
  };

  const score = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  const a = Number(config.scoring?.priorityA) || 75;
  const b = Number(config.scoring?.priorityB) || 55;
  const closed = /CLOSED/i.test(String(lead.business_status || ""));
  const priority = closed ? "X" : score >= a ? "A" : score >= b ? "B" : "C";

  const evidence = [];
  if (nicheMatches.length) evidence.push(`industry match: ${nicheMatches.join(", ")}`);
  if (hasWebsite) evidence.push(`website: ${lead.website}`);
  if (marketplaceCount) evidence.push(`marketplace links: ${marketplaceCount}`);
  if (socialCount) evidence.push(`social links: ${socialCount}`);
  if (productCount) evidence.push(`estimated product links: ${productCount} (inferred)`);
  if (hasWholesale) evidence.push("wholesale/reseller keyword found");
  if (hasWorkshop) evidence.push("workshop/service keyword found");
  if (hasHours) evidence.push("opening hours available");
  if (hasErp) evidence.push(`ERP/platform signal: ${(enrichment.erp_signals || []).join(", ") || "yes"}`);
  if (lead.phone_e164) evidence.push(`phone: ${lead.phone_e164}`);
  if (lead.wa_link) evidence.push("WhatsApp link candidate, not verified");

  const unknowns = [];
  if (!hasWebsite) unknowns.push("website unknown");
  if (!lead.phone_e164) unknowns.push("phone unknown");
  if (!marketplaceCount) unknowns.push("marketplace presence unknown");
  if (!socialCount) unknowns.push("social presence unknown");
  if (!productCount) unknowns.push("catalog size unknown");
  if (!enrichment.fetched) unknowns.push("website could not be read");
  if (hasErp) unknowns.push("ERP detected; confirm whether it covers inventory/purchase/accounting");

  const modules = {
    ecommerce: hasWebsite && (hasCart || hasCheckout || marketplaceCount > 0) ? "signal" : "unknown",
    inventory: productCount > 0 || hasWorkshop ? "signal" : "unknown",
    purchase: hasWholesale || marketplaceCount > 0 || /distributor|grosir/i.test(lower(lead.name)) ? "signal" : "unknown",
    sales: marketplaceCount > 0 || socialCount > 0 || hasWebsite ? "signal" : "unknown",
    pos: hasWorkshop ? "signal" : hasAddress ? "inferred" : "unknown",
    accounting: hasErp ? "unknown" : "inferred"
  };

  return {
    ...lead,
    score,
    priority,
    score_breakdown: breakdown,
    modules_fit: modules,
    evidence,
    unknowns,
    scored_at: new Date().toISOString()
  };
}

/**
 * Opportunity scoring for digital service needs:
 * - absence of a website/social/catalog is an opportunity signal, not a confirmed fact;
 * - evidence states "not listed in source" / "verify manually".
 */
function scoreServiceLead(lead, config = {}) {
  const enrichment = lead.enrichment || {};
  const channels = lead.channels || {};
  const nicheKeywords = (config.nicheKeywords || []).map(lower);
  const haystack = lower([
    lead.name,
    lead.primary_type,
    lead.category,
    Array.isArray(lead.types) ? lead.types.join(" ") : "",
    lead.address,
    lead.notes,
    Array.isArray(enrichment.industry_signals) ? enrichment.industry_signals.join(" ") : ""
  ].join(" "));
  const nicheMatches = unique(nicheKeywords.filter((keyword) => haystack.includes(keyword)));

  const websiteKind = enrichment.website_kind || lead.website_kind || (!lead.website
    ? "none"
    : isSocialOnlyUrl(lead.website)
      ? "social"
      : "website");
  const socialProfiles = Array.isArray(enrichment.social_profiles) ? enrichment.social_profiles : [];
  const socialCount = socialProfiles.length > 0
    ? socialProfiles.length
    : websiteKind === "social"
      ? 1
      : Number(channels.social || 0);
  const marketplaceCount = Number(channels.marketplace || enrichment.marketplace_links?.length || 0);
  const productCount = Number(enrichment.product_count_estimate || 0);
  const hasCatalogPage = Boolean(enrichment.has_catalog_page) || productCount > 0;
  const hasAboutPage = Boolean(enrichment.has_about_page);
  const hasErp = Boolean(enrichment.erp_detected);
  const hasHours = (Array.isArray(lead.opening_hours) && lead.opening_hours.length > 0) ||
    /buka|open|24 jam/i.test(lower([lead.notes, ...(lead.opening_hours || [])].join(" ")));
  const hasAddress = Boolean(lead.address);
  const reviewCount = Number(lead.review_count || 0);
  const segmentInfo = classifySegment(lead, enrichment, channels);
  const baseText = lower([
    lead.name,
    lead.primary_type,
    lead.category,
    Array.isArray(lead.types) ? lead.types.join(" ") : "",
    lead.notes
  ].join(" "));
  const strongScale = /pabrik|produsen|manufaktur|industri|eksportir|garmen|garment|konveksi|grosir|distributor|perusahaan|\bpt\b|\bcv\b/i.test(baseText);
  const retailScale = /toko|penjahit|sablon|seragam|kain|tekstil|textile|pakaian|baju/i.test(baseText);

  const targets = (Array.isArray(config.serviceTargets) && config.serviceTargets.length
    ? config.serviceTargets
    : DIGITAL_NEED_KEYS
  ).filter((key) => typeof key === "string" && key.length > 0);

  const needResults = targets.map((key) => {
    let needScore = 0;
    let reason = "";
    if (key === "company_profile") {
      if (websiteKind === "none" || !lead.website) {
        needScore = 100;
        reason = "tidak ada website tercantum di sumber; peluang company profile web/PDF (sinyal, verifikasi manual)";
      } else if (websiteKind === "social") {
        needScore = 85;
        reason = "hanya link sosial/WhatsApp yang tercantum; website company profile belum ditemukan";
      } else if (enrichment.fetched && hasAboutPage) {
        needScore = 40;
        reason = "website punya halaman about/profile; masih bisa refresh atau dibuatkan company profile PDF";
      } else if (enrichment.fetched) {
        needScore = 70;
        reason = "website tercantum tetapi halaman about/company profile tidak ditemukan";
      } else {
        needScore = 60;
        reason = "website tercantum tetapi tidak bisa dibaca; kualitas company profile perlu dicek";
      }
    } else if (key === "social_media_design") {
      if (socialCount === 0) {
        needScore = 100;
        reason = "tidak ada link profil media sosial ditemukan di sumber/website (verifikasi manual)";
      } else if (socialCount === 1) {
        needScore = 75;
        reason = "hanya 1 link sosial/WhatsApp ditemukan; kehadiran media sosial masih terbatas";
      } else {
        needScore = 55;
        reason = `${socialCount} link profil media sosial ditemukan; peluang evaluasi/refresh desain`;
      }
    } else if (key === "catalog_digital") {
      if (productCount === 0 && !hasCatalogPage) {
        if (websiteKind === "none" || websiteKind === "social") {
          needScore = 100;
          reason = "tidak ada halaman katalog/produk ditemukan di sumber; peluang katalog digital web/PDF";
        } else if (!enrichment.fetched) {
          needScore = 75;
          reason = "website tercantum tetapi tidak bisa dibaca; keberadaan katalog perlu dicek";
        } else {
          needScore = 85;
          reason = "website tercantum tetapi link halaman produk/katalog tidak ditemukan";
        }
      } else if (productCount === 0) {
        needScore = 70;
        reason = "halaman katalog terdeteksi tetapi jumlah produk belum bisa diestimasi";
      } else if (productCount < 10) {
        needScore = 70;
        reason = `estimasi ${productCount} link produk; katalog online masih terbatas (peluang upgrade/PDF)`;
      } else if (productCount < 50) {
        needScore = 45;
        reason = `estimasi ${productCount} link produk; peluang penyempurnaan katalog digital`;
      } else {
        needScore = 25;
        reason = `estimasi ${productCount} link produk; katalog online sudah cukup banyak`;
      }
    } else if (key === "marketing_boost") {
      if (websiteKind === "none" || !lead.website) {
        needScore = 100;
        reason = "tidak ada website/tautan digital; peluang Marketing boost (Maps/GMB/SEO/konten organik)";
      } else if (websiteKind === "social") {
        needScore = 85;
        reason = "hanya link sosial/kontak; peluang optimasi Maps/Google Business/SEO";
      } else if (!enrichment.fetched) {
        needScore = 60;
        reason = "website tercantum tetapi tidak bisa dibaca; profil Maps/SEO perlu dicek";
      } else if (!hasAboutPage && !hasCatalogPage) {
        needScore = 75;
        reason = "website minim halaman about/katalog; peluang SEO dan konten organik";
      } else if (!socialCount) {
        needScore = 65;
        reason = "website ada tetapi tanpa link sosial; peluang konten organik & distribusi";
      } else {
        needScore = 45;
        reason = "website dan sosial sudah ada; peluang optimasi Maps/SEO/konten lanjutan";
      }
    } else if (key === "erp") {
      if (!enrichment.fetched) {
        needScore = 70;
        reason = "kesiapan backoffice/ERP belum bisa dicek dari website";
      } else if (hasErp) {
        needScore = 20;
        reason = `sinyal ERP/platform terdeteksi: ${(enrichment.erp_signals || []).join(", ") || "ya"}`;
      } else {
        needScore = 80;
        reason = "tidak ada sinyal ERP ditemukan; peluang ERP readiness";
      }
    } else {
      needScore = 50;
      reason = "kebutuhan kustom; belum ada rubrik spesifik";
    }
    const fit = segmentInfo.fit ? segmentInfo.fit[key] || "unknown" : "unknown";
    return { key, label: needLabel(key), score: needScore, reason, fit };
  });

  const eligibleNeeds = needResults.filter((item) => item.fit !== "X");
  const gapSource = segmentInfo.fit ? eligibleNeeds : needResults;
  const avgNeedScore = gapSource.length
    ? gapSource.reduce((sum, item) => sum + item.score, 0) / gapSource.length
    : 0;

  const breakdown = {
    industry_fit: nicheMatches.length >= 2 ? 30 : nicheMatches.length === 1 ? 24 : 0,
    business_presence: Math.min(
      15,
      (strongScale ? 7 : retailScale ? 4 : 0) +
        (hasAddress ? 3 : 0) +
        (hasHours ? 2 : 0) +
        (reviewCount >= 100 ? 3 : reviewCount >= 20 ? 2 : reviewCount > 0 ? 1 : 0)
    ),
    contactability: lead.is_mobile ? 15 : lead.phone_e164 ? 7 : 0,
    need_gap: Math.round((avgNeedScore / 100) * 40)
  };

  const score = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  const a = Number(config.scoring?.priorityA) || 90;
  const b = Number(config.scoring?.priorityB) || 80;
  const closed = /CLOSED/i.test(String(lead.business_status || ""));
  const priority = closed ? "X" : score >= a ? "A" : score >= b ? "B" : "C";

  const sortedNeeds = [...eligibleNeeds].sort(
    (x, y) => y.score - x.score || targets.indexOf(x.key) - targets.indexOf(y.key)
  );
  const recommended = sortedNeeds.map(({ key, label, score: needScore, reason, fit }) => ({
    key,
    label,
    score: needScore,
    reason,
    fit
  }));
  const serviceScores = Object.fromEntries(
    needResults.map(({ key, score: needScore, reason, fit }) => [key, { score: needScore, reason, fit }])
  );

  const evidence = [];
  if (nicheMatches.length) evidence.push(`industry match: ${nicheMatches.join(", ")}`);
  if (strongScale) evidence.push("business scale signal: factory/wholesaler/company keyword found");
  else if (retailScale) evidence.push("business signal: retail/tailoring/textile keyword found");
  if (hasAddress) evidence.push("address available");
  if (hasHours) evidence.push("opening hours available");
  if (reviewCount) evidence.push(`Google Maps reviews: ${reviewCount} (bukan proxy omzet)`);
  if (lead.phone_e164) evidence.push(`phone: ${lead.phone_e164}`);
  if (lead.wa_link) evidence.push("WhatsApp link candidate, not verified");
  if (websiteKind === "none" || !lead.website) {
    evidence.push("website: not listed in source (opportunity signal; verify manually)");
  } else if (websiteKind === "social") {
    evidence.push(`website: only social/contact link listed (${lead.website})`);
  } else {
    evidence.push(`website: ${lead.website}${enrichment.fetched ? "" : " (could not be read)"}`);
  }
  if (marketplaceCount) evidence.push(`marketplace links: ${marketplaceCount}`);
  if (socialCount) evidence.push(`social media profile links: ${socialCount}`);
  else evidence.push("social media profile link: none found in source/website (opportunity signal)");
  if (productCount) evidence.push(`estimated product/catalog links: ${productCount} (inferred)`);
  if (hasErp) evidence.push(`ERP/platform signal: ${(enrichment.erp_signals || []).join(", ") || "yes"}`);
  for (const item of sortedNeeds) {
    evidence.push(`need ${item.label} [fit ${item.fit}]: ${item.score}/100 — ${item.reason}`);
  }
  for (const item of needResults.filter((need) => need.fit === "X")) {
    evidence.push(`matrix ${item.label}: X untuk segmen ${segmentInfo.label} — tidak ditawarkan`);
  }
  evidence.push(`segment: ${segmentInfo.label}${segmentInfo.reason ? ` — ${segmentInfo.reason}` : ""}`);
  if (segmentInfo.offered_services?.length) {
    evidence.push(`services fit (${segmentInfo.label}): ${segmentInfo.offered_services.map((key) => `${needLabel(key)} (${segmentInfo.fit[key]})`).join(", ")}`);
  }

  const unknowns = [];
  if (!lead.phone_e164) unknowns.push("phone unknown");
  if (websiteKind === "none" || !lead.website) unknowns.push("website presence unknown (not listed in source; verify manually)");
  if (websiteKind === "social") unknowns.push("company website unknown (only social/contact link listed)");
  if (websiteKind === "website" && !enrichment.fetched) unknowns.push("website could not be read");
  if (!socialCount) unknowns.push("social media presence unknown (no profile link found; verify manually)");
  if (!productCount) unknowns.push("catalog size unknown");
  if (segmentInfo.key === "unknown") unknowns.push("segment unknown: review/rating and website/social signals insufficient");
  if (hasErp) unknowns.push("ERP detected; confirm whether it covers inventory/purchase/accounting");

  const modules = {
    ecommerce: websiteKind === "website" && (enrichment.has_cart || enrichment.has_checkout || marketplaceCount > 0) ? "signal" : "unknown",
    inventory: productCount > 0 ? "signal" : "unknown",
    purchase: /distributor|grosir|pabrik|produsen/i.test(baseText) ? "signal" : "unknown",
    sales: marketplaceCount > 0 || socialCount > 0 || websiteKind !== "none" ? "signal" : "unknown",
    pos: hasAddress ? "inferred" : "unknown",
    accounting: hasErp ? "unknown" : "inferred"
  };

  return {
    ...lead,
    score,
    priority,
    scoring_mode: "digital_services",
    score_breakdown: breakdown,
    service_scores: serviceScores,
    recommended_services: recommended,
    primary_service: recommended[0]?.key || null,
    segment: segmentInfo.label,
    segment_key: segmentInfo.key,
    segment_reason: segmentInfo.reason,
    services_fit: segmentInfo.fit,
    offered_services: segmentInfo.offered_services || [],
    modules_fit: modules,
    evidence,
    unknowns,
    scored_at: new Date().toISOString()
  };
}

export function scoreLead(lead, config = {}) {
  if (usesServiceScoring(config)) return scoreServiceLead(lead, config);
  const scored = scoreErpLead(lead, config);
  const segmentInfo = classifySegment(lead, lead.enrichment || {}, lead.channels || {});
  return {
    ...scored,
    segment: segmentInfo.label,
    segment_key: segmentInfo.key,
    segment_reason: segmentInfo.reason,
    services_fit: segmentInfo.fit,
    offered_services: segmentInfo.offered_services || []
  };
}

export function scoreAll(leads, config = {}) {
  const scored = leads.map((lead) => scoreLead(lead, config));
  scored.sort((a, b) => b.score - a.score || Number(b.review_count || 0) - Number(a.review_count || 0) || String(a.name).localeCompare(String(b.name)));
  log(`[score] ${scored.length} leads: ${scored.filter((lead) => lead.priority === "A").length} A, ${scored.filter((lead) => lead.priority === "B").length} B, ${scored.filter((lead) => lead.priority === "C").length} C, ${scored.filter((lead) => lead.priority === "X").length} X`);
  return scored;
}
