// Entry point Vercel Function (catch-all).
// File-system routing: /api/* masuk ke function ini dengan path asli tetap utuh,
// sehingga router Express (/api/users, /api/products, ...) bekerja apa adanya.
const app = require('../server');

module.exports = app;
