---
name: verify
description: Run the full pre-deploy check for this repo - format, lint, tests, server syntax, and a production build. Use before deploying to Render, before committing a non-trivial change, or whenever asked to verify/check that everything still works.
---

# Verify

There is no CI on this repo, so this is the only gate before Render picks up a change. Run every step, in this order. **Report actual output — never claim a step passed without showing it did.**

## Steps

1. **Format check** (root)

   ```
   npm run format:check
   ```

   If it fails, run `npm run format` and re-check. Formatting failures are never a reason to stop.

2. **Lint** (client only — there is no lint at the root)

   ```
   cd client && npm run lint
   ```

   Remember `no-unused-vars` is configured with `varsIgnorePattern: '^[A-Z_]'`, so an unused capitalized import is intentional, not a finding.

3. **Server syntax** — `server.js` is not covered by ESLint, so parse it directly:

   ```
   node --check server.js
   ```

4. **Tests** (root delegates to client/Vitest)

   ```
   npm test
   ```

5. **Production build** — this is what Render runs, and it catches import errors the dev server tolerates:
   ```
   npm run build
   ```

## Then

- If everything passed, say so plainly and list what ran.
- If anything failed, stop and report the failing step with its real output. Do not "fix" a failure by deleting or skipping the test.
- A passing build does **not** mean the app works — there are no integration tests. For UI or API changes, also start it (`npm start`) and check the affected screen at `localhost:3000` before calling it done.
