const express = require('express');
const userRoutes = require('./routes/userRoutes');
const adminRoutes = require('./routes/adminRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');

require('dotenv').config();

// Database Connection
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// CORS Configuration
const corsOptions = {
  origin(origin, callback) {
    const allowed = [
      process.env.FRONTEND_URL,
      'http://localhost:3000',
      'http://localhost:8080',
      'http://127.0.0.1:3000',
    ].filter(Boolean);

    if (
      !origin ||
      allowed.includes(origin) ||
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};
app.use(cors(corsOptions));

// Middleware
// Konfigurasi CSP
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          'https://cdn.jsdelivr.net',
          "'sha256-CKrS9iGlM2wpO8Hc1jwBzALK4aP6OcdVdPgo9yDXMXA='",
          'https://app.sandbox.midtrans.com',
          "'unsafe-inline'",
          "'unsafe-eval'",
        ],
        styleSrc: [
          "'self'",
          'https://cdn.jsdelivr.net',
          'https://cdnjs.cloudflare.com',
          "'unsafe-inline'",
        ],
        fontSrc: [
          "'self'",
          'https://cdnjs.cloudflare.com',
          'https://cdn.jsdelivr.net',
          'data:',
        ],
        imgSrc: ["'self'", 'data:', 'https://*.supabase.co', 'https://*.imgur.com'],
        connectSrc: [
          "'self'",
          'http://localhost:3000',
          'https://*.supabase.co',
          'https://api.sandbox.midtrans.com',
          'https://app.sandbox.midtrans.com',
          'https://api.midtrans.com',
          'https://app.midtrans.com',
        ],
        frameSrc: [
          'https://app.sandbox.midtrans.com',
          'https://app.midtrans.com',
        ],
      },
    },
  })
);

app.use(express.static(path.join(__dirname, 'public')));

app.use(
  '/css',
  express.static(
    path.join(__dirname, 'node_modules/@fortawesome/fontawesome-free/css')
  )
);
app.use(
  '/webfonts',
  express.static(
    path.join(__dirname, 'node_modules/@fortawesome/fontawesome-free/webfonts')
  )
);

app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/transactions', transactionRoutes);

// Static files
app.use('/admin', express.static(path.join(__dirname, 'public/admin')));
app.use(
  '/admin/css',
  express.static(path.join(__dirname, 'public/admin/css'), {
    setHeaders: (res) => {
      res.set('Content-Type', 'text/css');
    },
  })
);
// Konfigurasi khusus untuk folder user
// Konfigurasi static files
app.use(
  '/user/css',
  express.static(path.join(__dirname, 'public/user/css'), {
    setHeaders: (res) => {
      res.set('Content-Type', 'text/css');
    },
  })
);

app.use(
  '/user/js',
  express.static(path.join(__dirname, 'public/user/js'), {
    setHeaders: (res) => {
      res.set('Content-Type', 'application/javascript');
    },
  })
);
// Konfigurasi static files
app.use(
  '/user/partials',
  express.static(path.join(__dirname, 'public/user/partials'), {
    setHeaders: (res) => {
      res.set('Content-Type', 'text/html');
    },
  })
);
// Konfigurasi static files user html
app.use(
  '/user/html',
  express.static(path.join(__dirname, 'public/user/html'), {
    setHeaders: (res) => {
      res.set('Content-Type', 'text/html');
    },
  })
);
// static for images
app.use(
  '/user/images',
  express.static(path.join(__dirname, 'public/user/images'))
);

// Admin Pages
app.get('/admin/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin/login.html'));
});

app.get('/admin/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin/dashboard.html'));
});
// routes untuk transaction
app.get('/admin/transactions', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin/transactions.html'));
});

app.use(
  '/user/images',
  express.static(path.join(__dirname, 'public/user/images'))
);

// User Pages
// Di server.js tambahkan route untuk transaction page
app.get('/transactions', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/transactions.html'));
});
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/register.html'));
});

app.get('/profile', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/profile.html'));
});

app.get('/cart', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/cart.html'));
});

app.get('/product-detail.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/product-detail.html'));
});

// Products Route
app.get('/products', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/user/html/products.html'));
});

// Halaman utama: aplikasi tidak punya landing page, arahkan ke katalog produk.
app.get('/', (req, res) => res.redirect('/products'));
app.get('/index.html', (req, res) => res.redirect('/products'));

// Health check — dipakai cron GitHub Actions agar Supabase tidak pause karena idle
app.get('/api/health', async (req, res) => {
  try {
    const db = require('./config/db');
    await db.query('SELECT 1');
    res.json({ status: 'ok', db: 'up', time: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ status: 'degraded', db: 'down', error: error.message });
  }
});

// Vercel: ekspor app sebagai serverless function.
// Standalone (`node server.js`) tetap menjalankan listen.
module.exports = app;

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(
      `panel available at: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`
    );
  });
}
