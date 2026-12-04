# ToolHub

ToolHub is an Astro site for browser-based calculators, converters and developer tools. React powers the interactive tools, and the Vercel adapter serves admin pages, contact submissions, analytics and public chat imports.

## Local development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev -- --background
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

`npm test` runs regression tests for the calculator, text and chat import fixes. `npm run build` regenerates `public/sitemap.xml` and builds the site for Vercel.

## Catalog and deployment

Tool metadata and FAQs live in `src/content/tools-static-fallback.ts`. The tool route in `src/pages/[category]/[tool].astro` selects the React component. Build again after changing public catalog data so tool pages, search and the sitemap use the updated catalog.

The fixes use the existing Vercel project and require no new environment variables:

- `SITE_URL` sets the canonical origin and defaults to the ToolHub production domain.
- `DATABASE_URL` enables Neon-backed catalog settings, analytics and contact submissions. Without it, the public tools use the bundled catalog. The contact form returns an unavailable message until persistence is configured.
- `ADMIN_PASSWORD` and `JWT_SECRET` are the existing server-only admin settings.

Markdown parsing, QR encoding and timezone handling are installed through `package-lock.json`. QR codes and pasted chat transcripts are processed in the browser. Public chat URL imports use the ToolHub endpoint to fetch a public ChatGPT or Claude share. Supported links may still depend on the provider making the conversation available.
