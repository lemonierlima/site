# Lemonier Lima — professional portfolio

A bilingual Next.js portfolio with a single professional identity, three targeted expertise pages, anonymized case studies and printable résumés.

## Local development
- Node.js 24.x
- `npm ci`
- `npm run dev` (or `npm run build` then `npm start`)

## Structure
- `lib/portfolio.js`: English and Brazilian Portuguese content.
- `pages/engineering.js`, `pages/architecture.js`, `pages/data-ai.js`: focused profiles.
- `pages/cases/[slug].js`: anonymized professional case studies.
- `pages/resume/[id].js`: targeted print-ready résumés in both languages.
- `component/Layout.js`: responsive navigation, language switch, and localized metadata.
- `vercel.json`: repository-scoped Next.js framework preset, superseding the legacy Angular setting for this build. No dashboard setting needs to be changed for the preview.

The original illustrated avatar and other original repository assets are retained. The portfolio reports authorized, anonymized outcomes of professional initiatives with direct participation. It does not disclose confidential systems, imply sole ownership of team outcomes, or present planned independent demonstrations as finished projects.

Use a feature-branch preview to review the content before merging into `master`.
