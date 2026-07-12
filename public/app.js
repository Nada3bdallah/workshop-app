const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
let toastTimer;

function toast(msg){
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toastEl.classList.remove('show'), 2200);
}
function esc(s){ return (s||'').toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function fmtDate(d){
  try{ return new Date(d).toLocaleDateString('ar-EG', {year:'numeric',month:'short',day:'numeric'}); }
  catch(e){ return d; }
}

// ---------- API helper ----------
async function api(path, opts = {}){
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  if(!res.ok){
    const body = await res.json().catch(()=>({error:'حصل خطأ'}));
    throw new Error(body.error || 'حصل خطأ');
  }
  return res.status === 204 ? null : res.json();
}

// ---------- routing ----------
function route(){
  const h = location.hash;
  if(h.startsWith('#/customer/')) return {view:'customer', id: h.replace('#/customer/','')};
  return {view:'dashboard'};
}
window.addEventListener('hashchange', render);

async function render(){
  const r = route();
  if(r.view === 'dashboard') return renderDashboard();
  return renderCustomer(r.id);
}

function header(){
  return `
  <div class="topbar">
    <div class="brand">
      <div class="mark">🏍️</div>
      <div>
        <h1>سجل الورشة</h1>
        <span>إدارة العملاء والصيانة</span>
      </div>
    </div>
    <button class="btn btn-primary" onclick="openNewCustomer()">+ عميل جديد</button>
  </div>`;
}

// ---------- dashboard ----------
async function renderDashboard(){
  app.innerHTML = header() + `<div class="loading">جاري تحميل العملاء...</div>`;
  let customers = [];
  try{
    customers = await api('/customers');
  }catch(e){
    app.innerHTML = header() + `<div class="empty"><h3>مش قادر أوصل للسيرفر</h3><p>${esc(e.message)}</p></div>`;
    return;
  }
  drawDashboard(customers);
}

function drawDashboard(list){
  app.innerHTML = header() + `
    <div class="search-wrap">
      <input id="searchInput" placeholder="ابحث بالاسم أو رقم الموبايل...">
      <span class="icon">🔍</span>
    </div>
    <div class="section-label">
      <h2>كل العملاء</h2>
      <span class="count-pill">${list.length}</span>
    </div>
    <div id="listArea"></div>
  `;
  const listArea = document.getElementById('listArea');

  function draw(items){
    if(items.length === 0){
      listArea.innerHTML = `<div class="empty"><h3>لسه مفيش عملاء</h3><p>ابدأ بإضافة أول عميل بالضغط على "+ عميل جديد"</p></div>`;
      return;
    }
    listArea.innerHTML = `<div class="tags-grid">${items.map(c => `
      <div class="tag-card" onclick="location.hash='#/customer/${c.id}'">
        <div class="tag-hole"></div>
        <h3>${esc(c.name)}</h3>
        <div class="tag-mobile">${esc(c.mobile)}</div>
        <div class="tag-machine">🔧 ${esc(c.machine_type || '—')}</div>
        <div class="tag-meta">
          <span class="tag-count">${c.service_count||0} زيارة صيانة</span>
        </div>
      </div>
    `).join('')}</div>`;
  }
  draw(list);

  let debounceTimer;
  document.getElementById('searchInput').addEventListener('input', (e)=>{
    clearTimeout(debounceTimer);
    const q = e.target.value.trim();
    debounceTimer = setTimeout(async ()=>{
      try{
        const results = await api('/customers?q=' + encodeURIComponent(q));
        draw(results);
      }catch(err){ toast(err.message); }
    }, 250);
  });
}

// ---------- customer detail ----------
async function renderCustomer(id){
  app.innerHTML = header() + `<div class="loading">جاري التحميل...</div>`;
  let c;
  try{
    c = await api('/customers/' + encodeURIComponent(id));
  }catch(e){
    app.innerHTML = header() + `<div class="empty"><h3>العميل مش موجود</h3><p>${esc(e.message)}</p></div>`;
    return;
  }
  const services = c.services || [];

  app.innerHTML = header() + `
    <button class="back-btn" onclick="location.hash='#/'">→ رجوع للوحة العملاء</button>
    <div class="detail-header">
      <div class="detail-info">
        <h2>${esc(c.name)}</h2>
        <div class="row">📱 <b>${esc(c.mobile)}</b></div>
        <div class="row">🔧 <b>${esc(c.machine_type || '—')}</b></div>
        <div class="row">📅 عميل منذ <b>${fmtDate(c.created_at)}</b></div>
        <div class="detail-actions">
          <button class="btn btn-danger" style="padding:8px 14px;font-size:13px" onclick="deleteCustomer('${c.id}')">حذف العميل</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div class="qr-box" id="qrBox"></div>
        <div class="qr-hint">اعمل Scan لفتح صفحة العميل مباشرة</div>
      </div>
    </div>

    <div class="section-label">
      <h2>سجل الصيانة</h2>
      <button class="btn btn-primary" style="padding:8px 14px;font-size:13px" onclick="openNewService('${c.id}')">+ إضافة زيارة</button>
    </div>
    <div class="timeline" id="timelineArea">
      ${services.length === 0
        ? `<div class="empty"><h3>لسه مفيش زيارات صيانة</h3><p>ضيف أول زيارة لتسجيل تاريخ الصيانة</p></div>`
        : services.map(s => `
          <div class="service-item">
            <button class="del-btn" onclick="deleteService('${c.id}','${s.id}')">✕</button>
            <div class="date">${fmtDate(s.date)}</div>
            <div class="desc">${esc(s.description)}</div>
            ${s.notes ? `<div class="notes">${esc(s.notes)}</div>` : ''}
            ${s.cost ? `<div class="cost">${esc(s.cost)} جنيه</div>` : ''}
          </div>
        `).join('')
      }
    </div>
  `;

  // QR points to this customer's live page — works from any phone once the app is deployed.
  const qrTarget = location.origin + '/#/customer/' + c.id;
  new QRCode(document.getElementById('qrBox'), {
    text: qrTarget, width: 120, height: 120,
    colorDark:"#17181b", colorLight:"#ffffff"
  });
}

async function deleteCustomer(id){
  if(!confirm('متأكد إنك عايز تحذف العميل ده وكل سجل الصيانة بتاعه؟')) return;
  try{
    await api('/customers/' + id, { method:'DELETE' });
    toast('تم حذف العميل');
    location.hash = '#/';
  }catch(e){ toast(e.message); }
}

// ---------- new customer modal ----------
function openNewCustomer(){
  const overlay = document.createElement('div');
  overlay.className = 'overlay open';
  overlay.innerHTML = `
    <div class="modal">
      <h2>عميل جديد</h2>
      <div class="field">
        <label>اسم العميل</label>
        <input id="f_name" placeholder="مثال: أحمد محمود">
        <div class="err-text" id="err_name">اكتب اسم العميل</div>
      </div>
      <div class="field">
        <label>رقم الموبايل</label>
        <input id="f_mobile" placeholder="01xxxxxxxxx" dir="ltr" style="text-align:right">
        <div class="err-text" id="err_mobile">اكتب رقم موبايل صحيح</div>
      </div>
      <div class="field">
        <label>نوع الموتوسيكل</label>
        <input id="f_machine" placeholder="مثال: هوندا 125 - موديل 2021">
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn btn-primary" id="saveCustomerBtn" onclick="submitNewCustomer()">حفظ العميل</button>
      </div>
    </div>
  `;
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) closeModal(); });
  document.body.appendChild(overlay);
  window.__overlay = overlay;
  setTimeout(()=>document.getElementById('f_name').focus(), 50);
}
function closeModal(){
  if(window.__overlay){ window.__overlay.remove(); window.__overlay = null; }
}
async function submitNewCustomer(){
  const name = document.getElementById('f_name').value.trim();
  const mobile = document.getElementById('f_mobile').value.trim();
  const machine_type = document.getElementById('f_machine').value.trim();
  document.getElementById('err_name').style.display = name ? 'none' : 'block';
  document.getElementById('err_mobile').style.display = mobile.length >= 8 ? 'none' : 'block';
  if(!name || mobile.length < 8) return;

  const btn = document.getElementById('saveCustomerBtn');
  btn.textContent = 'جاري الحفظ...'; btn.disabled = true;
  try{
    const c = await api('/customers', { method:'POST', body: JSON.stringify({ name, mobile, machine_type }) });
    closeModal();
    toast('تم إضافة العميل ✅');
    location.hash = '#/customer/' + c.id;
  }catch(e){
    toast(e.message);
    btn.textContent = 'حفظ العميل'; btn.disabled = false;
  }
}

// ---------- new service modal ----------
function openNewService(customerId){
  const overlay = document.createElement('div');
  overlay.className = 'overlay open';
  const today = new Date().toISOString().slice(0,10);
  overlay.innerHTML = `
    <div class="modal">
      <h2>إضافة زيارة صيانة</h2>
      <div class="field">
        <label>التاريخ</label>
        <input id="s_date" type="date" value="${today}">
      </div>
      <div class="field">
        <label>الشغل اللي اتعمل</label>
        <input id="s_desc" placeholder="مثال: تغيير زيت + بوجيهات">
        <div class="err-text" id="err_desc">اكتب وصف مختصر للشغل</div>
      </div>
      <div class="field">
        <label>ملاحظات (اختياري)</label>
        <textarea id="s_notes" placeholder="أي تفاصيل إضافية..."></textarea>
      </div>
      <div class="field">
        <label>التكلفة بالجنيه (اختياري)</label>
        <input id="s_cost" type="number" placeholder="0">
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">إلغاء</button>
        <button class="btn btn-primary" id="saveServiceBtn" onclick="submitNewService('${customerId}')">حفظ</button>
      </div>
    </div>
  `;
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) closeModal(); });
  document.body.appendChild(overlay);
  window.__overlay = overlay;
}
async function submitNewService(customerId){
  const date = document.getElementById('s_date').value;
  const description = document.getElementById('s_desc').value.trim();
  const notes = document.getElementById('s_notes').value.trim();
  const cost = document.getElementById('s_cost').value.trim();
  document.getElementById('err_desc').style.display = description ? 'none' : 'block';
  if(!description) return;

  const btn = document.getElementById('saveServiceBtn');
  btn.textContent = 'جاري الحفظ...'; btn.disabled = true;
  try{
    await api('/customers/' + customerId + '/services', {
      method:'POST', body: JSON.stringify({ date, description, notes, cost })
    });
    closeModal();
    toast('تم تسجيل الزيارة ✅');
    renderCustomer(customerId);
  }catch(e){
    toast(e.message);
    btn.textContent = 'حفظ'; btn.disabled = false;
  }
}
async function deleteService(customerId, serviceId){
  try{
    await api('/services/' + serviceId, { method:'DELETE' });
    toast('تم الحذف');
    renderCustomer(customerId);
  }catch(e){ toast(e.message); }
}

render();
