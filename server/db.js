// تخزين بسيط في ملف JSON — مفيهوش أي تجميع كود (native build)، شغال فوراً
// على أي جهاز (ويندوز / ماك / لينكس) من غير أي أدوات إضافية.
const fs = require('fs');
const path = require('path');

const DATA_PATH = process.env.DATA_PATH || path.join(__dirname, 'data.json');

function loadData() {
  if (!fs.existsSync(DATA_PATH)) {
    return { customers: {}, services: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
  } catch (e) {
    console.error('⚠️ ملف البيانات تالف، بابدأ بقاعدة بيانات فاضية:', e.message);
    return { customers: {}, services: {} };
  }
}

function saveData(data) {
  // كتابة عبر ملف مؤقت لتقليل احتمال تلف البيانات لو حصل قطع فجأة
  const tmp = DATA_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, DATA_PATH);
}

let data = loadData();

function serviceCount(customerId) {
  return Object.values(data.services).filter(s => s.customer_id === customerId).length;
}

module.exports = {
  // ---------- customers ----------
  listCustomers(query) {
    let list = Object.values(data.customers);
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.mobile || '').includes(query)
      );
    }
    return list
      .map(c => ({ ...c, service_count: serviceCount(c.id) }))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  getCustomer(id) {
    const c = data.customers[id];
    if (!c) return null;
    const services = Object.values(data.services)
      .filter(s => s.customer_id === id)
      .sort((a, b) => new Date(b.date) - new Date(a.date) || new Date(b.created_at) - new Date(a.created_at));
    return { ...c, services };
  },

  createCustomer(c) {
    data.customers[c.id] = c;
    saveData(data);
    return c;
  },

  updateCustomer(id, fields) {
    const existing = data.customers[id];
    if (!existing) return null;
    data.customers[id] = { ...existing, ...fields };
    saveData(data);
    return data.customers[id];
  },

  deleteCustomer(id) {
    if (!data.customers[id]) return false;
    delete data.customers[id];
    Object.keys(data.services).forEach(sid => {
      if (data.services[sid].customer_id === id) delete data.services[sid];
    });
    saveData(data);
    return true;
  },

  // ---------- services ----------
  addService(service) {
    data.services[service.id] = service;
    saveData(data);
    return service;
  },

  deleteService(id) {
    if (!data.services[id]) return false;
    delete data.services[id];
    saveData(data);
    return true;
  },

  customerExists(id) {
    return !!data.customers[id];
  }
};
