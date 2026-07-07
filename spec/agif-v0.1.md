# AGIF v0.1 — Agent Intelligence Format

**Status: DRAFT · open comment window · 2026-07-06**

## 1. Why a format

Feeds were built for analysts. Agents are not analysts. Three failures follow:

1. **Untyped payloads.** A human reads a headline and infers. An agent parsing freeform JSON guesses — and a guessing agent with execution authority is a liability, not an asset.
2. **Firehose economics.** Feeds bill for volume, so they ship volume. An agent burns context window and inference cost discarding 99% of what it paid to receive.
3. **Unverifiable origin.** No signature, no chain of custody, no confidence score. An agent acting on unprovenanced data can't tell intelligence from injection.

AGIF answers each failure with one object: `signal` (typed), `intent_profile` (routed), `provenance` (verified).

## 2. Conformance language

MUST / SHOULD / MAY per RFC 2119. A conforming **producer** emits objects that validate against the schemas in `/schemas`. A conforming **router** enforces `intent_profile` as a contract. A conforming **consumer** verifies `payload_sha256` before acting and MUST discard signals that fail verification.

## 3. The `signal` object

See [`schemas/signal.schema.json`](../schemas/signal.schema.json). Field semantics:

| Field | Semantics |
|---|---|
| `agif` | Spec version. Always `"0.1"`. Always first. |
| `id` | `sig_` + lowercase hex, globally unique, sortable by creation. |
| `type` | One of the 14 classes (§4). Closed enum. |
| `domain` | Routing namespace. Lowercase snake. Producers SHOULD document their namespaces. |
| `entity` | Normalized subject: a ticker, an org slug, a protocol name. |
| `value` | Payload **typed by class** (§4). Consumers switch on `type` and trust the shape. |
| `confidence` | 0–1, scored upstream. Not a probability claim — a producer-calibrated routing score. |
| `ts` | Event time, epoch ms. Delivery time is transport metadata, not part of the signal. |
| `source` / `source_url` | Origin descriptor and optional citation. |
| `provenance` | Inline provenance object or `prv_` pointer. |
| `payload_sha256` | Hash over the canonical signal payload (§6). |

## 4. The 14 signal classes and their `value` shapes

Closed enum for v0.1. Every class's `value` MUST include the listed required keys; additional keys MAY appear.

| Class | Required `value` keys | Notes |
|---|---|---|
| `price_move` | `pct` (number), `window_s` (int) | Signed percent over window |
| `news_event` | `event` (string), `date` (ISO date string) | Cited via `source_url` |
| `sentiment_shift` | `event`, `direction` (`positive`\|`negative`\|`mixed`) | |
| `filing_posted` | `filing_type`, `date` | e.g. 10-K, 8-K, S-1 |
| `anomaly_detected` | `metric`, `sigma` (number) | Deviation magnitude |
| `supply_disruption` | `event`, `severity` (`low`\|`medium`\|`high`) | |
| `job_posting` | `role`, `org` | Hiring as leading indicator |
| `mention_spike` | `channel`, `multiple` (number) | e.g. 4.2× baseline |
| `repo_release` | `event`, `date` | `version` recommended |
| `protocol_update` | `event`, `date` | Standards/protocol movements |
| `market_signal` | `event`, `date` | Aggregate market facts |
| `policy_change` | `event`, `date` | Regulatory/platform policy |
| `security_advisory` | `event`, `date` | `cve` when applicable |
| `ecosystem_event` | `event`, `date` | Launches, partnerships, milestones |

## 5. The `intent_profile` object

See [`schemas/intent_profile.schema.json`](../schemas/intent_profile.schema.json). A profile is a **contract, not a query**: the router MUST NOT deliver a signal that fails any predicate — wrong domain, wrong type, wrong entity (when the watchlist is non-empty), or `confidence < min_confidence`.

Reference routing predicate (the same logic running in the [playground](https://agent-edge-vault-site.vercel.app/#play)):

```js
const matches = (s, p) =>
  (!p.domains.length      || p.domains.includes(s.domain)) &&
  (!p.signal_types.length || p.signal_types.includes(s.type)) &&
  (!p.entities.length     || p.entities.includes(s.entity)) &&
  s.confidence >= p.min_confidence;
```

## 6. The `provenance` object and canonical hashing

See [`schemas/provenance.schema.json`](../schemas/provenance.schema.json).

**Canonical JSON**: keys sorted lexicographically at every level, UTF-8, no insignificant whitespace, numbers as shortest round-trip representation.

**Payload hash**: `payload_sha256 = SHA256(canonical(signal minus provenance, payload_sha256))`.

**Chain**: ordered ops. v0.1 canonical chain is `ingest → normalize → score`:

```
h_ingest    = SHA256(source + "|" + ts + "|" + canonical(value))
h_normalize = SHA256(h_ingest + "|" + canonical(payload))
h_score     = SHA256(h_normalize + "|" + confidence)
```

A consumer MUST recompute `payload_sha256` before acting and MUST discard on mismatch. Chain verification (recomputing intermediate hashes) is RECOMMENDED where the consumer has ingest access; `sign` ops with detached signatures are reserved for v0.2.

## 7. Transports

AGIF is transport-agnostic. v0.1 documents three: HTTPS pull (`GET /v1/signals`, including HTTP 402 payment-required flows), WebSocket push, and file/batch (`.agif.jsonl`). Only HTTPS pull has a reference implementation today — the other two are planned, and this document says so plainly.

## 8. Versioning

Semver on the spec. `agif` field pins the major.minor. Additive optional fields → patch. New signal classes or required fields → minor bump. Breaking shape changes → major.

## 9. Comment window

Open through the v0.1 → v0.2 cycle. File an RFC comment issue: [issue template](../.github/ISSUE_TEMPLATE/rfc-comment.md).

---
MIT licensed. An Island Development Crew open standard (AgentPact suite).
