# steel.fyi Anonymiser

Public, free, browser-only tool to anonymise or pseudonymise files. Planned home: https://anonymise.steel.fyi

## Why it keeps nothing
- Static files only (`public/`). No server code, no functions, no analytics.
- CSP `connect-src 'none'` (in `_headers` and a meta tag) blocks every network request after load.
- No cookies, localStorage, sessionStorage or IndexedDB. State lives in the tab's memory; "Clear everything" reloads the page.
- All libraries and fonts are self-hosted in `public/vendor` and `public/fonts`.
- Cloudflare Pages still sees normal page requests (IP, user agent) like any host. Do NOT turn on Cloudflare Web Analytics for this project, or the privacy text becomes untrue.

## Files
- `public/js/engine.js` detection, pseudonyms, leak re-scan (pure JS, runs in Node for tests)
- `public/js/formats.js` readers/writers: docx, xlsx, pptx, odt/ods/odp, pdf (text out), eml, html, txt/csv/md/json
- `public/js/zip.js` zip read/write with the browser's CompressionStream
- `public/js/app.js` page logic
- `public/js/words.js` SCOWL English word list (for the "unknown capitalised word" safety net)
- `public/vendor` pdf.js 6.5.438 (Apache-2.0), compromise 14.22.0 (MIT)

## Lessons built in (from the old redact.py / DSAR tool)
The old tool only replaced names from a hand-made list and only caught emails by pattern; it ignored Word headers,
comments, tracked changes and file properties, so names leaked. This version:
1. finds names itself (NLP + greetings/sign-offs/labels/titles/company suffixes/email addresses + unknown-word net + spreadsheet column headers),
2. spreads each name to every variant (first, last, possessive, initial+surname, ALL CAPS, first.last usernames, accents),
3. reads hidden parts (headers, footers, comments + authors, tracked deletions, properties, sheet names, pivot caches, link targets, alt text, thumbnails),
4. re-scans its own output from scratch and lists anything left.

## Test
```
cp public/vendor/compromise.js tests/compromise.cjs
python3 -I tests/make_fixtures.py tests/fixtures
node tests/run.mjs tests/fixtures "$TMPDIR/anon-out" pseudonym   # also: label, redact
```
`run.mjs` greps every byte of every output for the planted fake values. Expect `TOTAL planted values left: 0`.

## Deploy (live since 21 Dec 2026)

- Cloudflare Pages project `steel-fyi-anonymise`, **Direct Upload**.
- Domains: anonymise.steel.fyi (main) and anonymize.steel.fyi, both CNAME to steel-fyi-anonymise.pages.dev in Wix DNS. `js/host.js` sends anonymize and *.pages.dev to anonymise.steel.fyi.
- steel.fyi menu: SERVICES > "Free Document Anonymiser" links here.
- Never turn on Cloudflare Web Analytics: the privacy text says it is off.

To release a change:
1. Bump `?v=` in index.html and every import: `sed -i '' 's/v=20261221e/v=NEWVERSION/g' public/index.html public/js/*.js` (current: 20261221d).
2. Run `node tests/run.mjs tests/fixtures "$TMPDIR/out" label` and check "TOTAL planted values left: 0".
3. `cd public && zip -qr -X ../dist/anonymise-site.zip . -x '.*'`
4. Cloudflare > Workers & Pages > steel-fyi-anonymise > Create deployment > upload the zip.
5. Commit and push to github.com/danieldamnsteel/steel-fyi-anonymise.
