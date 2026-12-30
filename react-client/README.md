# h1b1.work

The React/Vite app serves the Singapore H-1B1 employer explorer at `/` and prerenders the explorer, public employer profiles and the guide at `/how`. Both follow the system theme and use the compact skyline.

Start the database and GraphQL service using the [root setup instructions](../README.md). In this directory run `npm install`, then `npm run dev` and open http://localhost:3000. Run `npm test` for explorer model checks and `npm run build` for TypeScript, Vite and guide prerendering.

## Data contract

Deploy the API before the client. Verify `GET /explorer/v1.json` returns JSON with a records array and coverage object. Development uses http://localhost:4000/explorer/v1.json and production uses https://graphql.h1b1.work/explorer/v1.json. Set `VITE_EXPLORER_URL` at build time for another environment. A local preview of a production build uses the production URL unless overridden.

The API returns a bounded snapshot ordered by descending receipt date and case number. The browser calculates decision FY, annualizes wages and groups matching cases by exact employer name. CSV exports include every filtered row in the active view and sort order. URLs preserve committed searches, filters and pagination through guide navigation. The optional `VITE_CLARITY_PROJECT_ID` still controls analytics.

See [the data plan](../docs/explorer-data-plan.md) for worksite provenance, salary review rules, logo mappings and the release replay procedure. Apply the release migration and replay existing quarters before deploying the updated client. GraphQL clients should handle nullable decisionDate and fullTimePosition values.

## Static pages and release updates

A production build reads the same public explorer endpoint as the app. For a local production preview, run `VITE_EXPLORER_URL=http://localhost:4000/explorer/v1.json npm run build`, then `npm run preview -- --host 127.0.0.1 --port 4393`. For offline generation set `EXPLORER_FILE` to a saved copy of that JSON. It supplies the build only. Interactive search still uses the configured API.

The build writes the first 20 employers, the guide, profiles for exact filing names with 10 or more filings, and the matching sitemap. The first three profile links supply the guide examples. Profile names use reviewed brand labels in the guide when available. A missing snapshot, empty dataset or duplicate profile slug stops publication. Keep the last successful build until this is resolved. The build checks all page canonicals, structured data, employer links and preview image dimensions. Publish only `dist/`. The review date in the guide is editorial and should change only after reviewing the text.

The SG container serves the initial build immediately. With `REFRESH_API_ORIGIN` set to the trusted GraphQL service origin, it checks the committed import timestamp and quarter count on startup and every two minutes. Unchanged checks skip the snapshot and renderer. A changed import triggers regeneration when the API snapshot matches the checkpoint. The worker checks the pages and rechecks coverage before switching the Nginx root atomically. Failure leaves the previous generation online and the next check retries. A recreated container catches up from its bundled snapshot. The renderer and checkpoints stay outside the public root.

Run `node --test scripts/check-refresh.mjs` after building to exercise a synthetic import, stale cache, failed generation, recovery and removal of obsolete profiles. Use the Nginx config with the Docker layout. Other static hosts can publish `dist/` and use the optional importer HTTPS hook `SITE_REBUILD_HOOK` instead. Keep it unset on SG. Code releases and manual organization changes still need a new web image.

After the first public deploy, use the HTML tag option in Google Search Console for `https://h1b1.work/`, then submit `sitemap.xml`. Inspect the root, the guide and a sample employer URL. Compare organic clicks, impressions and click-through rates for those groups after indexing, separating branded searches from employer and visa questions.

## Social previews

The checked-in 1200 × 630 PNGs use the site font and skyline. To regenerate them from this directory with Playwright and Chromium installed, run the following commands. The normal site build needs neither dependency.

```sh
npx playwright screenshot --viewport-size=1200,630 --wait-for-selector='body[data-ready]' "file://$PWD/scripts/social.html" public/social-card.png
npx playwright screenshot --viewport-size=1200,630 --wait-for-selector='body[data-ready]' "file://$PWD/scripts/social.html#guide" public/guide-card.png
```

When replacing artwork, update the image version in both HTML files and the page verifier so fresh crawls request a new URL.
