# Study App Static Content Repository

Read-only static HTTPS content repository consumed by the Class 9 & Class 10 Study App.

## Structure

- `manifest/catalog.json` — `schemaVersion: 1` catalog index fetched by the student app (`manifest/catalog.json`).
- `content/class-9/...` and `content/class-10/...` — Bilingual Markdown notes (`.md`), PDFs (`.pdf`), and Mind Maps (`.svg`, `.png`, `.webp`).
- `.nojekyll` — Disables Jekyll processing on GitHub Pages so all directories and dotfiles are served cleanly.
- `scripts/validate-content.mjs` — Zero-dependency Node script verifying JSON schema, Class 9/10 boundaries, referential integrity, safe relative paths, and on-disk asset presence.

## Validate Locally

```bash
node scripts/validate-content.mjs
```

## Hosting

Serve the repository root over HTTPS using GitHub Pages or Cloudflare Pages. Point the student app's Content Source URL to the hosted base URL (without trailing slash).
