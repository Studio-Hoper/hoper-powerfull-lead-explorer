export const NEEDS = {
  company_profile: {
    key: "company_profile",
    label: "Company profile website",
    aliases: [
      "company profile website",
      "company_profile",
      "company-profile",
      "company profile",
      "profil perusahaan",
      "website company profile",
      "profil",
      "company profile web",
      "company profile pdf",
    ],
  },
  social_media_design: {
    key: "social_media_design",
    label: "Social media & marketing design",
    aliases: [
      "social media & marketing design",
      "social media and marketing design",
      "social media design",
      "social_media_design",
      "social-media-design",
      "desain",
      "desain media sosial",
      "media sosial",
      "medsos",
      "sosmed",
      "social media",
      "desain sosmed",
      "perombakan media sosial",
      "pembuatan desain media sosial",
    ],
  },
  catalog_digital: {
    key: "catalog_digital",
    label: "Katalog / e-commerce website",
    aliases: [
      "katalog / e-commerce website",
      "katalog e-commerce website",
      "katalog / e-commerce",
      "katalog/e-commerce",
      "katalog e-commerce",
      "catalog / e-commerce website",
      "catalog_digital",
      "catalog-digital",
      "katalog digital",
      "katalog",
      "katalog web",
      "katalog pdf",
      "katalog web/pdf",
      "web/pdf",
      "catalog web",
      "catalog pdf",
      "e-commerce website",
      "e-commerce",
      "ecommerce website",
      "ecommerce",
      "toko online",
    ],
  },
  marketing_boost: {
    key: "marketing_boost",
    label: "Marketing boost",
    aliases: [
      "marketing boost",
      "marketing_boost",
      "marketing-boost",
      "maps",
      "google maps",
      "optimasi maps",
      "optimasi google my business",
      "google my business",
      "google business profile",
      "gmb",
      "optimasi seo",
      "seo",
      "konten organik improvement",
      "konten organik",
      "organic content",
      "iklan",
      "iklan ads",
      "ads",
    ],
  },
  erp: {
    key: "erp",
    label: "ERP (B2B)",
    aliases: ["erp (b2b)", "erp", "erp readiness", "sistem operasional", "backoffice", "back office"],
  },
};

export const DIGITAL_NEED_KEYS = [
  "company_profile",
  "social_media_design",
  "catalog_digital",
  "marketing_boost",
];

export function isDigitalNeed(key) {
  return DIGITAL_NEED_KEYS.includes(key);
}

export function needLabel(key) {
  return NEEDS[key]?.label || key;
}

/**
 * Parse a comma/semicolon/slash-separated string or array of need phrases into canonical keys.
 * Throws on unknown phrases so typos do not silently produce an empty rubric.
 */
export function parseNeeds(input) {
  if (input == null || input === true) return [];
  const splitPart = (value) => String(value)
    .replace(/web\s*\/\s*pdf/gi, "web__PDF")
    .split(/[;,/\n]+/)
    .map((part) => part.replace(/web__PDF/gi, "web/pdf"));
  const parts = Array.isArray(input)
    ? input.flatMap(splitPart)
    : splitPart(input);

  const keys = [];
  for (const raw of parts) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();

    let matched = null;
    if (NEEDS[lower]) matched = lower;
    if (!matched) {
      for (const need of Object.values(NEEDS)) {
        if (need.aliases.some((alias) => lower.includes(alias))) {
          matched = need.key;
          break;
        }
      }
    }
    if (!matched) {
      const allowed = Object.values(NEEDS).map((need) => `${need.key} (${need.label})`).join("; ");
      throw new Error(`Kebutuhan tidak dikenal: "${trimmed}". Pilihan: ${allowed}`);
    }
    if (!keys.includes(matched)) keys.push(matched);
  }
  return keys;
}

export function needsWithLabels(keys) {
  return (keys || []).map((key) => ({ key, label: needLabel(key) }));
}
