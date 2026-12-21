import fs from "node:fs";
import path from "node:path";
import { ensureDir, writeJsonl } from "./io.mjs";
import { needLabel } from "./needs.mjs";

const COLUMNS = [
  "priority",
  "score",
  "company",
  "place_id",
  "phone",
  "phone_e164",
  "wa_link",
  "wa_status",
  "address",
  "city",
  "website",
  "website_kind",
  "maps_url",
  "business_status",
  "primary_type",
  "category",
  "rating",
  "review_count",
  "osm_url",
  "channels_website",
  "channels_marketplace",
  "channels_social",
  "platform",
  "product_count_estimate",
  "has_cart",
  "has_checkout",
  "has_about_page",
  "has_catalog_page",
  "wholesale",
  "workshop",
  "erp_detected",
  "social_profiles",
  "modules_ecommerce",
  "modules_inventory",
  "modules_purchase",
  "modules_sales",
  "modules_pos",
  "modules_accounting",
  "segment",
  "segment_key",
  "segment_reason",
  "offered_services",
  "services_fit",
  "primary_service",
  "recommended_services",
  "service_company_profile",
  "service_social_media_design",
  "service_catalog_digital",
  "service_marketing_boost",
  "service_erp",
  "evidence",
  "unknowns",
  "profile_formula",
  "industry",
  "area",
  "needs",
  "source_query",
  "last_checked",
  "status"
];

function csvEscape(value) {
  if (value == null) return "";
  const text = Array.isArray(value) || typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function rowOf(lead, meta = {}) {
  const enrichment = lead.enrichment || {};
  const channels = lead.channels || {};
  const modules = lead.modules_fit || {};
  const profile = meta.profile || {};
  const services = lead.recommended_services || [];
  return {
    priority: lead.priority || "",
    score: lead.score ?? "",
    company: lead.name || "",
    place_id: lead.place_id || "",
    phone: lead.phone_e164 || lead.phone_raw || "",
    phone_e164: lead.phone_e164 || "",
    wa_link: lead.wa_link || "",
    wa_status: lead.wa_status || "",
    address: lead.address || "",
    city: lead.city || "",
    website: lead.website || "",
    website_kind: lead.website_kind || enrichment.website_kind || "",
    maps_url: lead.maps_url || "",
    business_status: lead.business_status || "",
    primary_type: lead.primary_type || "",
    category: lead.category || lead.primary_type || "",
    rating: lead.rating ?? "",
    review_count: lead.review_count ?? "",
    osm_url: lead.osm_url || "",
    channels_website: channels.website ? "yes" : "no",
    channels_marketplace: channels.marketplace ?? 0,
    channels_social: channels.social ?? 0,
    platform: enrichment.platform || "",
    product_count_estimate: enrichment.product_count_estimate ?? 0,
    has_cart: enrichment.has_cart ? "yes" : "no",
    has_checkout: enrichment.has_checkout ? "yes" : "no",
    has_about_page: enrichment.has_about_page ? "yes" : "no",
    has_catalog_page: enrichment.has_catalog_page ? "yes" : "no",
    wholesale: enrichment.wholesale ? "yes" : "no",
    workshop: enrichment.workshop ? "yes" : "no",
    erp_detected: enrichment.erp_detected ? "yes" : "no",
    social_profiles: enrichment.social_profiles || [],
    modules_ecommerce: modules.ecommerce || "",
    modules_inventory: modules.inventory || "",
    modules_purchase: modules.purchase || "",
    modules_sales: modules.sales || "",
    modules_pos: modules.pos || "",
    modules_accounting: modules.accounting || "",
    segment: lead.segment || "",
    segment_key: lead.segment_key || "",
    segment_reason: lead.segment_reason || "",
    offered_services: (lead.offered_services || []).map((key) => needLabel(key)).join("; "),
    services_fit: lead.services_fit
      ? Object.entries(lead.services_fit).map(([key, value]) => `${needLabel(key)}: ${value}`).join("; ")
      : "",
    primary_service: services.find((service) => service.key === lead.primary_service)?.label || lead.primary_service || "",
    recommended_services: services.map((service) => `${service.label} (${service.score})`).join("; "),
    service_company_profile: lead.service_scores?.company_profile?.score ?? "",
    service_social_media_design: lead.service_scores?.social_media_design?.score ?? "",
    service_catalog_digital: lead.service_scores?.catalog_digital?.score ?? "",
    service_marketing_boost: lead.service_scores?.marketing_boost?.score ?? "",
    service_erp: lead.service_scores?.erp?.score ?? "",
    evidence: lead.evidence || [],
    unknowns: lead.unknowns || [],
    profile_formula: profile.formula || "",
    industry: profile.industry || "",
    area: profile.region || "",
    needs: (profile.needs || []).map((need) => need.label).join("; "),
    source_query: lead.source?.query || "",
    last_checked: lead.scored_at || lead.enrichment?.fetched_at || lead.source?.fetched_at || "",
    status: lead.status || "new"
  };
}

export function toCsv(leads, meta = {}) {
  const lines = [COLUMNS.join(",")];
  for (const lead of leads) {
    const row = rowOf(lead, meta);
    lines.push(COLUMNS.map((column) => csvEscape(row[column])).join(","));
  }
  return lines.join("\n") + "\n";
}

function mdEscape(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

function reasonLine(lead) {
  const topService = lead.recommended_services?.[0];
  const base = topService
    ? `${topService.label} (${topService.score}/100): ${topService.reason}`
    : "";
  const rest = (lead.evidence || []).slice(0, 3).map(mdEscape);
  return [base, ...rest].filter(Boolean).join("; ") || "no evidence";
}

function profileMarkdown(meta = {}) {
  const profile = meta.profile;
  if (!profile) return "";
  const needs = (profile.needs || []).map((need) => `  - ${need.label}`).join("\n");
  const minReviews = profile.min_reviews ?? meta.minReviews;
  const minLeads = profile.min_leads ?? meta.minLeads;
  const resultCount = meta.qualifiedCount;
  const targetLine = minLeads != null
    ? `- **Target minimal lead:** ${minLeads} lead unique${resultCount != null ? `; hasil qualified: ${resultCount}${meta.meetsMinLeads ? " (target terpenuhi)" : " (target belum terpenuhi)"}` : ""}`
    : "";
  const includeOwnWebsite = profile.include_own_website ?? meta.includeOwnWebsite ?? true;
  return `## Profil Pencarian

- **Formula:** \`${profile.formula || "{industri} + {daerah} + {kebutuhan}"}\`
- **Industri:** ${profile.industry || "-"}
- **Daerah:** ${profile.region || profile.area_name || "-"}
- **Kebutuhan:**
${needs || "  - -"}
- **Sumber:** ${profile.source || "-"}
${minReviews != null ? `- **Minimum review:** ${minReviews}` : ""}
${targetLine}
- **Filter website:** ${includeOwnWebsite ? "termasuk bisnis yang sudah punya website sendiri" : "hanya tanpa website sendiri (link sosial/kontak tetap masuk)"}
- **Dedupe:** ${profile.dedupe || "unique by place_id / normalized name+phone"}

`;
}

function primaryServiceCounts(leads) {
  const counts = new Map();
  for (const lead of leads) {
    const key = lead.primary_service;
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

export function summaryMarkdown(leads, generatedAt = new Date().toISOString(), meta = {}) {
  const counts = leads.reduce((acc, lead) => {
    acc[lead.priority] = (acc[lead.priority] || 0) + 1;
    return acc;
  }, {});
  const withWa = leads.filter((lead) => lead.wa_link).length;
  const withWebsite = leads.filter((lead) => lead.website && lead.website_kind !== "social").length;
  const withMarketplace = leads.filter((lead) => (lead.channels?.marketplace || 0) > 0).length;
  const serviceRows = primaryServiceCounts(leads)
    .map(([key, count]) => `- ${needLabel(key)}: **${count}** lead`)
    .join("\n");
  const segmentCounts = new Map();
  for (const lead of leads) {
    const label = lead.segment || "unknown";
    segmentCounts.set(label, (segmentCounts.get(label) || 0) + 1);
  }
  const segmentRows = [...segmentCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => `- ${label}: **${count}** lead`)
    .join("\n");
  const segmentSection = segmentRows ? `## Segmentasi\n\n${segmentRows}\n\n` : "";
  const serviceSection = serviceRows
    ? `## Peluang layanan utama\n\n${serviceRows}\n\n`
    : "";

  return `# Hoper Powerfull Lead Explorer

Generated: ${generatedAt}

${profileMarkdown(meta)}## Ringkasan

- Total lead: **${leads.length}**
- Priority A: **${counts.A || 0}**
- Priority B: **${counts.B || 0}**
- Priority C: **${counts.C || 0}**
- Disqualified/X: **${counts.X || 0}**
- WhatsApp candidate: **${withWa}**
- Punya website (non-sosial): **${withWebsite}**
- Punya marketplace: **${withMarketplace}**

${segmentSection}${serviceSection}## Cara pakai

1. Mulai dari priority A, lalu B.
2. Buka wa_link hanya setelah cek nama dan konteks bisnis.
3. Jangan kirim pesan massal.
4. Baca rekomendasi layanan, evidence, dan unknowns sebelum outreach. Untuk layanan digital, "tidak tercantum di sumber" adalah sinyal peluang yang tetap perlu diverifikasi manual.
5. Update status di CSV setelah follow-up.
`;
}

export function dossierMarkdown(leads, generatedAt = new Date().toISOString(), meta = {}) {
  const top = leads.filter((lead) => lead.priority !== "X").slice(0, 50);
  const hasServices = top.some((lead) => (lead.recommended_services || []).length > 0);
  const header = hasServices
    ? "| Priority | Score | Company | Area | Layanan | WA | Why |\n|---|---:|---|---|---|---|---|"
    : "| Priority | Score | Company | Area | WA | Why |\n|---|---:|---|---|---|---|";
  const rows = top.slice(0, 30).map((lead) => {
    const wa = lead.wa_link ? `[WA](${lead.wa_link})` : "-";
    const primary = lead.recommended_services?.[0];
    const serviceCell = primary ? `${mdEscape(primary.label)} (${primary.score})` : "-";
    if (hasServices) {
      return `| ${lead.priority} | ${lead.score} | ${mdEscape(lead.name)} | ${mdEscape(lead.city || "")} | ${serviceCell} | ${wa} | ${mdEscape(reasonLine(lead))} |`;
    }
    return `| ${lead.priority} | ${lead.score} | ${mdEscape(lead.name)} | ${mdEscape(lead.city || "")} | ${wa} | ${mdEscape(reasonLine(lead))} |`;
  });
  const details = top
    .filter((lead) => lead.priority === "A" || lead.priority === "B")
    .slice(0, 20)
    .map((lead) => {
      const modules = Object.entries(lead.modules_fit || {})
        .map(([key, value]) => `${key}: ${value}`)
        .join(", ");
      const services = (lead.recommended_services || [])
        .map((service) => `  - **${service.label}**${service.fit ? ` [fit ${service.fit}]` : ""} — ${service.score}/100: ${service.reason}`)
        .join("\n");
      const fitLines = lead.services_fit
        ? Object.entries(lead.services_fit).map(([key, value]) => `- ${needLabel(key)}: ${value}`).join("\n")
        : "- unknown";
      const offered = (lead.offered_services || []).map((key) => needLabel(key)).join(", ") || "-";
      const primary = lead.recommended_services?.[0];
      const nextAction = lead.priority === "A"
        ? `Verifikasi manual, lalu chat dengan konteks spesifik${primary ? ` untuk ${primary.label}` : ""}.`
        : "Cek evidence tambahan sebelum outreach.";
      return `## ${lead.name} — ${lead.priority} (${lead.score})

- Phone: ${lead.phone_e164 || lead.phone_raw || "unknown"}
- WhatsApp: ${lead.wa_link || "not a mobile candidate"}
- Website: ${lead.website || "unknown"}${lead.website_kind ? ` (${lead.website_kind})` : ""}
- Maps: ${lead.maps_url || "unknown"}
- Address: ${lead.address || "unknown"}
- Category: ${lead.category || lead.primary_type || "unknown"}
- Segment: **${lead.segment || "unknown"}**${lead.segment_reason ? ` — ${lead.segment_reason}` : ""}
- Offered services: ${offered}

**Services fit (matrix)**

${fitLines}

${services ? `**Rekomendasi layanan**\n\n${services}\n` : ""}
**Modules**: ${modules || "unknown"}

**Evidence**

${(lead.evidence || []).map((item) => `- ${item}`).join("\n") || "- none"}

**Unknowns**

${(lead.unknowns || []).map((item) => `- ${item}`).join("\n") || "- none"}

**Next action**

${nextAction}
`;
    })
    .join("\n");

  return `# Lead Dossier

Generated: ${generatedAt}

${profileMarkdown(meta)}## Top 30

${header}
${rows.join("\n")}

${details}`;
}

export function exportableLeads(leads) {
  return leads.filter((lead) => Boolean(lead.phone_e164 || lead.phone_raw));
}

export function writeOutputs(leads, outDir, meta = {}) {
  const rows = exportableLeads(leads);
  ensureDir(outDir);
  writeJsonl(path.join(outDir, "leads.jsonl"), rows);
  fs.writeFileSync(path.join(outDir, "leads.csv"), toCsv(rows, meta));
  fs.writeFileSync(path.join(outDir, "summary.md"), summaryMarkdown(rows, new Date().toISOString(), meta));
  fs.writeFileSync(path.join(outDir, "dossier.md"), dossierMarkdown(rows, new Date().toISOString(), meta));
  return rows;
}
