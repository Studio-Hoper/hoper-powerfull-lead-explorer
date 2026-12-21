import { isSocialOnlyUrl } from "./enrich.mjs";

/**
 * Exact service catalog + segment matrix for Hoper.
 * Matrix values: "V" = cocok, "V / X" = cocok pada sebagian kasus (tinjau manual), "X" = tidak cocok.
 */
export const SERVICE_KEYS = [
  "marketing_boost",
  "social_media_design",
  "company_profile",
  "catalog_digital",
  "erp",
];

export const SEGMENTS = {
  konvensional: {
    key: "konvensional",
    label: "Bisnis Konvensional",
    fit: {
      marketing_boost: "V",
      social_media_design: "V / X",
      company_profile: "X",
      catalog_digital: "X",
      erp: "X",
    },
  },
  on_the_go: {
    key: "on_the_go",
    label: "Bisnis On The Go/Mulai Berkembang",
    fit: {
      marketing_boost: "X",
      social_media_design: "V",
      company_profile: "V / X",
      catalog_digital: "V / X",
      erp: "X",
    },
  },
  settle: {
    key: "settle",
    label: "Bisnis Settle/Proper",
    fit: {
      marketing_boost: "X",
      social_media_design: "X",
      company_profile: "V",
      catalog_digital: "V",
      erp: "V / X",
    },
  },
  unknown: {
    key: "unknown",
    label: "unknown",
    fit: null,
  },
};

export const SEGMENT_MATRIX = {
  konvensional: SEGMENTS.konvensional.fit,
  on_the_go: SEGMENTS.on_the_go.fit,
  settle: SEGMENTS.settle.fit,
};

export const SEGMENT_THRESHOLDS = {
  mapsOkeReviews: 20,
  settleReviews: 50,
  settleRating: 4.0,
};

function websiteKindOf(lead, enrichment) {
  return enrichment?.website_kind || lead?.website_kind || (!lead?.website
    ? "none"
    : isSocialOnlyUrl(lead.website)
      ? "social"
      : "website");
}

function knownNumber(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function classifySegment(lead = {}, enrichment = {}, channels = {}) {
  const websiteKind = websiteKindOf(lead, enrichment);
  const socialCount = Math.max(
    Number(channels.social) || 0,
    Array.isArray(enrichment?.social_profiles) ? enrichment.social_profiles.length : 0
  );
  const hasSocialOrSite = websiteKind === "website" || socialCount > 0;
  const reviewCount = knownNumber(lead.review_count);
  const rating = knownNumber(lead.rating);
  const basis = {
    website_kind: websiteKind,
    social_profiles: socialCount,
    review_count: reviewCount,
    rating,
  };

  if (
    hasSocialOrSite &&
    reviewCount != null &&
    reviewCount >= SEGMENT_THRESHOLDS.settleReviews &&
    rating != null &&
    rating >= SEGMENT_THRESHOLDS.settleRating
  ) {
    return {
      ...SEGMENTS.settle,
      offered_services: SERVICE_KEYS.filter((key) => SEGMENTS.settle.fit[key] !== "X"),
      basis,
      reason: `website/social ada, ulasan ${reviewCount} >= ${SEGMENT_THRESHOLDS.settleReviews}, rating ${rating} >= ${SEGMENT_THRESHOLDS.settleRating}`,
    };
  }

  if (hasSocialOrSite) {
    return {
      ...SEGMENTS.on_the_go,
      offered_services: SERVICE_KEYS.filter((key) => SEGMENTS.on_the_go.fit[key] !== "X"),
      basis,
      reason: "ada website sendiri atau profil media sosial",
    };
  }

  if (reviewCount != null && reviewCount >= SEGMENT_THRESHOLDS.mapsOkeReviews) {
    return {
      ...SEGMENTS.on_the_go,
      offered_services: SERVICE_KEYS.filter((key) => SEGMENTS.on_the_go.fit[key] !== "X"),
      basis,
      reason: `ulasan ${reviewCount} >= ${SEGMENT_THRESHOLDS.mapsOkeReviews}`,
    };
  }

  if (reviewCount != null) {
    return {
      ...SEGMENTS.konvensional,
      offered_services: SERVICE_KEYS.filter((key) => SEGMENTS.konvensional.fit[key] !== "X"),
      basis,
      reason: `tidak ada website/social dan ulasan ${reviewCount} < ${SEGMENT_THRESHOLDS.mapsOkeReviews}`,
    };
  }

  return {
    ...SEGMENTS.unknown,
    offered_services: [],
    basis,
    reason: "review/rating dan website/social belum cukup untuk menentukan segmen",
  };
}

export function segmentMatrix() {
  return SEGMENT_MATRIX;
}
