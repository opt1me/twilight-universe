---
name: add-ch-route
description: Add a new Companies House API endpoint end to end - Express proxy route in server.js plus the client call. Use when exposing a Companies House resource the app doesn't surface yet (PSC, registers, UK establishments, exemptions, etc).
---

# Add a Companies House route

Adding an endpoint touches four things. Wiring only the server route is the usual half-finished result — the data never reaches the UI.

## 1. Server route (`server.js`)

Add alongside the existing `/api/company/:companyNumber/*` routes and follow their shape exactly:

```js
app.get('/api/company/:companyNumber/<resource>', async (req, res) => {
    try {
        const { companyNumber } = req.params;
        const response = await api.get(`/company/${companyNumber}/<resource>`);
        res.json(response.data);
    } catch (error) {
        handleApiError(res, error);
    }
});
```

- Use the shared `api` axios instance — it already carries the Basic auth. Only use `docApi` for the document host (PDFs).
- Always route errors through `handleApiError`.
- **Decide whether upstream 404 means "none on record."** For `/insolvency` and `/charges` it does, and those routes return an empty collection instead of an error. If your resource behaves the same way, catch 404 explicitly and return `{ items: [] }` rather than letting it fall through.
- If the resource paginates, cap `items_per_page` at 100 (`Math.min(parseInt(items_per_page) || 100, 100)`) — that's the API maximum.

Note `/api/company/:companyNumber/psc` **already exists on the server with no client consumer.** If the request is for PSC data, skip to step 2.

## 2. Client fetch

Call the relative path (`/api/company/${companyNumber}/<resource>`) — never a hardcoded `localhost`, which breaks production. The Vite dev proxy handles `/api` in development.

If you paginate, copy the existing loop and **keep the manual delay** (`await new Promise(r => setTimeout(r, 200))`) — Companies House allows 600 requests per 5 minutes and the app has no other rate limiting.

## 3. Wire into the cache if it reads filings

The filings cache (`allFilings`) lives in `RiskDashboard` and is threaded to children as `cachedFilings`, with children reporting back via `onFilingsFetched`. **If your component consumes filings, accept both props and check the cache before fetching** — otherwise you trigger a redundant full re-fetch of every filing for the company.

If your resource is independent of filings, ignore this step.

## 4. Render it

Reuse the existing utility classes from `index.css` (`glass-panel`, `btn`, `badge-*`, `animate-fade-in`) plus inline `style={{}}` objects. Don't add a CSS framework. Follow the surrounding component structure: arrow-function const, `export default` at the bottom.

Handle the empty state explicitly — "none on record" is a normal outcome for most of these resources, not an error.

## 5. Check it

Run `/verify`, then start the app and load a company you know has data for this resource. An endpoint that returns `[]` for everything usually means a missing or invalid `COMPANIES_HOUSE_API_KEY`, not an empty register.
