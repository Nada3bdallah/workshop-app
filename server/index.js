const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

const uid = () => crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();

// ---------- API: customers ----------

// GET /api/customers?q=search  -> list + search + service count
app.get('/api/customers', (req, res) => {
  const q = (req.query.q || '').trim();
  res.json(db.listCustomers(q));
});

// POST /api/customers -> create
app.post('/api/customers', (req, res) => {
  const { name, mobile, machine_type, notes } = req.body || {};
  if (!name || !mobile) {
    return res.status(400).json({ error: 'الاسم والموبايل مطلوبين' });
  }
  const customer = {
    id: uid(),
    name: String(name).trim(),
    mobile: String(mobile).trim(),
    machine_type: (machine_type || '').trim(),
    notes: (notes || '').trim(),
    created_at: now()
  };
  db.createCustomer(customer);
  res.status(201).json(customer);
});

// GET /api/customers/:id -> single customer + service history
app.get('/api/customers/:id', (req, res) => {
  const customer = db.getCustomer(req.params.id);
  if (!customer) return res.status(404).json({ error: 'العميل غير موجود' });
  res.json(customer);
});

// PUT /api/customers/:id -> update basic info
app.put('/api/customers/:id', (req, res) => {
  const { name, mobile, machine_type, notes } = req.body || {};
  const updated = db.updateCustomer(req.params.id, { name, mobile, machine_type, notes });
  if (!updated) return res.status(404).json({ error: 'العميل غير موجود' });
  res.json(updated);
});

// DELETE /api/customers/:id
app.delete('/api/customers/:id', (req, res) => {
  const ok = db.deleteCustomer(req.params.id);
  if (!ok) return res.status(404).json({ error: 'العميل غير موجود' });
  res.json({ ok: true });
});

// ---------- API: services ----------

// POST /api/customers/:id/services -> add a maintenance record
app.post('/api/customers/:id/services', (req, res) => {
  if (!db.customerExists(req.params.id)) {
    return res.status(404).json({ error: 'العميل غير موجود' });
  }
  const { date, description, notes, cost } = req.body || {};
  if (!description) return res.status(400).json({ error: 'وصف الصيانة مطلوب' });
  const service = {
    id: uid(),
    customer_id: req.params.id,
    date: date || now().slice(0, 10),
    description: String(description).trim(),
    notes: (notes || '').trim(),
    cost: cost ? Number(cost) : null,
    created_at: now()
  };
  db.addService(service);
  res.status(201).json(service);
});

// DELETE /api/services/:id
app.delete('/api/services/:id', (req, res) => {
  const ok = db.deleteService(req.params.id);
  if (!ok) return res.status(404).json({ error: 'السجل غير موجود' });
  res.json({ ok: true });
});

// ---------- static frontend ----------
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ السيرفر شغال على http://localhost:${PORT}`);
});
