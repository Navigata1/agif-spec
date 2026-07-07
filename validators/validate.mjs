#!/usr/bin/env node
/**
 * AGIF v0.1 zero-dependency validator.
 *
 * Usage:
 *   node validators/validate.mjs <file.json> [more.json...]   # validate files
 *   node validators/validate.mjs --self-test                  # run bundled examples
 *
 * Object kind is auto-detected: signal (has type+value), intent_profile
 * (has agent_id), provenance (has chain). Exit code 0 = all valid.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const SIGNAL_TYPES = [
  "price_move", "news_event", "sentiment_shift", "filing_posted",
  "anomaly_detected", "supply_disruption", "job_posting", "mention_spike",
  "repo_release", "protocol_update", "market_signal", "policy_change",
  "security_advisory", "ecosystem_event",
];

const SHA256 = /^[a-f0-9]{64}$/;
const CHAIN_OPS = ["ingest", "normalize", "enrich", "score", "sign"];

// Required value keys per signal class (spec §4)
const VALUE_SHAPES = {
  price_move: ["pct", "window_s"],
  news_event: ["event", "date"],
  sentiment_shift: ["event", "direction"],
  filing_posted: ["filing_type", "date"],
  anomaly_detected: ["metric", "sigma"],
  supply_disruption: ["event", "severity"],
  job_posting: ["role", "org"],
  mention_spike: ["channel", "multiple"],
  repo_release: ["event", "date"],
  protocol_update: ["event", "date"],
  market_signal: ["event", "date"],
  policy_change: ["event", "date"],
  security_advisory: ["event", "date"],
  ecosystem_event: ["event", "date"],
};

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

export function validateProvenance(p, errs = [], path = "provenance") {
  if (!isObj(p)) { errs.push(`${path}: must be an object`); return errs; }
  if (p.agif !== "0.1") errs.push(`${path}.agif: must be "0.1"`);
  if (typeof p.id !== "string" || !/^prv_[a-z0-9]{6,64}$/.test(p.id)) errs.push(`${path}.id: must match ^prv_[a-z0-9]{6,64}$`);
  if (typeof p.source !== "string" || !p.source.length) errs.push(`${path}.source: required string`);
  if (!Array.isArray(p.chain) || !p.chain.length) errs.push(`${path}.chain: non-empty array required`);
  else p.chain.forEach((step, i) => {
    if (!isObj(step)) return errs.push(`${path}.chain[${i}]: must be an object`);
    if (!CHAIN_OPS.includes(step.op)) errs.push(`${path}.chain[${i}].op: must be one of ${CHAIN_OPS.join("/")}`);
    if (typeof step.sha256 !== "string" || !SHA256.test(step.sha256)) errs.push(`${path}.chain[${i}].sha256: must be 64 lowercase hex chars`);
  });
  if (typeof p.payload_sha256 !== "string" || !SHA256.test(p.payload_sha256)) errs.push(`${path}.payload_sha256: must be 64 lowercase hex chars`);
  return errs;
}

export function validateSignal(s) {
  const errs = [];
  if (!isObj(s)) return ["signal: must be an object"];
  if (s.agif !== "0.1") errs.push('agif: must be "0.1"');
  if (typeof s.id !== "string" || !/^sig_[a-z0-9]{6,32}$/.test(s.id)) errs.push("id: must match ^sig_[a-z0-9]{6,32}$");
  if (!SIGNAL_TYPES.includes(s.type)) errs.push(`type: "${s.type}" is not one of the 14 v0.1 classes`);
  if (typeof s.domain !== "string" || !/^[a-z][a-z0-9_]{1,40}$/.test(s.domain)) errs.push("domain: lowercase snake, 2-41 chars");
  if (typeof s.entity !== "string" || !s.entity.length || s.entity.length > 120) errs.push("entity: string 1-120 chars");
  if (!isObj(s.value)) errs.push("value: must be an object");
  else if (VALUE_SHAPES[s.type]) {
    for (const k of VALUE_SHAPES[s.type]) {
      if (!(k in s.value)) errs.push(`value.${k}: required for class "${s.type}"`);
    }
  }
  if (typeof s.confidence !== "number" || s.confidence < 0 || s.confidence > 1) errs.push("confidence: number in [0,1]");
  if (!Number.isInteger(s.ts) || s.ts < 0) errs.push("ts: non-negative integer (epoch ms)");
  if (s.provenance !== undefined) {
    if (typeof s.provenance === "string") {
      if (!/^prv_[a-z0-9]{6,64}$/.test(s.provenance)) errs.push("provenance: pointer must match ^prv_...$");
    } else validateProvenance(s.provenance, errs);
  }
  if (s.payload_sha256 !== undefined && !SHA256.test(String(s.payload_sha256))) errs.push("payload_sha256: must be 64 lowercase hex chars");
  return errs;
}

export function validateIntentProfile(p) {
  const errs = [];
  if (!isObj(p)) return ["intent_profile: must be an object"];
  if (p.agif !== "0.1") errs.push('agif: must be "0.1"');
  if (typeof p.agent_id !== "string" || !/^agent_[a-zA-Z0-9_-]{2,64}$/.test(p.agent_id)) errs.push("agent_id: must match ^agent_...$");
  for (const k of ["domains", "signal_types", "entities"]) {
    if (p[k] !== undefined && !Array.isArray(p[k])) errs.push(`${k}: must be an array`);
  }
  if (Array.isArray(p.signal_types)) {
    for (const t of p.signal_types) if (!SIGNAL_TYPES.includes(t)) errs.push(`signal_types: "${t}" is not a v0.1 class`);
  }
  if (typeof p.min_confidence !== "number" || p.min_confidence < 0 || p.min_confidence > 1) errs.push("min_confidence: number in [0,1]");
  if (p.delivery !== undefined && !["at_least_once", "at_most_once", "exactly_once"].includes(p.delivery)) errs.push("delivery: at_least_once | at_most_once | exactly_once");
  return errs;
}

export function detectAndValidate(obj) {
  if (isObj(obj) && "agent_id" in obj) return { kind: "intent_profile", errors: validateIntentProfile(obj) };
  if (isObj(obj) && "chain" in obj) return { kind: "provenance", errors: validateProvenance(obj) };
  return { kind: "signal", errors: validateSignal(obj) };
}

// ---- CLI ----
const self = fileURLToPath(import.meta.url);
if (process.argv[1] === self) {
  const args = process.argv.slice(2);
  let failed = 0;
  const check = (label, obj, expectValid = null) => {
    const { kind, errors } = detectAndValidate(obj);
    const ok = errors.length === 0;
    const verdict = ok ? "VALID" : "INVALID";
    if (expectValid === null) {
      console.log(`${ok ? "✓" : "✗"} ${label} [${kind}] → ${verdict}`);
      errors.forEach((e) => console.log(`    - ${e}`));
      if (!ok) failed++;
    } else {
      const pass = ok === expectValid;
      console.log(`${pass ? "✓" : "✗"} ${label} [${kind}] → ${verdict} (expected ${expectValid ? "VALID" : "INVALID"})`);
      if (!pass) failed++;
    }
  };

  if (args[0] === "--self-test") {
    const root = join(dirname(self), "..", "examples");
    for (const f of readdirSync(join(root, "valid"))) check(`valid/${f}`, JSON.parse(readFileSync(join(root, "valid", f), "utf8")), true);
    for (const f of readdirSync(join(root, "invalid"))) check(`invalid/${f}`, JSON.parse(readFileSync(join(root, "invalid", f), "utf8")), false);
  } else if (args.length) {
    for (const f of args) check(f, JSON.parse(readFileSync(f, "utf8")));
  } else {
    console.log("usage: validate.mjs <file.json>... | --self-test");
    process.exit(2);
  }
  process.exit(failed ? 1 : 0);
}
