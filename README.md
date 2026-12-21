# Hoper Powerfull Lead Explorer

Internal lead discovery for Indonesian SMBs across verticals. First profile: **onderdil, aksesoris, dan bengkel motor di Malang Raya**, then building materials, automotive, computer/HP, cosmetics, bakery supplies, and other retail verticals.

This is not a demo builder and not an outreach bot. It produces a ranked lead list for human review.

## Query formula

```text
{industri} + {daerah} + {kebutuhan}
```

- **industri** drives discovery keywords + niche matching + OSM tags.
- **daerah** is the target area/bbox.
- **kebutuhan** drives service scoring and recommendations (5 services):
  `company_profile` (Company profile website), `social_media_design` (Social media & marketing design),
  `catalog_digital` (Katalog / e-commerce website), `marketing_boost` (Marketing boost: Maps/GMB/SEO/organic/optional Ads),
  `erp` (ERP B2B).
- Segment + matrix per lead: Bisnis Konvensional / Bisnis On The Go/Mulai Berkembang / Bisnis Settle/Proper; matrix values V, V / X, X. See `references/analisis-layanan.md` and `references/scoring.md`.

Example:

```bash
node scripts/run.mjs \
  --industry "industri tekstil" \
  --region "Kota & Kabupaten Tasikmalaya" \
  --needs "company profile website/katalog e-commerce/marketing boost/social media & marketing design" \
  --out output/tasikmalaya-tekstil
```

Formula mode defaults:
- `--min-reviews 10` (exclude leads with known review count below 10; unknown review counts from OSM are kept and marked unknown — use Places/browser Maps for strict review data)
- `--min-leads 50` (target minimum 50 unique contactable leads; exit code 2 + warning if not met)
- website filter: default **excludes businesses with their own website** (social/WhatsApp/linktr links still count as no own website); use `--dengan-website` to include them (ERP/Settle)
- area filter rejects leads outside the target region
- persistent dedupe by `place_id` / normalized name+phone; reruns update existing rows instead of duplicating, and merge new unique leads in the same output directory (`--no-merge` disables merge)
- `rejected-min-reviews.jsonl`, `rejected-out-of-area.jsonl`, and `rejected-own-website.jsonl` keep exclusions auditable
- **gated flow**: follow `references/gates.md` (industry/needs → area → criteria → plan approval); run with `--dry-run` first to write `plan.md`/`plan.json` without network/paid API calls, show it, get user approval, then run without `--dry-run`
- **merged references**: `references/analisis-*.md`, `anti-halusinasi.md`, `anti-redundansi.md`, `google-map-scrap-plan.md`, `gates.md` (adapted from `scrap-google-maps`)
- **OSM default**: `maps_url` is a canonical Google Maps search URL by `name + address + city` (no raw OSM coordinates, no `/data=` payload); `osm_url` still points to the original OSM object; `maps_url_original` preserves the raw source URL in JSONL/audit

Input mode for browser-collected Google Maps research (save public HTML snapshots, extract `maps-place-details.json`, import, then score/enrich/export):

```bash
node scripts/import-gmaps.mjs --in output/tasikmalaya-tekstil/maps-place-details.json --out output/tasikmalaya-tekstil/google-maps-leads.jsonl --region "Kota & Kabupaten Tasikmalaya"
node scripts/run.mjs --industry "industri tekstil" --region "Kota & Kabupaten Tasikmalaya" --needs "company profile website/katalog e-commerce/marketing boost/social media & marketing design" --input output/tasikmalaya-tekstil/google-maps-leads.jsonl --out output/tasikmalaya-tekstil
```

## What it does

```text
OpenStreetMap / Overpass (default)
        ↓
lead mapping (name, phone, website, address)
        ↓
public website enrichment
        ↓
100-point qualification score
        ↓
CSV + JSONL + Markdown dossier
```

Google Places API (New) remains optional for higher coverage.

## Requirements

- Node.js 22+
- No API key for OSM.
- `GOOGLE_MAPS_API_KEY` only for `--source places`.

## Setup di omp

Repo: `https://github.com/Studio-Hoper/hoper-powerfull-lead-explorer`

```bash
git clone https://github.com/Studio-Hoper/hoper-powerfull-lead-explorer.git \
  ~/.omp/agent/skills/hoper-powerfull-lead-explorer
cd ~/.omp/agent/skills/hoper-powerfull-lead-explorer
node --test tests/*.test.mjs
```

Mulai sesi omp baru setelah clone. Di chat omp, panggil:

```text
hoper-powerfull-lead-explorer industry:"industri tekstil" region:"Kota & Kabupaten Tasikmalaya" needs:"company profile/desain/katalog/erp"
```

CLI langsung juga menerima key:value yang sama (`industry:`, `region:`, `needs:`), dengan nilai ber-spasi diberi kutip:

```bash
node scripts/run.mjs industry:"industri tekstil" region:"Kota & Kabupaten Tasikmalaya" needs:"company profile/desain/katalog/erp"
```

No setup needed for OSM. For Places, copy `.env.example` to `.env` and fill the key. Never commit `.env`.

## Run

Default: OpenStreetMap.

```bash
node scripts/run.mjs --config config/malang.json --out output
```

Explicit OSM:

```bash
node scripts/run.mjs --config config/malang.json --source osm --out output
```

Places optional:

```bash
export GOOGLE_MAPS_API_KEY="..."
node scripts/run.mjs --config config/malang.json --source places --out output
```

Dry run without network:

```bash
node scripts/run.mjs --config config/malang.json --fixtures --out output-dry
```

Separate stages:

```bash
node scripts/discover.mjs --config config/malang.json --source osm --out data/leads.jsonl
node scripts/enrich.mjs --in data/leads.jsonl --out data/enriched.jsonl
node scripts/score.mjs --in data/enriched.jsonl --out data/scored.jsonl
node scripts/export.mjs --in data/scored.jsonl --out-dir output
```

## Output

```text
output/leads.csv
output/leads.jsonl
output/dossier.md
output/summary.md
```

`wa_link` is a **candidate**, not a verified WhatsApp account. Open it manually before contacting anyone.

## Coverage and cost

OSM is free and legal (ODbL), but coverage—especially phone numbers and websites—is much thinner than Google Maps. Some Overpass instances are also slow or rate-limited.

Google Places is optional and provides higher coverage; it returns at most **60 results per query**, with `pageSize` max 20.

No artificial 50-lead cap. Use `--max-queries` or `--max-details` only for a budget guard on Places.

## Safety and compliance

- Use the official Places API, not Google Maps HTML scraping.
- Do not use AMAP for Indonesian business discovery.
- Fetch public website pages only; do not bypass logins or paywalls.
- Do not auto-send WhatsApp or email.
- Do not treat a phone number as a verified WhatsApp account.
- Do not treat inferred ERP gaps as facts.
- Review the top leads manually before outreach.
- Follow Google Maps Platform terms and applicable privacy rules.

## Sharing

The whole folder is portable. Copy it to another machine or repository, then install it as a managed skill by placing it under the target agent's managed-skills directory, or run the scripts directly.

Keep `fixtures/` and `tests/` when sharing; they let other people verify the pipeline without an API key.

## Verification

```bash
node --test tests/*.test.mjs
node scripts/run.mjs --config config/malang.json --fixtures --out /tmp/hoper-lead-explorer-dry
```
