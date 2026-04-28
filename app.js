// ── STATE ──
let user      = null;
let cart      = [];
let activeProd = null;
let activePM  = null;
let toastTmr;

// ── INIT ──
async function init() {
  await initDB();
  user = JSON.parse(localStorage.getItem('amzn_user') || 'null');
  cart = JSON.parse(localStorage.getItem('amzn_cart') || '[]');
  refreshNav();
  refreshBadge();
  renderProds(PRODUCTS);
}

// ── NAV ──
function refreshNav() {
  const u = document.getElementById('navUser');
  const s = document.getElementById('sbUser');
  if (user) {
    if (u) u.textContent = user.fname;
    if (s) s.textContent = 'Hello, ' + user.fname;
  } else {
    if (u) u.textContent = 'sign in';
    if (s) s.textContent = 'Hello, Sign in';
  }
}
function refreshBadge() {
  const total = cart.reduce((a, c) => a + c.qty, 0);
  document.getElementById('cartBadge').textContent = total;
}
function goHome() {
  document.getElementById('prodTitle').textContent = 'Best Sellers';
  renderProds(PRODUCTS);
  showPage('home');
}

// ── PAGES ──
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  scrollTo(0, 0);
  if (name === 'orders') renderOrders();
}

// ── SIDEBAR ──
function toggleSB() {
  document.getElementById('sidebar').classList.toggle('on');
  document.getElementById('sbOverlay').classList.toggle('on');
}

// ── SEARCH ──
function onType(val) {
  const box = document.getElementById('suggBox');
  if (!val.trim()) { box.classList.remove('open'); return; }
  const hits = PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(val.toLowerCase()) ||
    p.brand.toLowerCase().includes(val.toLowerCase())
  ).slice(0, 7);
  box.innerHTML = hits.map(p =>
    `<div class="sugg-row" onclick="openDetail(${p.id})">${p.emoji} ${p.name}</div>`
  ).join('');
  box.classList.toggle('open', hits.length > 0);
}
function doSearch() {
  const val = document.getElementById('searchInp').value.trim();
  document.getElementById('suggBox').classList.remove('open');
  if (!val) { goHome(); return; }
  const res = PRODUCTS.filter(p =>
    p.name.toLowerCase().includes(val.toLowerCase()) ||
    p.brand.toLowerCase().includes(val.toLowerCase())
  );
  document.getElementById('prodTitle').textContent = `Results for "${val}" (${res.length})`;
  renderProds(res);
  showPage('home');
}
document.addEventListener('click', e => {
  if (!e.target.closest('.searchbar')) document.getElementById('suggBox').classList.remove('open');
});

// ── CATEGORY ──
function filterCat(cat) {
  const names = { electronics:'Electronics', mobiles:'Mobiles', fashion:'Fashion', home:'Home & Kitchen', beauty:'Beauty', sports:'Sports', books:'Books', toys:'Toys & Games' };
  document.getElementById('prodTitle').textContent = names[cat] || cat;
  renderProds(PRODUCTS.filter(p => p.cat === cat));
  showPage('home');
}

// ── PRODUCTS ──
function renderProds(list) {
  const grid = document.getElementById('prodGrid');
  if (!list.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="empty-icon">🔍</div><h3>No results found</h3><p>Try a different search or browse categories</p></div>`;
    return;
  }
  const wish = JSON.parse(localStorage.getItem('amzn_wish') || '[]');
  grid.innerHTML = list.map(p => {
    const off    = Math.round((p.mrp - p.price) / p.mrp * 100);
    const inCart = cart.some(c => c.id === p.id);
    const inWish = wish.includes(p.id);
    const stars  = '★'.repeat(Math.floor(p.rating)) + (p.rating % 1 >= .5 ? '½' : '');
    return `
    <div class="prod-card" onclick="openDetail(${p.id})">
      ${p.badge ? `<div class="prod-badge ${p.badge === 'NEW' ? 'new' : ''}">${p.badge}</div>` : ''}
      <button class="prod-wish" onclick="event.stopPropagation();toggleWish(${p.id})" id="wb${p.id}">${inWish ? '❤️' : '🤍'}</button>
      <div class="prod-img">${p.emoji}</div>
      <div class="prod-brand">${p.brand}</div>
      <div class="prod-name">${p.name}</div>
      <div class="prod-stars">
        <span class="stars-ico">${stars}</span>
        <a class="stars-cnt">${p.reviews.toLocaleString()}</a>
      </div>
      <div class="prod-prices">
        <span class="price-now">₹${p.price.toLocaleString()}</span>
        <span class="price-was">₹${p.mrp.toLocaleString()}</span>
        <span class="price-off">(${off}% off)</span>
      </div>
      ${p.prime ? '<div class="prime-lbl">✓ Prime</div>' : ''}
      <button class="add-btn ${inCart ? 'added' : ''}" id="ab${p.id}"
        onclick="event.stopPropagation();addById(${p.id})">
        ${inCart ? '✓ Added' : 'Add to cart'}
      </button>
    </div>`;
  }).join('');
}

// ── WISHLIST ──
function toggleWish(id) {
  let w = JSON.parse(localStorage.getItem('amzn_wish') || '[]');
  const p = PRODUCTS.find(x => x.id === id);
  if (w.includes(id)) {
    w = w.filter(x => x !== id);
    const b = document.getElementById('wb' + id); if (b) b.textContent = '🤍';
    toast('Removed from Wishlist');
  } else {
    w.push(id);
    const b = document.getElementById('wb' + id); if (b) b.textContent = '❤️';
    toast((p ? p.name.slice(0, 30) + '...' : 'Item') + ' added to Wishlist ❤️');
  }
  localStorage.setItem('amzn_wish', JSON.stringify(w));
}

// ── PRODUCT DETAIL ──
function openDetail(id) {
  activeProd = PRODUCTS.find(p => p.id === id);
  if (!activeProd) return;
  const p   = activeProd;
  const off = Math.round((p.mrp - p.price) / p.mrp * 100);
  const del = futureDate(1);

  document.getElementById('crumb').innerHTML =
    `<a onclick="goHome()">Home</a> › <a onclick="filterCat('${p.cat}')">${p.cat}</a> › ${p.name.slice(0, 50)}`;

  // Thumbnails
  document.getElementById('thumbs').innerHTML =
    [p.emoji, '📦', '🏷️', '⭐'].map((e, i) =>
      `<div class="thumb ${i === 0 ? 'sel' : ''}" onclick="switchImg('${e}',this)">${e}</div>`
    ).join('');
  document.getElementById('mainImg').innerHTML = `<span>${p.emoji}</span>`;

  document.getElementById('dBrand').textContent = p.brand;
  document.getElementById('dName').textContent  = p.name;
  document.getElementById('dStars').textContent = '★'.repeat(Math.floor(p.rating)) + (p.rating % 1 >= .5 ? '½' : '');
  document.getElementById('dRcnt').textContent  = `${p.reviews.toLocaleString()} ratings`;
  document.getElementById('dSold').textContent  = `| ${p.reviews > 10000 ? '50K+' : '10K+'} bought`;
  document.getElementById('dMRP').textContent   = `₹${p.mrp.toLocaleString()}`;
  document.getElementById('dPrice').textContent = `₹${p.price.toLocaleString()}`;
  document.getElementById('dOff').textContent   = `${off}% off`;
  document.getElementById('dSave').textContent  = `You save: ₹${(p.mrp - p.price).toLocaleString()}`;
  document.getElementById('dDelDate').textContent = del;
  document.getElementById('dDelTo').textContent  = user ? 'Change location' : 'Select location';
  document.getElementById('bbPrice').textContent = `₹${p.price.toLocaleString()}`;
  document.getElementById('bbDate').textContent  = del;
  document.getElementById('dDesc').innerHTML =
    p.desc.split('. ').filter(Boolean).map(s => `<li>${s.trim()}</li>`).join('');

  showPage('detail');
}

function switchImg(emoji, el) {
  document.getElementById('mainImg').innerHTML = `<span>${emoji}</span>`;
  document.querySelectorAll('.thumb').forEach(t => t.classList.remove('sel'));
  el.classList.add('sel');
}
function addFromDetail() {
  if (!activeProd) return;
  addById(activeProd.id, parseInt(document.getElementById('dQty').value));
}
function buyNow() { addFromDetail(); showPage('cart'); }

// ── CART ──
function addById(id, qty = 1) {
  const p  = PRODUCTS.find(x => x.id === id);
  const ex = cart.find(c => c.id === id);
  if (ex) ex.qty = Math.min(10, ex.qty + qty); else cart.push({ id, qty });
  saveCart();
  const b = document.getElementById('ab' + id);
  if (b) { b.textContent = '✓ Added'; b.classList.add('added'); }
  toast((p ? p.name.slice(0, 28) + '...' : '') + ' added to Cart');
}
function saveCart() {
  localStorage.setItem('amzn_cart', JSON.stringify(cart));
  refreshBadge();
}

function renderCart() {
  const cnt  = cart.reduce((a, c) => a + c.qty, 0);
  const plr  = cnt !== 1 ? 's' : '';
  document.getElementById('cartCnt').textContent  = cnt;
  document.getElementById('cartPlr').textContent  = plr;
  document.getElementById('cartCntS').textContent = cnt;
  document.getElementById('cartPlrS').textContent = plr;

  const box = document.getElementById('cartItems');
  if (!cart.length) {
    box.innerHTML = `<div class="empty"><div class="empty-icon">🛒</div><h3>Your Amazon Cart is empty</h3><p>Give it purpose — fill it with electronics, fashion, home essentials and more.</p><button class="e-btn" onclick="goHome()">Continue Shopping</button></div>`;
    setCartTotals(0);
    return;
  }
  box.innerHTML = cart.map(c => {
    const p = PRODUCTS.find(x => x.id === c.id);
    if (!p) return '';
    return `
    <div class="cart-item">
      <div class="ci-img">${p.emoji}</div>
      <div>
        <div class="ci-title">${p.name}</div>
        <div class="ci-brand">${p.brand}</div>
        <div class="ci-stock-lbl">In Stock</div>
        ${p.prime ? '<div style="color:#00A8E1;font-size:11px;font-weight:700">✓ Prime Eligible</div>' : ''}
        <div class="ci-actions" style="margin-top:8px">
          <select onchange="updQty(${p.id},this.value)">
            ${[1,2,3,4,5,6,7,8,9,10].map(n=>`<option ${n==c.qty?'selected':''}>${n}</option>`).join('')}
          </select>
          <span class="ci-sep">|</span>
          <button class="ci-del" onclick="removeItem(${p.id})">Delete</button>
          <span class="ci-sep">|</span>
          <button class="ci-del" onclick="window.location.href='wishlist.html'">Save for later</button>
        </div>
      </div>
      <div class="ci-price">₹${(p.price * c.qty).toLocaleString()}</div>
    </div>`;
  }).join('');
  setCartTotals(cart.reduce((a, c) => a + PRODUCTS.find(x=>x.id===c.id).price * c.qty, 0));
}

function setCartTotals(sub) {
  document.getElementById('cartTotal').textContent  = `₹${sub.toLocaleString()}`;
  document.getElementById('cartTotalS').textContent = `₹${sub.toLocaleString()}`;
}
function updQty(id, v) {
  const c = cart.find(x => x.id === id);
  if (c) { c.qty = parseInt(v); saveCart(); renderCart(); }
}
function removeItem(id) {
  cart = cart.filter(c => c.id !== id);
  saveCart(); renderCart();
  const b = document.getElementById('ab' + id);
  if (b) { b.textContent = 'Add to cart'; b.classList.remove('added'); }
}
function goCheckout() {
  if (!cart.length) { toast('Your cart is empty!'); return; }
  renderPaySummary();
  showPage('checkout');
}

// ── CHECKOUT ──
function renderPaySummary() {
  const sub = cart.reduce((a, c) => a + PRODUCTS.find(x=>x.id===c.id).price * c.qty, 0);
  document.getElementById('sumItems').textContent = `₹${sub.toLocaleString()}`;
  document.getElementById('sumTotal').textContent = `₹${sub.toLocaleString()}`;
  document.getElementById('placeBtn').textContent = `Use this payment method — ₹${sub.toLocaleString()}`;
}

function continueToPayment() {
  const name  = document.getElementById('p_name').value.trim();
  const phone = document.getElementById('p_phone').value.trim();
  const addr1 = document.getElementById('p_addr1').value.trim();
  const city  = document.getElementById('p_city').value.trim();
  const pin   = document.getElementById('p_pin').value.trim();
  const state = document.getElementById('p_state').value;
  if (!name||!phone||!addr1||!city||!pin||!state) { toast('Please fill all required fields'); return; }
  if (!/^\d{10}$/.test(phone)) { toast('Enter a valid 10-digit mobile number'); return; }
  if (!/^\d{6}$/.test(pin))    { toast('Enter a valid 6-digit pincode'); return; }
  document.getElementById('stepPay').classList.remove('locked');
  document.getElementById('stepPay').scrollIntoView({ behavior: 'smooth' });
}

function openPM(method) {
  activePM = method;
  document.querySelectorAll('.pm-panel').forEach(p => p.classList.remove('open'));
  const pnl = document.getElementById('pm-' + method);
  if (pnl) pnl.classList.add('open');
}
function pickUPI(el, name) {
  document.querySelectorAll('.upi-app').forEach(a => a.classList.remove('sel'));
  el.classList.add('sel');
  document.getElementById('upiId').placeholder = `yourname@${name.toLowerCase()}`;
}
function pickBank(el) {
  document.querySelectorAll('.bank-opt').forEach(b => b.classList.remove('sel'));
  el.classList.add('sel');
}
function verifyUPI() {
  const v = document.getElementById('upiId').value.trim();
  if (!v.includes('@')) { toast('Enter a valid UPI ID'); return; }
  toast('UPI ID verified ✓');
}
function fmtCard(i) { let v = i.value.replace(/\D/g,'').slice(0,16); i.value = v.replace(/(.{4})/g,'$1 ').trim(); }
function fmtExp(i)  { let v = i.value.replace(/\D/g,''); if(v.length>=2) v=v.slice(0,2)+'/'+v.slice(2,4); i.value=v; }

async function placeOrder() {
  if (!activePM) { toast('Please select a payment method'); return; }
  if (activePM === 'card') {
    if (document.getElementById('cNum').value.replace(/\s/g,'').length < 16) { toast('Enter a valid card number'); return; }
    if (!document.getElementById('cExp').value)  { toast('Enter expiry date'); return; }
    if (document.getElementById('cCVV').value.length < 3) { toast('Enter CVV'); return; }
  }
  if (activePM === 'upi') {
    const u = document.getElementById('upiId').value.trim();
    if (u && !u.includes('@')) { toast('Enter a valid UPI ID'); return; }
  }

  const btn = document.getElementById('placeBtn');
  btn.textContent = '⏳ Processing your order...';
  btn.disabled = true;
  await delay(1800);

  const sub     = cart.reduce((a, c) => a + PRODUCTS.find(x=>x.id===c.id).price * c.qty, 0);
  const cod     = activePM === 'cod' ? 30 : 0;
  const total   = sub + cod;
  const orderId = 'IN-' + Date.now().toString().slice(-10).toUpperCase();
  const delDate = futureDate(3);

  const order = {
    orderId,
    userEmail : user ? user.email : 'guest',
    items     : cart.map(c => ({ ...c })),
    address   : {
      name : document.getElementById('p_name').value,
      phone: document.getElementById('p_phone').value,
      addr1: document.getElementById('p_addr1').value,
      addr2: document.getElementById('p_addr2').value,
      city : document.getElementById('p_city').value,
      pin  : document.getElementById('p_pin').value,
      state: document.getElementById('p_state').value
    },
    paymentMethod: activePM,
    subtotal: sub, total,
    status  : 'Processing',
    placedAt: new Date().toISOString(),
    deliveryDate: delDate
  };

  await dbPut('orders', order);

  // Success
  document.getElementById('sId').textContent      = '#' + orderId;
  document.getElementById('sTot').textContent     = `₹${total.toLocaleString()}`;
  document.getElementById('sPay').textContent     = activePM.toUpperCase();
  document.getElementById('sDel').textContent     = delDate;
  document.getElementById('sShip').textContent    = futureDate(1);
  document.getElementById('sDelDate').textContent = delDate;

  cart = []; saveCart();
  btn.textContent = 'Use this payment method'; btn.disabled = false;
  activePM = null;
  document.querySelectorAll('input[name="pm"]').forEach(r => r.checked = false);
  document.querySelectorAll('.pm-panel').forEach(p => p.classList.remove('open'));

  showPage('success');
  toast('Order placed successfully! 🎉');
}

// ── ORDERS ──
async function renderOrders() {
  const email  = user ? user.email : 'guest';
  const orders = await dbGetByIndex('orders', 'userEmail', email);
  const el     = document.getElementById('ordersList');

  if (!orders.length) {
    el.innerHTML = `<div class="empty"><div class="empty-icon">📦</div><h3>No orders yet</h3><p>Your orders will appear here after you shop.</p><button class="e-btn" onclick="goHome()">Start Shopping</button></div>`;
    return;
  }
  orders.sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt));
  el.innerHTML = orders.map(o => {
    const sc = { Processing:'status-processing', Shipped:'status-shipped', Delivered:'status-delivered' }[o.status] || 'status-processing';
    const items = o.items.map(i => {
      const p = PRODUCTS.find(x => x.id === i.id);
      if (!p) return '';
      return `<div class="ord-item">
        <div class="ord-item-emoji">${p.emoji}</div>
        <div class="ord-item-info">
          <div class="ord-item-name">${p.name}</div>
          <div class="ord-item-price">₹${(p.price*i.qty).toLocaleString()} ×${i.qty}</div>
        </div>
      </div>`;
    }).join('');
    return `
    <div class="ord-card">
      <div class="ord-card-top">
        <div class="ord-meta-group">
          <div class="ord-meta-item"><div class="lbl">ORDER PLACED</div><div class="val">${new Date(o.placedAt).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</div></div>
          <div class="ord-meta-item"><div class="lbl">TOTAL</div><div class="val">₹${o.total.toLocaleString()}</div></div>
          <div class="ord-meta-item"><div class="lbl">SHIP TO</div><div class="val">${o.address.name||'Guest'}</div></div>
          <div class="ord-meta-item"><div class="lbl">PAYMENT</div><div class="val">${o.paymentMethod.toUpperCase()}</div></div>
        </div>
        <div>
          <span class="ord-status ${sc}">${o.status}</span>
          <div style="font-size:11px;color:#565959;margin-top:4px;text-align:right">ORDER #${o.orderId}</div>
        </div>
      </div>
      <div class="ord-card-body">${items}</div>
      <div class="ord-card-bot">
        <div class="left">📍 ${o.address.city}, ${o.address.state} — ${o.address.pin} · Est. <strong>${o.deliveryDate}</strong></div>
        <div class="ord-ftr-btns">
          <button class="ord-ftr-btn">Track Package</button>
          <button class="ord-ftr-btn">Return Items</button>
          <button class="ord-ftr-btn">Buy Again</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ── AUTH ──
function handleAccount() {
  if (user) {
    user = null;
    localStorage.removeItem('amzn_user');
    refreshNav();
    toast('Signed out successfully');
  } else {
    openModal('authModal');
    showLogin();
  }
}
function showLogin() {
  document.getElementById('loginView').style.display = 'block';
  document.getElementById('regView').style.display   = 'none';
}
function showReg() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('regView').style.display   = 'block';
}
async function doLogin() {
  const id   = document.getElementById('lgId').value.trim();
  const pass = document.getElementById('lgPass').value;
  if (!id || !pass) { toast('Please fill in all fields'); return; }
  const u = await dbGet('users', id);
  if (!u || u.password !== btoa(pass)) { toast('Incorrect email or password'); return; }
  user = u;
  localStorage.setItem('amzn_user', JSON.stringify(u));
  refreshNav();
  closeModal('authModal');
  toast(`Welcome back, ${u.fname}!`);
}
async function doRegister() {
  const fname = document.getElementById('rgFname').value.trim();
  const lname = document.getElementById('rgLname').value.trim();
  const email = document.getElementById('rgEmail').value.trim();
  const pass  = document.getElementById('rgPass').value;
  const pass2 = document.getElementById('rgPass2').value;
  if (!fname||!lname||!email||!pass) { toast('Please fill in all fields'); return; }
  if (pass !== pass2) { toast('Passwords do not match'); return; }
  if (pass.length < 6) { toast('Password must be at least 6 characters'); return; }
  const ex = await dbGet('users', email);
  if (ex) { toast('Account already exists for this email'); return; }
  const u = { email, fname, lname, password: btoa(pass), createdAt: new Date().toISOString() };
  await dbPut('users', u);
  user = u;
  localStorage.setItem('amzn_user', JSON.stringify(u));
  refreshNav();
  closeModal('authModal');
  toast(`Account created! Welcome, ${fname}!`);
}

// ── MODALS ──
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
document.addEventListener('click', e => {
  ['authModal','addrModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el && e.target === el) closeModal(id);
  });
});

// ── ADDRESS ──
function applyPin() {
  const v = document.getElementById('pinInp').value.trim();
  if (/^\d{6}$/.test(v)) {
    document.getElementById('deliverLoc').textContent = v;
    closeModal('addrModal');
    toast('Delivery location updated to ' + v);
  } else { toast('Enter a valid 6-digit pincode'); }
}

// ── UTILS ──
function futureDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long' });
}
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTmr);
  toastTmr = setTimeout(() => t.classList.remove('show'), 3200);
}

// ── Trigger renderCart when cart page opens ──
const origShow = showPage;
window.showPage = function(name) {
  origShow(name);
  if (name === 'cart') renderCart();
};

init();
