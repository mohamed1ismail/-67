// server.js
// Simple Express backend to accept "Get a Quote" form submissions for a packaging/shipping company.
// - Single-file runnable Node.js script
// - Stores submissions in SQLite, saves optional attachment files, and (optionally) sends an email notification
// - Replace EMAIL_* config with real values if you want email notifications
//
// Install deps:
//   npm install express multer sqlite3 nodemailer dotenv
//
// Run:
//   node server.js
//
// Endpoint:
//   POST /api/quote
//   Form fields (multipart/form-data):
//     name (required), email (required), company, product_name, volume, message, attachment (file, optional)
//
// Response: JSON { ok: true, id: <record id> } or { ok: false, error: "..." }

require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const nodemailer = require('nodemailer');

const APP_PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'submissions.db');

// Optional email settings (set in .env). If not set, emails are skipped.
const EMAIL_HOST = process.env.EMAIL_HOST || '';
const EMAIL_PORT = process.env.EMAIL_PORT ? Number(process.env.EMAIL_PORT) : 0;
const EMAIL_USER = process.env.EMAIL_USER || '';
const EMAIL_PASS = process.env.EMAIL_PASS || '';
const EMAIL_TO = process.env.EMAIL_TO || ''; // where notifications are sent

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Multer config (store files on disk with safe filenames)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    // safe timestamped filename
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext).replace(/[^a-z0-9_\-]/gi, '_').toLowerCase();
    cb(null, `${Date.now()}_${name}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max per file
});

// Init SQLite DB
const db = new sqlite3.Database(DB_PATH);
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT,
    company TEXT,
    product_name TEXT,
    volume TEXT,
    message TEXT,
    attachment_path TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  
  db.run(`CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id TEXT UNIQUE,
    service TEXT,
    amount REAL,
    currency TEXT,
    payment_method TEXT,
    payment_status TEXT,
    customer_name TEXT,
    customer_email TEXT,
    payment_details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// Nodemailer transporter (only created if email config present)
let transporter = null;
if (EMAIL_HOST && EMAIL_PORT && EMAIL_USER && EMAIL_PASS && EMAIL_TO) {
  transporter = nodemailer.createTransporter({
    host: EMAIL_HOST,
    port: EMAIL_PORT,
    secure: EMAIL_PORT === 465, // true for 465, false for other ports
    auth: { user: EMAIL_USER, pass: EMAIL_PASS }
  });
  // optional verify
  transporter.verify().catch(err => {
    console.warn('Warning: email transporter verification failed:', err.message || err);
    transporter = null;
  });
}

const app = express();

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Parse JSON bodies
app.use(express.json());

// small helper to parse form fields safely
function sanitizeString(v) {
  if (typeof v !== 'string') return null;
  return v.trim().slice(0, 2000);
}

// Accept form with optional file named "attachment"
app.post('/api/quote', upload.single('attachment'), async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    const email = sanitizeString(req.body.email);
    const company = sanitizeString(req.body.company) || null;
    const product_name = sanitizeString(req.body.product_name) || null;
    const volume = sanitizeString(req.body.volume) || null;
    const message = sanitizeString(req.body.message) || null;
    const file = req.file || null;

    // Basic validation
    if (!name || !email) {
      // cleanup uploaded file if any
      if (file && file.path) fs.unlink(file.path, () => {});
      return res.status(400).json({ ok: false, error: 'name and email are required' });
    }

    // Save to DB
    const insertStmt = `INSERT INTO quotes (name, email, company, product_name, volume, message, attachment_path)
                        VALUES (?, ?, ?, ?, ?, ?, ?)`;
    db.run(insertStmt, [name, email, company, product_name, volume, message, file ? file.path : null], function (err) {
      if (err) {
        console.error('DB insert error:', err);
        if (file && file.path) fs.unlink(file.path, () => {});
        return res.status(500).json({ ok: false, error: 'database error' });
      }

      const recordId = this.lastID;

      // Optionally send email notification (non-blocking)
      if (transporter) {
        const mailOptions = {
          from: `"Website Quotes" <${EMAIL_USER}>`,
          to: EMAIL_TO,
          subject: `New Quote Request (#${recordId})`,
          text:
`New quote request received:

ID: ${recordId}
Name: ${name}
Email: ${email}
Company: ${company || '-'}
Product: ${product_name || '-'}
Estimated volume: ${volume || '-'}
Message: ${message || '-'}

Attachment: ${file ? file.filename : 'none'}
`,
          attachments: file ? [{ filename: file.originalname, path: file.path }] : []
        };
        transporter.sendMail(mailOptions).catch(err => {
          console.warn('Failed to send notification email:', err && err.message ? err.message : err);
        });
      }

      // Respond success
      return res.json({ ok: true, id: recordId });
    });

  } catch (ex) {
    console.error('Server error:', ex);
    // cleanup file if any
    if (req.file && req.file.path) fs.unlink(req.file.path, () => {});
    return res.status(500).json({ ok: false, error: 'internal error' });
  }
});

// Payment processing endpoint
app.post('/api/payment', async (req, res) => {
  try {
    const {
      service,
      amount,
      currency,
      paymentMethod,
      cardName,
      cardEmail,
      cardNumber,
      expiryDate,
      cvv,
      paypalOrderId,
      paypalPayerId,
      customerName,
      customerEmail
    } = req.body;

    // Basic validation
    if (!service || !amount || !paymentMethod) {
      return res.status(400).json({ ok: false, error: 'Missing required payment information' });
    }

    // Generate transaction ID
    const transactionId = 'TXN_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);

    // In a real application, you would integrate with actual payment processors here
    // For demonstration, we'll simulate payment processing

    let paymentStatus = 'pending';
    let paymentDetails = {};

    if (paymentMethod === 'visa') {
      // Simulate Visa payment processing
      // In production, integrate with Stripe, Square, or similar
      if (!cardName || !cardEmail || !cardNumber || !expiryDate || !cvv) {
        return res.status(400).json({ ok: false, error: 'Missing card information' });
      }

      // Basic card validation (in production, use proper validation libraries)
      if (cardNumber.length < 13 || cardNumber.length > 19) {
        return res.status(400).json({ ok: false, error: 'Invalid card number' });
      }

      paymentDetails = {
        cardLastFour: cardNumber.slice(-4),
        cardHolderName: cardName,
        expiryDate: expiryDate
      };
      paymentStatus = 'completed'; // Simulate successful payment
    } else if (paymentMethod === 'paypal') {
      // PayPal payment processing
      if (!paypalOrderId || !customerName || !customerEmail) {
        return res.status(400).json({ ok: false, error: 'Missing PayPal information' });
      }

      paymentDetails = {
        paypalOrderId: paypalOrderId,
        paypalPayerId: paypalPayerId
      };
      paymentStatus = 'completed'; // PayPal already processed
    }

    // Save payment to database
    const insertStmt = `INSERT INTO payments (
      transaction_id, service, amount, currency, payment_method, payment_status,
      customer_name, customer_email, payment_details, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`;

    db.run(insertStmt, [
      transactionId,
      service,
      amount,
      currency,
      paymentMethod,
      paymentStatus,
      customerName || cardName,
      customerEmail || cardEmail,
      JSON.stringify(paymentDetails)
    ], function (err) {
      if (err) {
        console.error('Payment DB insert error:', err);
        return res.status(500).json({ ok: false, error: 'Database error' });
      }

      // Send email notification if configured
      if (transporter) {
        const mailOptions = {
          from: `"Payment System" <${EMAIL_USER}>`,
          to: EMAIL_TO,
          subject: `New Payment Received - ${transactionId}`,
          text: `
New payment received:

Transaction ID: ${transactionId}
Service: ${service}
Amount: ${amount} ${currency}
Payment Method: ${paymentMethod}
Customer: ${customerName || cardName}
Email: ${customerEmail || cardEmail}
Status: ${paymentStatus}

Payment Details: ${JSON.stringify(paymentDetails, null, 2)}
`
        };
        transporter.sendMail(mailOptions).catch(err => {
          console.warn('Failed to send payment notification email:', err.message);
        });
      }

      res.json({
        ok: true,
        transactionId: transactionId,
        status: paymentStatus,
        message: 'Payment processed successfully'
      });
    });

  } catch (ex) {
    console.error('Payment processing error:', ex);
    return res.status(500).json({ ok: false, error: 'Payment processing failed' });
  }
});

// Simple health and listing endpoint (for admin use)
app.get('/admin/quotes', (req, res) => {
  // NOTE: In production protect this with authentication!
  db.all('SELECT id, name, email, company, product_name, volume, message, attachment_path, created_at FROM quotes ORDER BY created_at DESC LIMIT 200', [], (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: 'db error' });
    res.json({ ok: true, count: rows.length, rows });
  });
});

// Admin endpoint to view payments
app.get('/admin/payments', (req, res) => {
  // NOTE: In production protect this with authentication!
  db.all('SELECT * FROM payments ORDER BY created_at DESC LIMIT 200', [], (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: 'db error' });
    res.json({ ok: true, count: rows.length, payments: rows });
  });
});

// Serve uploaded files (unsafe for production — replace with authenticated static serving or S3)
app.use('/uploads', express.static(UPLOAD_DIR));

// Basic root route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start
app.listen(APP_PORT, () => {
  console.log(`Server listening on port ${APP_PORT}`);
  console.log(`Uploads: ${UPLOAD_DIR}`);
  console.log(`DB: ${DB_PATH}`);
});
