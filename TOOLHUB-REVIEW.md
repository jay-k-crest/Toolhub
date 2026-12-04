# ToolHub code review and verification

December 4, 2026 · Review before implementation

## Implementation follow-up

- Restricted public chat imports to ChatGPT and Claude share links with explicit response size and time limits. Removed the external proxy fallbacks, replaced the Markdown renderer, guarded CSV text cells and made QR downloads local to the browser.
- Corrected the calculator edge cases covered by the fixtures, restored the Markup form, fixed search keyboard navigation and the broken JWT link, and updated labels and contrast.
- The final build served all 119 public pages with controls on all 100 tool pages. The mobile Chrome check reported zero broken internal targets, hydration errors or document-level overflow. Five sampled pages passed the selected axe rules. All 94 review fixtures and nine repository regression tests passed. Browser interactions confirmed keyboard search, a ₹100 selling price for ₹80 cost with 25% markup, a valid local QR PNG and sample chat and invoice downloads.
- The admin password and Password Generator logic were kept as requested. Production provider and database checks, distributed rate limiting, comprehensive PDF fidelity tests, dependency advisory triage and new conversion tools were outside this implementation pass.

The sections below preserve the original review snapshot. See the [README](README.md) for build and deployment steps.

The local production build passed. Its catalog matches the deployed search index and sitemap with 100 tools, 14 categories, and five other public pages. Chrome loaded all 119 generated pages at 375 px. One tool rendered without calculator controls, four tools reported React hydration errors, and one of 120 distinct internal link targets was missing. The tests included 94 reference and edge cases at the logic level. Of those, 72 matched expectations and 22 differed, including cases where the expected UX still needs a product decision.

The findings below refer to the reviewed checkout. I left application code and dependencies as they were while awaiting approval. Production verification covered the homepage response, search index and sitemap. The browser and calculator checks ran locally. The browser fixture blocked third-party requests and stubbed the exchange-rate response and analytics, so it did not verify live provider or database behavior.

## 1. Structure

| Location | Responsibility |
| --- | --- |
| `astro.config.mjs`, `package.json` | Astro 7 with TypeScript, React islands, Tailwind CSS 4 and the Vercel adapter. The build generates a sitemap and prerenders the public site. Request-time routes run on Vercel. |
| `src/pages/` | File-based routes. `index.astro` is the homepage. `[category]/index.astro` builds category pages. `[category]/[tool].astro` builds tool pages and selects a React component by slug. `tools-index.json.ts` serves the search catalog. |
| `src/layouts/`, `src/styles/`, `src/components/layout/` | `BaseLayout` supplies header, footer, dark theme, navigation, metadata and analytics. `ToolLayout` adds the title, breadcrumbs, calculator slot, explanations, FAQ and related tools. `AdminLayout` serves the admin interface. |
| `src/components/calculators/`, `src/lib/calculators/` | Dedicated forms for core tools such as EMI, BMI and GPA. Grouped React components use a slug to switch between related calculators. TypeScript modules implement arithmetic, date handling, conversions and document export. Some behavior lives inline in the React component. |
| `src/content/`, `src/lib/data.ts` | TypeScript data defines fallback categories, tools and explanations. A Neon-backed catalog can override tool records. The route, search index and sitemap each consume the catalog. |
| `src/pages/admin/`, `src/pages/api/`, `src/middleware.ts`, `src/lib/{auth,db,schema,seed}.ts`, `drizzle/` | Admin sign-in, catalog management, contact submissions, usage analytics and public chat URL fetching. Drizzle defines the Postgres schema and migrations. Middleware protects admin routes. |
| `src/scripts/build-sitemap.ts`, `public/` | Sitemap generation, robots directives and public assets. |

Astro reference for routes and hydrated components. [Routing](https://docs.astro.build/en/guides/routing/) · [Components](https://docs.astro.build/en/basics/astro-components/) · [Front-end frameworks](https://docs.astro.build/en/guides/framework-components/) · [Styling](https://docs.astro.build/en/guides/styling/)

## 2. Findings

### Security and privacy

| Priority | Finding and suggested fix |
| --- | --- |
| P0 | **Unrestricted server fetch.** [fetch-chat.ts:43](src/pages/api/fetch-chat.ts#L43) validates the protocol, then [line 113](src/pages/api/fetch-chat.ts#L113) fetches the caller-provided destination with default redirect handling. Responses are fully buffered. Before retaining public-link import, constrain hosts and supported share paths, validate redirects, block private destinations, bound response bytes and duration, and rate-limit requests. Deployment reachability to private services was not tested. |
| P0 | **Predictable admin fallback.** [auth.ts:3](src/lib/auth.ts#L3) has a hardcoded default password. [Line 7](src/lib/auth.ts#L7) falls back to the password for session signing. Require separate configured secrets, fail closed, and verify deployed settings. No production login or secret inspection was performed. |
| P1 | **Markdown output can contain unsafe links and attributes.** The converter escapes angle brackets but interpolates Markdown link URLs into href at [developer-tools.ts:384](src/lib/calculators/developer-tools.ts#L384). The preview renders that output as HTML at [DeveloperAiCalculators.tsx:1071](src/components/calculators/DeveloperAiCalculators.tsx#L1071). Use an established parser, an allowlist of URL schemes and sanitization at both preview and export boundaries. |
| P1 | **Password generation uses non-cryptographic randomness.** [math-calculators.ts:236](src/lib/calculators/math-calculators.ts#L236) and [line 268](src/lib/calculators/math-calculators.ts#L268) use Math.random, and [line 274](src/lib/calculators/math-calculators.ts#L274) uses a biased sort to shuffle. The JWT generator uses browser crypto, but [line 324](src/lib/calculators/math-calculators.ts#L324) falls back to Math.random during SSR and plain-text encoding reduces entropy through modulo mapping. Use Web Crypto, remove the fallback and generate secrets after hydration or on action. |
| P1 | **Privacy copy and network behavior disagree.** [SeoTextCalculators.tsx:396](src/components/calculators/SeoTextCalculators.tsx#L396) sends entered QR data to a third party in an image URL. [DeveloperAiCalculators.tsx:79](src/components/calculators/DeveloperAiCalculators.tsx#L79) sends chat share URLs to ToolHub and may fall back to three external proxies. Pasted chat text takes the local path. Align tool copy and the [privacy policy](src/pages/privacy-policy.astro#L17) with actual behavior. Generate QR locally and remove the public proxy chain. |
| P1 | **Contact submissions can be lost or logged as plaintext.** [contact.ts:9](src/pages/api/contact.ts#L9) checks only field presence and [line 27](src/pages/api/contact.ts#L27) logs the name, email and message when the DB is absent while returning success. Validate types, lengths and email format, add abuse controls and return a clear unavailable state without logging the message. |
| P1 | **Spreadsheet interpretation.** [ai-chat-exporter.ts:874](src/lib/calculators/ai-chat-exporter.ts#L874) quotes cells for CSV syntax but does not neutralize formula-like message text before opening the file in a spreadsheet. Treat exported chat messages as untrusted cell text. |
| P2 | **Analytics can be spoofed and miscounts runs.** Public write endpoints accept caller-supplied identifiers at [log-view.ts:12](src/pages/api/analytics/log-view.ts#L12) and [log-run.ts:11](src/pages/api/analytics/log-run.ts#L11). [BaseLayout.astro:123](src/layouts/BaseLayout.astro#L123) counts every calculator button click as a run. Limit input to known routes and slugs, apply rate limits and log successful actions where applicable. |

### Correctness and error handling

| Tool or area | Evidence and proposed correction |
| --- | --- |
| Markup | [BusinessCalculators.tsx:293](src/components/calculators/BusinessCalculators.tsx#L293) and [line 587](src/components/calculators/BusinessCalculators.tsx#L587) only render the margin slug. The markup page hydrates without controls or an output. Render the existing margin/markup form with the markup mode selected. |
| Loan payment and affordability | [emi-calculator.ts:18](src/lib/calculators/emi-calculator.ts#L18) returns zero for a zero-interest loan. Principal 1,200 over 12 months should be 100 per month. The same defect is in [Car Loan EMI](src/lib/calculators/automobile-calculators.ts#L21). [Home Affordability](src/lib/calculators/realestate-calculators.ts#L24) returns zero and [Loan Eligibility](src/lib/calculators/finance-calculators.ts#L259) returns NaN at zero interest. Share a tested zero-rate amortization branch. Review the same division in [loan prepayment](src/lib/calculators/finance-calculators.ts#L290) and [rent vs buy](src/lib/calculators/finance-calculators.ts#L452). |
| Credit Card Interest | [finance-calculators.ts:396](src/lib/calculators/finance-calculators.ts#L396) accepts a payment exactly equal to accrued interest plus spending, and [line 418](src/lib/calculators/finance-calculators.ts#L418) can report 600 months even with a balance remaining. Detect non-decreasing balances and expose the simulation cap as an explicit status. |
| RD | [more-calculators.ts:178](src/lib/calculators/more-calculators.ts#L178) accrues simple monthly interest on deposits without compounding accrued interest. That differs from the advertised quarterly compounding. Define deposit timing and use a bank-style reference schedule. |
| Stamp Duty | [realestate-calculators.ts:67](src/lib/calculators/realestate-calculators.ts#L67) overwrites the custom rate with the `custom` preset. A value of 100,000 at 8% returns 5,000 instead of 8,000. Keep custom and jurisdiction presets separate. Treat jurisdiction rates and registration caps as estimates pending official verification. |
| Income Tax and Salary in Hand | The tax implementations use different slab sets at [finance-calculators.ts:622](src/lib/calculators/finance-calculators.ts#L622) and [more-calculators.ts:282](src/lib/calculators/more-calculators.ts#L282). Share a versioned tax engine, label the applicable period and test slab, rebate and relief boundaries against the official estimator. [Income Tax Department AY 2026–27 guidance](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/itr-2/itr-2-faqs?mobile-app=1) · [Official estimator manual](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/income-and-tax-estimator-um?mobile-app=1) |
| Date Difference and Age in Days | [converters-calculators.ts:75](src/lib/calculators/converters-calculators.ts#L75) counts elapsed 24-hour periods. Consecutive local midnights across spring DST can produce zero days. [Line 89](src/lib/calculators/converters-calculators.ts#L89) can leave negative calendar days in a Jan 31 to Mar 1 breakdown. Age in Days additionally mixes UTC-parsed birthday with the current instant at [ConvertersCalculators.tsx:92](src/components/calculators/ConvertersCalculators.tsx#L92). Define date-only arithmetic and a consistent calendar convention. |
| Time Zone Converter and Meeting Planner | [converters-calculators.ts:37](src/lib/calculators/converters-calculators.ts#L37) samples the source offset once. New York at 04:00 on the 2026 fall-back date converts one hour early. [datetime-calculators.ts:91](src/lib/calculators/datetime-calculators.ts#L91) labels a skipped spring 02:00 slot with 03:00 data. Define how to handle ambiguous and nonexistent wall times. |
| Working Days | [datetime-calculators.ts:39](src/lib/calculators/datetime-calculators.ts#L39) interprets a holiday date string in UTC and then normalizes in local time. A Monday holiday in New York moved to Sunday and five weekdays were reported instead of four. [Line 61](src/lib/calculators/datetime-calculators.ts#L61) steps by fixed milliseconds across DST. Compare local calendar dates and use a Set for holidays. |
| Attendance and Notice Period | [education-calculators.ts:75](src/lib/calculators/education-calculators.ts#L75) divides by zero for a 100% target below 100%. Show that the target cannot be reached by future attendance alone. [Line 117](src/lib/calculators/education-calculators.ts#L117) rolls Jan 31 plus one month into Mar 3. Decide and explain the month-end convention, then apply it consistently. |
| Scientific Calculator | [scientific-calculator.ts:27](src/lib/calculators/scientific-calculator.ts#L27) replaces every e and breaks exp(1). [Line 49](src/lib/calculators/scientific-calculator.ts#L49) silently clamps 171! to 170!. [Line 123](src/lib/calculators/scientific-calculator.ts#L123) binds unary minus before exponentiation, returning 4 for -2^2. Tokenize constants, handle overflow explicitly and correct precedence. |
| Roman Numerals and Number to Words | [converters-calculators.ts:194](src/lib/calculators/converters-calculators.ts#L194) accepts IL as 49. Check canonical numerals. [Line 152](src/lib/calculators/converters-calculators.ts#L152) only supports up to billions and returns “Billion” for one trillion. Enforce a documented integer range or implement extra groups. |
| Word Counter and Slug Converter | [math-calculators.ts:288](src/lib/calculators/math-calculators.ts#L288) counts a single emoji as two UTF-16 code units and splits words on whitespace. Define character and word semantics for Unicode. [seo-text-calculators.ts:41](src/lib/calculators/seo-text-calculators.ts#L41) drops accented letters altogether. Decide whether to preserve Unicode slugs or transliterate where possible. |
| URL Parser | [developer-tools.ts:323](src/lib/calculators/developer-tools.ts#L323) prepends https:// to bare query strings, so `x=1&y=2` yields no parameters even though the UI invites query strings. Parse bare queries before trying the full URL branch. |
| Markdown | [developer-tools.ts:362](src/lib/calculators/developer-tools.ts#L362) inserts code blocks before the bold and italic substitutions. The smoke test found Markdown inside a code fence was formatted. Parser replacement also addresses this output defect. |
| Currency | [CurrencyConverter.tsx:69](src/components/calculators/CurrencyConverter.tsx#L69) fetches live rates and has a fallback. [Line 92](src/components/calculators/CurrencyConverter.tsx#L92) can silently mix live and static rates or substitute 1. Validate the payload, use a consistent timestamped rate set, add a fetch deadline and distinguish stale results. |

### Accessibility, mobile, discoverability and maintenance

- **Accessibility.** The DOM check flagged missing accessible label associations on 34 tool pages. Axe confirmed unlabeled EMI inputs, an unnamed Unit Converter button, an EMI scroll region without keyboard access and text contrast failures on four of five sampled pages. The homepage’s white-on-green button measured 3.65:1. At 375 px, keyboard focus stayed in the homepage search input after Arrow Down, and Enter stayed on the homepage. Add shared labeled fields, named icon buttons, announced results and errors, a skip link and predictable search keyboard controls. [EMI](src/components/calculators/EmiCalculator.tsx#L49) · [Unit Converter](src/components/calculators/UnitConverter.tsx#L122) · [Homepage search](src/components/shared/HomepageSearch.tsx#L48) · [Theme tokens](src/styles/global.css#L11)
- **Mobile and dark mode.** All 119 pages fit within the tested 375 px viewport without document-level overflow. That metric does not cover clipped content inside scroll regions, physical touch targets, or Safari and Firefox. The existing dark theme is centralized in BaseLayout and global.css. Preserve the toggle and test contrast and focus in both themes. [BaseLayout.astro:65](src/layouts/BaseLayout.astro#L65)
- **Hydration.** Chrome reported React #418 on Salary Hike, Data Storage, Lorem Ipsum and JWT Secret Generator. Locale-sensitive formatting and random state initialized during render are the corresponding source paths. Use deterministic SSR formatting and initialize random content in the browser. [EducationCalculators.tsx:399](src/components/calculators/EducationCalculators.tsx#L399) · [ConvertersCalculators.tsx:513](src/components/calculators/ConvertersCalculators.tsx#L513) · [SeoTextCalculators.tsx:53](src/components/calculators/SeoTextCalculators.tsx#L53) · [DeveloperAiCalculators.tsx:250](src/components/calculators/DeveloperAiCalculators.tsx#L250)
- **SEO and broken links.** All 119 pages had a title, description and canonical. Titles were unique. The Markdown preview renders a second h1 with the sample content. The Math category toolbar links to `/math/jwt-secret-generator/`, which has no generated page. The working route is `/developer-ai/jwt-secret-generator/`. Homepage popular cards can also link to inactive tools because they omit the active filter. Validate internal links against the same registry used to generate routes. [MathCalculators.tsx:110](src/components/calculators/MathCalculators.tsx#L110) · [index.astro:40](src/pages/index.astro#L40) · [ToolLayout.astro:34](src/layouts/ToolLayout.astro#L34)
- **Catalog and admin mismatch.** The admin edits repository-backed pages through DB state, but the public pages, sitemap and search index are generated at build time. Changes require regeneration and deployment to appear publicly. Inactive tools appear in the admin list but [getToolBySlug](src/lib/data.ts#L182) filters them out in the edit route, so the admin cannot reopen one there to reactivate it. A DB-only slug without a corresponding tool component can receive a generic fallback. [Admin tool editor](src/pages/admin/tools/%5Bid%5D.astro#L15) · [Tool dispatch](src/pages/%5Bcategory%5D/%5Btool%5D.astro#L158)
- **Dead and duplicated logic.** The JWT branch in MathCalculators is unreachable through the current catalog. The AI text module still exports `parseAIChatHTML` with no callers found. The Astro starter assets lack source references. The slug lists for dispatch, fallback exclusions and in-tool menus duplicate the catalog. Retire unused code after moving route and category membership into a single verified registry. The README is still the starter template. [MathCalculators.tsx:457](src/components/calculators/MathCalculators.tsx#L457) · [seo-text-calculators.ts:150](src/lib/calculators/seo-text-calculators.ts#L150) · [README.md](README.md)
- **Performance and resilience.** Category-level React islands hydrate unrelated tool code and sometimes compute unrelated results while rendering. Working Days scales with both date span and holiday count. Synchronous text processing and PDF generation have no clear input budget or progress thresholds. BaseLayout logs analytics for every page and calculator button click. Measure bundles and interaction time before splitting heavier modules. Keep the existing lazy jsPDF import. [Tool dispatch](src/pages/%5Bcategory%5D/%5Btool%5D.astro#L118) · [datetime-calculators.ts:45](src/lib/calculators/datetime-calculators.ts#L45) · [ai-chat-exporter.ts:1014](src/lib/calculators/ai-chat-exporter.ts#L1014)

### File handling and downloads

The current catalog contains no user-file upload controls. Empty files, MIME validation, image dimensions and incoming PDF page counts become applicable when file converters are added. For pasted chat text, the local branch avoided requests to external providers. Browser fixtures downloaded `chat_transcript.json` and confirmed that accented text and emoji survived the JSON round trip. `chat_transcript.pdf` and `invoice_INV-2026-001.pdf` both had the expected PDF signature and extension. Base64 also passed a roughly 350 KB mixed UTF-8 round trip. PDF layout fidelity, Unicode glyph rendering, long invoice line items, other chat export formats and maximum-size inputs remain unverified. The chat exporter revokes its blob URL after initiating a download at [DeveloperAiCalculators.tsx:214](src/components/calculators/DeveloperAiCalculators.tsx#L214). The QR Download link at [SeoTextCalculators.tsx:401](src/components/calculators/SeoTextCalculators.tsx#L401) opens a remote image URL and has no local naming or error path.

## 3. Proposed implementation order

1. **Secure the current release.** Fix the server fetch, admin credential defaults, password randomness and Markdown output. Clarify which inputs leave the browser. Add regression fixtures for the mistakes users can see or act on.
2. **Repair outputs and standardize the UI.** Fix the empty Markup route and the calculation issues above. Build on the existing homepage search, category cards and dark theme. Use a shared accessible tool shell and an inline result/error pattern. Search and filter the full catalog, keeping existing tool URLs.
3. **Add browser-local image tools.** Start with PNG to JPG and JPG to PNG. Use browser image decoding and Canvas encoding, with explicit pixel and file-size limits, upload validation, JPEG background choice for transparent PNGs and deterministic filenames. The same interface can support resizing, compression and WebP.
4. **Choose a document conversion backend.** Treat editable PDF-to-DOCX and high-fidelity DOCX-to-PDF as separate fidelity problems. Benchmark a provider or isolated worker on scanned PDFs, tables, fonts and complex layouts before choosing. Configure limits, temporary-file deletion and transfer/retention disclosure as part of the conversion design. PDF merge/split can be evaluated for local processing. Defer PDF compression, HEIC and background removal until representative quality and performance fixtures pass.

The current build uses Node 22.12+ and `npm run build`. The optional `DATABASE_URL` controls Neon data and persistence. Admin code reads `ADMIN_PASSWORD` and `JWT_SECRET`, and `SITE_URL` sets the canonical origin. This review adds no setup or deployment requirement.

## 4. Tool-by-tool verification

**Working** means a reference fixture passed or a representative browser interaction worked. **Buggy** means a correctness, security, rendering or privacy issue was observed or identified in source. **Needs improvement** marks a specific UX or resilience concern, a product convention that needs agreement, or a tool whose output was only smoke-tested. Every row has a browser route check. Shared accessibility issues above can apply to an otherwise working tool.

### Finance & Loans

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [EMI Calculator](https://www.toolhubs.me/finance/emi-calculator/) | [EmiCalculator](src/components/calculators/EmiCalculator.tsx) | Buggy | Zero interest yields zero monthly payment. |
| [SIP Calculator](https://www.toolhubs.me/finance/sip-calculator/) | [SipCalculator](src/components/calculators/SipCalculator.tsx) | Working | 100 monthly at 0% over 1 year matched the reference. |
| [SIP Step-up Calculator](https://www.toolhubs.me/finance/sip-step-up-calculator/) | [SipCalculator](src/components/calculators/SipCalculator.tsx) | Working | 100 monthly at 0%, 10% step up, 2 years matched the reference. |
| [Lumpsum Calculator](https://www.toolhubs.me/finance/lumpsum-calculator/) | [SipCalculator](src/components/calculators/SipCalculator.tsx) | Working | 100 at 10% over 2 years matched the reference. |
| [FD Calculator](https://www.toolhubs.me/finance/fd-calculator/) | [DepositCalculator](src/components/calculators/DepositCalculator.tsx) | Working | 100 at 10% over 2 years, annually matched the reference. |
| [RD Calculator](https://www.toolhubs.me/finance/rd-calculator/) | [DepositCalculator](src/components/calculators/DepositCalculator.tsx) | Buggy | Accrual omits advertised compounding. |
| [PPF Calculator](https://www.toolhubs.me/finance/ppf-calculator/) | [PpfCalculator](src/components/calculators/PpfCalculator.tsx) | Working | 1000 a year at 0% for 15 years matched the reference. |
| [Compound Interest Calculator](https://www.toolhubs.me/finance/compound-interest-calculator/) | [DepositCalculator](src/components/calculators/DepositCalculator.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Simple Interest Calculator](https://www.toolhubs.me/finance/simple-interest-calculator/) | [DepositCalculator](src/components/calculators/DepositCalculator.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Income Tax Calculator](https://www.toolhubs.me/finance/income-tax-calculator/) | [IncomeTaxCalculator](src/components/calculators/IncomeTaxCalculator.tsx) | Buggy | Tax rules differ from the salary estimator. Year and relief coverage need verification. |
| [HRA Calculator](https://www.toolhubs.me/finance/hra-calculator/) | [HraCalculator](src/components/calculators/HraCalculator.tsx) | Working | basic 600k, HRA 240k, rent 180k, metro matched the reference. |
| [Gratuity Calculator](https://www.toolhubs.me/finance/gratuity-calculator/) | [GratuityCalculator](src/components/calculators/GratuityCalculator.tsx) | Working | 26000 salary and 5 covered years matched the reference. |
| [EPF Calculator](https://www.toolhubs.me/finance/epf-calculator/) | [EpfCalculator](src/components/calculators/EpfCalculator.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Capital Gains Tax Calculator](https://www.toolhubs.me/finance/capital-gains-tax-calculator/) | [CapitalGainsTaxCalculator](src/components/calculators/CapitalGainsTaxCalculator.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [GST Calculator](https://www.toolhubs.me/finance/gst-calculator/) | [GstCalculator](src/components/calculators/GstCalculator.tsx) | Working | reverse ₹118 including 18% GST matched the reference. |
| [Loan Eligibility Calculator](https://www.toolhubs.me/finance/loan-eligibility-calculator/) | [LoanEligibilityCalculator](src/components/calculators/LoanEligibilityCalculator.tsx) | Buggy | Zero interest produces NaN. |
| [Loan Prepayment Calculator](https://www.toolhubs.me/finance/loan-prepayment-calculator/) | [LoanPrepaymentCalculator](src/components/calculators/LoanPrepaymentCalculator.tsx) | Buggy | Zero interest divides by zero in the amortization formula. |
| [Credit Card Interest Calculator](https://www.toolhubs.me/finance/credit-card-interest-calculator/) | [CreditCardInterestCalculator](src/components/calculators/CreditCardInterestCalculator.tsx) | Buggy | A non-decreasing balance may be reported as paid off at the cap. |
| [Rent vs Buy Calculator](https://www.toolhubs.me/finance/rent-vs-buy-calculator/) | [RentVsBuyCalculator](src/components/calculators/RentVsBuyCalculator.tsx) | Buggy | Zero-rate financed purchases divide by zero. |
| [Retirement Corpus Calculator](https://www.toolhubs.me/finance/retirement-corpus-calculator/) | [RetirementCorpusCalculator](src/components/calculators/RetirementCorpusCalculator.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Inflation Calculator](https://www.toolhubs.me/finance/inflation-calculator/) | [InflationCalculator](src/components/calculators/InflationCalculator.tsx) | Working | 100 at 10% after 2 years matched the reference. |
| [Net Worth Calculator](https://www.toolhubs.me/finance/net-worth-calculator/) | [NetWorthCalculator](src/components/calculators/NetWorthCalculator.tsx) | Working | assets 100 and liability 40 matched the reference. |
| [Currency Converter](https://www.toolhubs.me/finance/currency-converter/) | [CurrencyConverter](src/components/calculators/CurrencyConverter.tsx) | Needs improvement | Mock rate response used. Live and fallback rates may be mixed. |
| [Salary/CTC to In-Hand Calculator](https://www.toolhubs.me/finance/salary-to-in-hand-calculator/) | [SalaryToInHandCalculator](src/components/calculators/SalaryToInHandCalculator.tsx) | Buggy | Uses a different new-regime slab set from the Income Tax tool. |
| [Business Loan EMI Calculator](https://www.toolhubs.me/finance/business-loan-emi-calculator/) | [BusinessLoanEmiCalculator](src/components/calculators/BusinessLoanEmiCalculator.tsx) | Buggy | Uses the same zero-rate EMI engine. |

### Health & Fitness

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [BMI Calculator](https://www.toolhubs.me/health/bmi-calculator/) | [BmiCalculator](src/components/calculators/BmiCalculator.tsx) | Working | 70kg, 175cm matched the reference. |
| [Calorie Needs (BMR/TDEE) Calculator](https://www.toolhubs.me/health/calorie-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Body Fat % Calculator](https://www.toolhubs.me/health/body-fat-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Needs improvement | Check logarithm domains and measurement constraints with independent fixtures. |
| [Ideal Weight Calculator](https://www.toolhubs.me/health/ideal-weight-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Water Intake Calculator](https://www.toolhubs.me/health/water-intake-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Working | 70 kg without exercise matched the reference. |
| [Pregnancy Due Date Calculator](https://www.toolhubs.me/health/pregnancy-due-date-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Working | 280-day estimate from January 1 matched the reference. |
| [Ovulation Calculator](https://www.toolhubs.me/health/ovulation-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Working | 28-day cycle under the displayed 14-day convention matched the reference. |
| [Age Calculator](https://www.toolhubs.me/health/age-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Working | exact birthday matched the reference. |
| [Heart Rate Zone Calculator](https://www.toolhubs.me/health/heart-rate-zone-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Macro Calculator](https://www.toolhubs.me/health/macro-calculator/) | [HealthCalculators](src/components/calculators/HealthCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |

### Education & Career

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [GPA Calculator](https://www.toolhubs.me/education/gpa-calculator/) | [GpaCalculator](src/components/calculators/GpaCalculator.tsx) | Working | three A credits and one B credit matched the reference. |
| [CGPA to Percentage Converter](https://www.toolhubs.me/education/cgpa-to-percentage-converter/) | [EducationCalculators](src/components/calculators/EducationCalculators.tsx) | Working | 8 on a 10 scale, 9.5 factor matched the reference. |
| [Percentage Calculator](https://www.toolhubs.me/education/percentage-calculator/) | [PercentageCalculator](src/components/calculators/PercentageCalculator.tsx) | Working | 15% of 200 matched the reference. |
| [Grade Calculator](https://www.toolhubs.me/education/grade-calculator/) | [EducationCalculators](src/components/calculators/EducationCalculators.tsx) | Working | 80 at weight 25 and 100 at weight 75 matched the reference. |
| [Attendance Calculator](https://www.toolhubs.me/education/attendance-percentage-calculator/) | [EducationCalculators](src/components/calculators/EducationCalculators.tsx) | Buggy | A 100% target can produce Infinity. |
| [Salary Hike Calculator](https://www.toolhubs.me/education/salary-hike-percentage-calculator/) | [EducationCalculators](src/components/calculators/EducationCalculators.tsx) | Buggy | Reference percentage passed. React hydration mismatch. |
| [Notice Period Calculator](https://www.toolhubs.me/education/notice-period-calculator/) | [EducationCalculators](src/components/calculators/EducationCalculators.tsx) | Needs improvement | January 31 + one month gives March 3. Define the month-end convention. |

### Converters

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Universal Unit Converter](https://www.toolhubs.me/converters/unit-converter/) | [UnitConverter](src/components/calculators/UnitConverter.tsx) | Working | Browser update produced 2 m = 200 cm. |
| [Time Zone Converter](https://www.toolhubs.me/converters/time-zone-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | Wrong result across a fall-back transition. |
| [Date Difference Calculator](https://www.toolhubs.me/converters/date-difference-calculator/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | DST day undercount and negative month-end breakdown. |
| [Age in Days/Weeks Converter](https://www.toolhubs.me/converters/age-in-days-calculator/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | Uses the affected date engine and mixes a UTC birthday with a current instant. |
| [Number to Words Converter](https://www.toolhubs.me/converters/number-to-words-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | One trillion produces “Billion.” |
| [Roman Numeral Converter](https://www.toolhubs.me/converters/roman-numeral-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | Noncanonical IL is accepted as 49. |
| [Data Storage Converter](https://www.toolhubs.me/converters/data-storage-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Buggy | 1 KiB = 1024 bytes passed. React hydration mismatch. |
| [Speed Converter](https://www.toolhubs.me/converters/speed-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Working | 36 km/h to m/s matched the reference. |
| [Color Converter & Contrast Checker](https://www.toolhubs.me/converters/color-converter/) | [ConvertersCalculators](src/components/calculators/ConvertersCalculators.tsx) | Working | #000 short hex on white matched the reference. |

### Math & Utility

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Percentage Increase/Decrease Calculator](https://www.toolhubs.me/math/percentage-increase-calculator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | 100 to 125 matched the reference. |
| [Ratio Calculator](https://www.toolhubs.me/math/ratio-calculator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | 10:15 matched the reference. |
| [Average Calculator](https://www.toolhubs.me/math/average-calculator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | 2,4,6 matched the reference. |
| [Standard Deviation Calculator](https://www.toolhubs.me/math/standard-deviation-calculator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | sample of 2,4,6 matched the reference. |
| [Fraction Calculator](https://www.toolhubs.me/math/fraction-calculator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | 1/2 + 1/3 matched the reference. |
| [Scientific Calculator](https://www.toolhubs.me/math/scientific-calculator/) | [ScientificCalculator](src/components/calculators/ScientificCalculator.tsx) | Buggy | Broken exp(), factorial overflow and unary precedence. |
| [Random Number Generator](https://www.toolhubs.me/math/random-number-generator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Working | unique 3 draws from [1,3] matched the reference. |
| [Password Generator](https://www.toolhubs.me/math/password-generator/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Buggy | Uses non-cryptographic randomness. |
| [Word Counter](https://www.toolhubs.me/math/word-counter/) | [MathCalculators](src/components/calculators/MathCalculators.tsx) | Needs improvement | Whitespace-only input passed. One emoji counts as two UTF-16 code units. |

### Real Estate

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Home Loan Affordability Calculator](https://www.toolhubs.me/real-estate/home-loan-affordability-calculator/) | [RealEstateCalculators](src/components/calculators/RealEstateCalculators.tsx) | Buggy | Zero interest returns zero affordability instead of the principal the payments could fund. |
| [Stamp Duty Calculator](https://www.toolhubs.me/real-estate/stamp-duty-calculator/) | [RealEstateCalculators](src/components/calculators/RealEstateCalculators.tsx) | Buggy | Custom 8% is replaced by the 5% preset. |
| [Property Tax Calculator](https://www.toolhubs.me/real-estate/property-tax-calculator/) | [RealEstateCalculators](src/components/calculators/RealEstateCalculators.tsx) | Working | 100k at 1% and a 25% rebate matched the reference. |
| [Rental Yield Calculator](https://www.toolhubs.me/real-estate/rental-yield-calculator/) | [RealEstateCalculators](src/components/calculators/RealEstateCalculators.tsx) | Working | 1200 annual rent / 20k value matched the reference. |

### Business & Freelance

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Freelance Rate Calculator](https://www.toolhubs.me/business/freelance-rate-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Invoice Generator](https://www.toolhubs.me/business/invoice-generator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Needs improvement | Default browser PDF passed. Verify multi-page and Unicode fidelity before calling export complete. |
| [Break-even Point Calculator](https://www.toolhubs.me/business/break-even-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Working | fixed 1000; sell 10; cost 6 matched the reference. |
| [Profit Margin Calculator](https://www.toolhubs.me/business/profit-margin-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Working | 80 cost and 100 selling price matched the reference. |
| [Markup Calculator](https://www.toolhubs.me/business/markup-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Buggy | No form or result area renders. |
| [ROI (Return on Investment) Calculator](https://www.toolhubs.me/business/roi-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Working | 100 to 150 at 1 year matched the reference. |
| [CAGR Calculator](https://www.toolhubs.me/business/cagr-calculator/) | [BusinessCalculators](src/components/calculators/BusinessCalculators.tsx) | Working | 100 to 121 at 2 years matched the reference. |

### Insurance

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Term Insurance Estimator](https://www.toolhubs.me/insurance/term-insurance-calculator/) | [InsuranceCalculators](src/components/calculators/InsuranceCalculators.tsx) | Needs improvement | Review estimate assumptions with representative policy fixtures. |
| [Life Insurance Coverage Calculator](https://www.toolhubs.me/insurance/life-insurance-calculator/) | [InsuranceCalculators](src/components/calculators/InsuranceCalculators.tsx) | Needs improvement | Page and controls rendered. Independent output and edge fixtures pending. |
| [Car Insurance IDV Calculator](https://www.toolhubs.me/insurance/car-insurance-idv-calculator/) | [InsuranceCalculators](src/components/calculators/InsuranceCalculators.tsx) | Working | 100000 value, one year old under displayed depreciation schedule matched the reference. |
| [Health Insurance Coverage Calculator](https://www.toolhubs.me/insurance/health-insurance-calculator/) | [InsuranceCalculators](src/components/calculators/InsuranceCalculators.tsx) | Needs improvement | Review coverage estimate assumptions and invalid inputs. |

### Crypto & Stocks

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Crypto Profit Calculator](https://www.toolhubs.me/crypto-stocks/crypto-profit-calculator/) | [CryptoStocksCalculators](src/components/calculators/CryptoStocksCalculators.tsx) | Working | two units gain 10 per unit without fees matched the reference. |
| [Stock DCA Calculator](https://www.toolhubs.me/crypto-stocks/stock-dca-calculator/) | [CryptoStocksCalculators](src/components/calculators/CryptoStocksCalculators.tsx) | Working | one stock at 10 and three at 20 matched the reference. |
| [Dividend Yield Calculator](https://www.toolhubs.me/crypto-stocks/dividend-yield-calculator/) | [CryptoStocksCalculators](src/components/calculators/CryptoStocksCalculators.tsx) | Working | 5 per share valued 100 matched the reference. |
| [P/E Ratio Calculator](https://www.toolhubs.me/crypto-stocks/pe-ratio-calculator/) | [CryptoStocksCalculators](src/components/calculators/CryptoStocksCalculators.tsx) | Working | 150 share / 10 earnings matched the reference. |

### Text & SEO

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Case Converter](https://www.toolhubs.me/seo-text/case-converter/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Working | uppercase accented input matched the reference. |
| [Text to Slug/URL Converter](https://www.toolhubs.me/seo-text/text-to-slug-converter/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Needs improvement | Café loses the accented letter entirely. Agree on Unicode/ASCII behavior. |
| [Lorem Ipsum Generator](https://www.toolhubs.me/seo-text/lorem-ipsum-generator/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Buggy | React hydration mismatch with randomly initialized text. |
| [Reading Time Calculator](https://www.toolhubs.me/seo-text/reading-time-calculator/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Working | 450 words at 225 wpm matched the reference. |
| [Meta Tag Length Checker](https://www.toolhubs.me/seo-text/meta-tag-length-checker/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Needs improvement | Review thresholds as editorial guidance and verify long and Unicode inputs. |
| [QR Code Generator](https://www.toolhubs.me/seo-text/qr-code-generator/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Buggy | Sends payload to a third party. No controlled download filename or request error UI. |
| [URL Encoder & Parameter Parser](https://www.toolhubs.me/seo-text/url-encoder-decoder/) | [SeoTextCalculators](src/components/calculators/SeoTextCalculators.tsx) | Buggy | Bare query strings fail to produce parsed parameters. |

### Date & Time

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Countdown Timer](https://www.toolhubs.me/date-time/countdown-timer/) | [DateTimeCalculators](src/components/calculators/DateTimeCalculators.tsx) | Needs improvement | Check timing across tab suspension, expiry and local timezone changes. |
| [Working Days Calculator](https://www.toolhubs.me/date-time/working-days-calculator/) | [DateTimeCalculators](src/components/calculators/DateTimeCalculators.tsx) | Buggy | One date-only holiday moved to the previous weekday in a US timezone. |
| [Time Zone Meeting Planner](https://www.toolhubs.me/date-time/timezone-meeting-planner/) | [DateTimeCalculators](src/components/calculators/DateTimeCalculators.tsx) | Buggy | Spring-forward label and hour data disagree. |

### Automobile

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Car Loan EMI Calculator](https://www.toolhubs.me/automobile/car-loan-emi-calculator/) | [AutomobileCalculators](src/components/calculators/AutomobileCalculators.tsx) | Buggy | Returns zero instead of 100 per month on a 1200 zero-interest loan. |
| [Fuel Cost Calculator](https://www.toolhubs.me/automobile/fuel-cost-calculator/) | [AutomobileCalculators](src/components/calculators/AutomobileCalculators.tsx) | Working | 200km at 20km/L, 100/L matched the reference. |
| [Car Depreciation Calculator](https://www.toolhubs.me/automobile/car-depreciation-calculator/) | [AutomobileCalculators](src/components/calculators/AutomobileCalculators.tsx) | Working | 100k at 10% after two years matched the reference. |

### Numerology & Names

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [Numerology Calculator](https://www.toolhubs.me/astrology/numerology-calculator/) | [AstrologyCalculators](src/components/calculators/AstrologyCalculators.tsx) | Working | 2000-01-01 with the displayed reduction method matched the reference. |
| [Baby Name Numerology Generator](https://www.toolhubs.me/astrology/baby-name-numerology-generator/) | [AstrologyCalculators](src/components/calculators/AstrologyCalculators.tsx) | Working | A -> 1 matched the reference. |

### Developer & AI

| Tool | React component | Status | Evidence |
| --- | --- | --- | --- |
| [AI Chat Multi-Format Exporter](https://www.toolhubs.me/developer-ai/ai-chat-to-json/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Buggy | Pasted chat JSON and PDF download passed. Share URL proxy and CSV handling need hardening. |
| [JWT Secret Generator](https://www.toolhubs.me/developer-ai/jwt-secret-generator/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Buggy | React hydration mismatch. SSR can use weak randomness. Math toolbar link is broken. |
| [JSON Formatter & Validator](https://www.toolhubs.me/developer-ai/json-formatter/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Working | valid nested JSON matched the reference. |
| [Base64 Encoder & Decoder](https://www.toolhubs.me/developer-ai/base64-encoder-decoder/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Working | UTF-8 round trip matched the reference. |
| [Hash & Checksum Generator](https://www.toolhubs.me/developer-ai/hash-generator/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Working | NIST SHA-256 reference for abc matched the reference. |
| [Markdown to HTML Live Converter](https://www.toolhubs.me/developer-ai/markdown-previewer/) | [DeveloperAiCalculators](src/components/calculators/DeveloperAiCalculators.tsx) | Buggy | Fenced text is formatted. Link attributes lack sanitization. |
