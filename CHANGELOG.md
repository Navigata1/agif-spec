# Changelog

## 0.1.0 — 2026-07-06

Initial public draft.

- `signal`, `intent_profile`, `provenance` schemas (JSON Schema 2020-12)
- 14-class closed signal enum with per-class `value` shapes
- Canonical hashing rules: payload SHA-256 + ingest→normalize→score chain
- Zero-dependency validator (`validators/validate.mjs`) + bundled valid/invalid examples
- CI: validator self-test on every push
- Reference implementations: routing playground + provenance verifier at
  https://agent-edge-vault-site.vercel.app · paid endpoint `GET /v1/signals`
