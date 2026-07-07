# AGIF — Agent Intelligence Format

**v0.1 draft · MIT licensed · open comment window**

AGIF is an open, versioned schema for machine-consumable intelligence. It exists because feeds were built for analysts, and agents are not analysts: an agent parsing freeform JSON guesses, an agent drowning in a firehose burns context discarding noise, and an agent acting on unprovenanced data can't tell intelligence from injection.

Three core objects do the work:

| Object | Purpose |
|---|---|
| [`signal`](schemas/signal.schema.json) | A typed, scored, provenance-linked unit of intelligence |
| [`intent_profile`](schemas/intent_profile.schema.json) | The contract an agent declares — domains, types, entities, confidence floor |
| [`provenance`](schemas/provenance.schema.json) | A SHA-256 hash chain from ingestion to delivery |

## Living documentation

The [AgentPact routing playground](https://agent-edge-vault-site.vercel.app/#play) runs the reference routing logic in your browser — the intent profile it emits is a valid AGIF `intent_profile` object, and the provenance demo computes and verifies real SHA-256 hashes over signal payloads.

A live paid endpoint serving AGIF signals: `GET https://agent-edge-vault-site.vercel.app/v1/signals` (returns HTTP 402 with payment instructions until a key is presented — that's the point).

## The 14 signal classes (closed enum, v0.1)

`price_move` · `news_event` · `sentiment_shift` · `filing_posted` · `anomaly_detected` · `supply_disruption` · `job_posting` · `mention_spike` · `repo_release` · `protocol_update` · `market_signal` · `policy_change` · `security_advisory` · `ecosystem_event`

New classes require a spec version bump. Payload shape (`value`) is typed **by class** — see [spec/agif-v0.1.md](spec/agif-v0.1.md).

## Validate

Zero-dependency validator (Node 18+):

```bash
node validators/validate.mjs examples/valid/signal.json          # → VALID
node validators/validate.mjs examples/invalid/signal-bad-type.json  # → exit 1 with reasons
node validators/validate.mjs --self-test                          # runs all bundled examples
```

## Canonical hashing

`payload_sha256` is computed over the **canonical JSON** of the signal payload: keys sorted lexicographically, no whitespace (`JSON.stringify` of sorted keys / Python `json.dumps(obj, sort_keys=True, separators=(',',':'))`). The chain is `ingest → normalize → score`, each step hashing the previous step's hash concatenated with `|` and the step's material. A signal whose recomputed hash mismatches its recorded hash MUST be discarded by policy.

## Status & comments

This is a **v0.1 draft with an open comment window**. File an [RFC comment issue](.github/ISSUE_TEMPLATE/rfc-comment.md). Spec changes land via PR with a CHANGELOG entry.

---

An [Island Development Crew](https://islanddevcrew.com) open standard · AgentPact suite · Huntsville, AL
