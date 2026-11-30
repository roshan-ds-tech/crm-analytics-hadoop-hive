# CRM Insight — React website

The React front end of the project (Vite + TypeScript + Tailwind CSS 4 + Motion, hand-written SVG
charts). It talks to the FastAPI backend in `../api/main.py`. Full documentation: [`../docs/website.md`](../docs/website.md).

```bash
npm ci            # install exact dependency versions from package-lock.json
npm run build     # production build -> dist/ (served by FastAPI on http://localhost:8600)
npm run dev       # hot-reload dev server on http://localhost:5173 (needs the API running on 8600)
```

You normally don't run these yourself: `./scripts/setup.sh` and `./scripts/start.sh` do it.
