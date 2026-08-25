const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.COMPANIES_HOUSE_API_KEY;
const BASE_URL = 'https://api.company-information.service.gov.uk';

app.use(cors());
app.use(express.json());

// Serve static files from the React app
app.use(express.static(path.join(__dirname, 'client/dist')));

const api = axios.create({
  baseURL: BASE_URL,
  auth: {
    username: API_KEY,
    password: '',
  },
});

// Helper to handle API errors
const handleApiError = (res, error) => {
  if (error.response) {
    console.error('API Error:', error.response.status, error.response.data);
    res.status(error.response.status).json(error.response.data);
  } else if (error.request) {
    console.error('No response received:', error.request);
    res.status(503).json({ error: 'No response from Companies House API' });
  } else {
    console.error('Request setup error:', error.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

// Paging shared by the list endpoints. 100 is the Companies House maximum, the
// same cap the filing-history route applies.
const listPaging = (query, fallback = 100) => ({
  items_per_page: Math.min(parseInt(query.items_per_page) || fallback, 100),
  start_index: parseInt(query.start_index) || 0,
});

// Search defaults to 20 rather than 100: the results table shows more than the
// 10 this used to hardcode, and screening resolution needs several candidates
// per line to judge an ambiguous match, but neither wants a full 100 every time.
const searchPaging = (query) => listPaging(query, 20);

// Search Companies
app.get('/api/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({ error: 'Query parameter "q" is required' });
    }
    const response = await api.get(`/search/companies`, {
      params: { q, ...searchPaging(req.query) },
    });
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Get Company Profile
app.get('/api/company/:companyNumber', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    const response = await api.get(`/company/${companyNumber}`);
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Get Company Officers
app.get('/api/company/:companyNumber/officers', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    // Without paging the API returns its default 35, and a company with 74
    // officers silently loses half of them -- which also skews the risk score's
    // turnover factor.
    const response = await api.get(`/company/${companyNumber}/officers`, {
      params: listPaging(req.query),
    });
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Get PSCs
app.get('/api/company/:companyNumber/psc', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    const response = await api.get(`/company/${companyNumber}/persons-with-significant-control`);
    res.json(response.data);
  } catch (error) {
    // Same convention as insolvency and charges: Companies House reports "no PSC
    // on record" as a 404, which is common and is not an error. Return the empty
    // envelope so the Ownership tab renders a clean empty state.
    if (error.response && error.response.status === 404) {
      return res.json({ items: [], active_count: 0, ceased_count: 0, total_results: 0 });
    }
    handleApiError(res, error);
  }
});

// Get Insolvency
app.get('/api/company/:companyNumber/insolvency', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    const response = await api.get(`/company/${companyNumber}/insolvency`);
    res.json(response.data);
  } catch (error) {
    // 404 often means no insolvency history, which is good
    if (error.response && error.response.status === 404) {
      return res.json({ cases: [] }); // Return empty list instead of error
    }
    handleApiError(res, error);
  }
});

// Get Officer Appointments
app.get('/api/officer/:officerId/appointments', async (req, res) => {
  try {
    const { officerId } = req.params;
    const response = await api.get(`/officers/${officerId}/appointments`, {
      params: listPaging(req.query),
    });
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Search Officers
app.get('/api/search/officers', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.status(400).json({ error: 'Query parameter "q" is required' });
    const response = await api.get(`/search/officers`, {
      params: { q, ...searchPaging(req.query) },
    });
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Get Charges
app.get('/api/company/:companyNumber/charges', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    const response = await api.get(`/company/${companyNumber}/charges`);
    res.json(response.data);
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return res.json({ items: [] });
    }
    handleApiError(res, error);
  }
});

// Get Filing History
// Get Filing History (Pagination Helper)
// Get Filing History
app.get('/api/company/:companyNumber/filing-history', async (req, res) => {
  try {
    const { companyNumber } = req.params;
    const { category, start_index, items_per_page } = req.query;

    // API limit is 100. We proxy whatever the client asks, but cap at 100 to avoid API errors.
    const limit = Math.min(parseInt(items_per_page) || 100, 100);
    const startIndex = parseInt(start_index) || 0;

    const params = { items_per_page: limit, start_index: startIndex };
    if (category) params.category = category;

    const response = await api.get(`/company/${companyNumber}/filing-history`, { params });
    res.json(response.data);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Document API Instance
const docApi = axios.create({
  baseURL: 'https://document-api.company-information.service.gov.uk',
  auth: { username: API_KEY, password: '' },
});

// Download Document
app.get('/api/document/:documentId/content', async (req, res) => {
  try {
    const { documentId } = req.params;
    // Fetch metadata first to get the content link?
    // Actually, usually we can just hit /document/{id}/content.
    // But the document metadata URL in filing history is full URL.
    // We'll assume the client passes the ID extracted from that URL.

    const response = await docApi.get(`/document/${documentId}/content`, {
      responseType: 'stream',
      headers: { Accept: 'application/pdf,application/json' },
    });

    res.set('Content-Type', response.headers['content-type']);
    response.data.pipe(res);
  } catch (error) {
    console.error('Document fetch error:', error.message);
    if (error.response) res.status(error.response.status).send(error.response.statusText);
    else res.status(500).send('Failed to fetch document');
  }
});

// The "catchall" handler: for any request that doesn't
// match one above, send back React's index.html file.
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
