import fs from "node:fs";
import path from "node:path";

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function normalizeConfig(config) {
  if (!config || !Array.isArray(config.regions) || config.regions.length === 0) {
    throw new Error("Config has no regions");
  }
  if (!Array.isArray(config.keywords) || config.keywords.length === 0) {
    throw new Error("Config has no keywords");
  }
  if (!Array.isArray(config.nicheKeywords)) config.nicheKeywords = [];
  if (!Array.isArray(config.marketplaceHosts)) config.marketplaceHosts = [];
  if (!Array.isArray(config.serviceTargets)) config.serviceTargets = [];
  if (config.minReviews == null) config.minReviews = 0;
  if (config.minLeads == null) config.minLeads = 0;
  if (typeof config.includeOwnWebsite !== "boolean") config.includeOwnWebsite = true;
  if (!config.search) config.search = {};
  if (!config.scoring) config.scoring = {};
  return config;
}

export function loadConfig(file) {
  return normalizeConfig(readJson(file));
}

export function buildQueries(config) {
  const queries = [];
  for (const region of config.regions) {
    for (const keyword of config.keywords) {
      queries.push({
        textQuery: `${keyword} ${region.name}`,
        keyword,
        region
      });
    }
  }
  return queries;
}

export function resolveFrom(baseFile, target) {
  if (!target) return target;
  if (path.isAbsolute(target)) return target;
  return path.resolve(path.dirname(baseFile), target);
}

export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next == null || next.startsWith("--") || /^[A-Za-z][\w-]*:/.test(next)) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
      continue;
    }
    const colon = token.match(/^([A-Za-z][A-Za-z0-9_-]*):(.*)$/);
    if (colon) {
      const key = colon[1];
      let value = colon[2];
      const next = argv[i + 1];
      if (value === "") {
        if (next != null && !next.startsWith("--") && !/^[A-Za-z][\w-]*:/.test(next)) {
          value = next;
          i++;
        } else {
          value = true;
        }
      }
      args[key] = value;
      continue;
    }
    throw new Error(`Unexpected argument: ${token}`);
  }
  return args;
}

export function num(value, fallback) {
  if (value == null || value === true) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
