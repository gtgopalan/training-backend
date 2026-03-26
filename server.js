const express = require('express');
const cors    = require('cors');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── ALLOWED ORIGINS ──────────────────────────────────────────────────────────
// Add your Netlify URL (and custom domain once set up)
const ALLOWED_ORIGINS = [
  process.env.FRONTEND_URL,         // e.g. https://your-site.netlify.app
  process.env.CUSTOM_DOMAIN,        // e.g. https://yourdomain.com
  'http://localhost:3000',          // local dev
  'http://localhost:5500',          // Live Server / VS Code
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g. same-origin, Postman)
    if (!origin) return cb(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  methods: ['POST', 'GET', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '10kb' }));

// ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── SUBSCRIBE ────────────────────────────────────────────────────────────────
app.post('/subscribe', async (req, res) => {
  const { name, email } = req.body;

  // Basic validation
  if (!name || typeof name !== 'string' || name.trim().length < 1) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  const payload = {
    name:       name.trim(),
    email:      email.trim().toLowerCase(),
    subscribed: new Date().toISOString(),
    source:     'landing-page',
  };

  // Forward to Zapier webhook
  const zapierUrl = process.env.ZAPIER_WEBHOOK_URL;
  if (!zapierUrl) {
    console.error('ZAPIER_WEBHOOK_URL not set');
    return res.status(500).json({ error: 'Server misconfiguration' });
  }

  try {
    const zapRes = await fetch(zapierUrl, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    if (!zapRes.ok) {
      throw new Error(`Zapier responded with ${zapRes.status}`);
    }

    console.log(`New subscriber: ${payload.email}`);
    return res.json({ success: true, message: 'Subscribed!' });

  } catch (err) {
    console.error('Zapier webhook error:', err.message);
    return res.status(502).json({ error: 'Failed to complete signup. Please try again.' });
  }
});

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email));
}

// ─── CATCH-ALL ────────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`Training API listening on port ${PORT}`);
});
