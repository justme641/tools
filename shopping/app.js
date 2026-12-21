/* app.js — 資料層與畫面
 * 版本 0.1.0（第一階段）
 */
(function () {
  'use strict';
  const VERSION = '0.9.0';
  const CHANGELOG = [
    ['0.9.0', '2026-12-21', '賣場可調整順序；賣場為晨光時購物車多「整單折扣」；首頁輸入條碼後按「新增」會帶入條碼；首頁可批次修改主／次類別；商品編輯頁查價加 Google 搜尋；全聯改查全聯小時達'],
    ['0.8.4', '2026-12-06', '分類與單位可用 ▲▼ 調整順序（主類別、次類別、單位）'],
    ['0.8.3', '2026-12-06', '購物車付款方式預設行動支付、標題不再有底色；商品頁賣場連結最後加 Google 搜尋（名稱、條碼）'],
    ['0.8.2', '2026-12-06', '更新機制：載入程式時每次都向伺服器確認有沒有新版，避免上傳後畫面沒變'],
    ['0.8.1', '2026-12-06', '購物車折扣標籤改兩行對齊（原價／折扣）；購物紀錄單價改放折後單價，折扣標籤寫成「原價$225 −$56」，數量多於 1 時寫「原價$232×2 −$232」'],
    ['0.8.0', '2026-12-06', '購物車單價欄改顯示折後單價，點單價可改原價／特價；折扣標籤統一寫成「原價・折扣方式」；價格紀錄新增「單件特價」欄，原價與特價擇一必填（有優惠方式可都空）；實付均價依優惠、特價、原價順序計算'],
    ['0.7.0', '2026-12-05', '購物車預設精簡、可切換實付／均價；N件$X 可設賣場標價（單件價）只供核對；價格歷史可逐筆修改並分原價／實付均價；商品新增類別備註、欄位重排；首頁新增鈕；設定改成目錄，分類與單位用清單編輯'],
    ['0.6.1', '2026-12-04', '特價型態名稱改清楚：「滿額折抵（整張購物車）」與「依品牌／分類／關鍵字：滿額或任選 N 件現折」，後者可限定某類商品再滿額折；新增時預設為滿額'],
    ['0.6.0', '2026-12-03', '特價頁取消檔期，賣場與期間直接填在每條規則；特價可依主／次類別篩選，並可依賣場、商品名稱、新增日期排序；單位如100張的規格顯示修正（4 × 100張）'],
    ['0.5.0', '2026-12-02', '品牌特價可用品牌／分類／關鍵字（任一符合）且可設滿額現折；購物車可選購物日期並顯示湊件進度；購物紀錄可編輯（折扣可重算或手動覆蓋）；單位可自訂（如 100張）；商品分類分主類／次類'],
    ['0.4.0', '2026-12-01', '浮動查價鈕改放大鏡圖示；單價兩行對齊；新增「依品牌／廠商」特價（可複選品牌＋名稱關鍵字、可與其他折扣疊加）；賣場會員點數（回饋、折抵、餘額）；單位新增「張」'],
    ['0.3.0', '2026-11-13', '商品編輯頁浮動查價鈕（長按換賣場）；賣場連結收合；編輯／刪除鈕移到頁首；單價改上下兩行；N件$X 單件價可留空；新增「其他賣場」與實際購買處'],
    ['0.2.0', '2026-11-12', '第二階段：特價規則與結帳引擎（含混搭）、特價頁；首頁分類篩選；商品頁區塊可調順序、左右滑動、浮動購物車鈕；歷史價格編輯多選刪除與單價；價格紀錄支援買N件優惠'],
    ['0.1.0', '2026-11-11', '第一階段：掃碼、商品庫、價格紀錄、賣場連結、BigGo 參考、購物車、購物紀錄、JSON 匯出入']
  ];
  const SETTING_KEYS = ['categories', 'catTree', 'units', 'backupDays', 'bigGoTemplate', 'theme', 'itemOrder'];
  const UNITS = ['ml', 'l', 'g', 'kg', '片', '個', '入', '包', '抽', '瓶', '罐', '張'];
  const PAYS = ['現金', '信用卡', '行動支付', '其他'];

  /* ---------- 單位與分類 ---------- */
  function unitList() { const u = S.settings.units; return Array.isArray(u) && u.length ? u : UNITS; }
  function catTree() {
    const t = S.settings.catTree;
    if (Array.isArray(t) && t.length) return t;
    return (S.settings.categories || Core.DEFAULT_CATEGORIES).map(n => ({ name: n, subs: [] }));
  }
  function catText(i) { return [i.category, i.subcategory].filter(Boolean).join('／'); }
  function catTreeToText() { return catTree().map(c => c.name + (c.subs && c.subs.length ? '：' + c.subs.join('、') : '')).join('\n'); }
  function parseCatTree(txt) {
    const out = [];
    String(txt || '').split('\n').forEach(line => {
      line = line.trim(); if (!line) return;
      const m = line.split(/[:：]/);
      const name = m[0].trim(); if (!name) return;
      const subs = (m[1] || '').split(/[、,，]/).map(x => x.trim()).filter(Boolean);
      const ex = out.find(o => o.name === name);
      if (ex) subs.forEach(x => { if (!ex.subs.includes(x)) ex.subs.push(x); }); else out.push({ name, subs });
    });
    return out;
  }

  /* ---------- 小工具 ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const fmt = Core.fmtMoney;
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
  const safeImg = s => (typeof s === 'string' && s.startsWith('data:image/')) ? s : '';

  /* ---------- IndexedDB ---------- */
  const TABLES = Core.TABLES;
  let idb;
  function openDB() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('shopping-db', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        TABLES.concat(['settings']).forEach(t => {
          if (!d.objectStoreNames.contains(t)) d.createObjectStore(t, { keyPath: t === 'settings' ? 'key' : 'id' });
        });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  function tx(t, mode, fn) {
    return new Promise((res, rej) => {
      const x = idb.transaction(t, mode);
      const rq = fn(x.objectStore(t));
      x.oncomplete = () => res(rq && rq.result);
      x.onerror = () => rej(x.error);
      x.onabort = () => rej(x.error);
    });
  }
  const idbAll = t => tx(t, 'readonly', s => s.getAll());
  const idbPut = (t, o) => tx(t, 'readwrite', s => s.put(o));
  const idbDel = (t, id) => tx(t, 'readwrite', s => s.delete(id));
  const idbClear = t => tx(t, 'readwrite', s => s.clear());

  /* ---------- 記憶體資料（寫入時同步寫 IndexedDB） ---------- */
  const S = { settings: {} };
  TABLES.forEach(t => { S[t] = []; });

  async function loadAll() {
    for (const t of TABLES) S[t] = await idbAll(t);
    const rows = await idbAll('settings');
    S.settings = {};
    rows.forEach(r => { S.settings[r.key] = r.value; });
    sortStores();
  }
  function sortStores() {
    const ord = S.settings.storeOrder || [];
    const pos = id => { const i = ord.indexOf(id); return i < 0 ? 9999 : i; };
    S.stores = S.stores.map((x, i) => [x, i]).sort((a, b) => pos(a[0].id) - pos(b[0].id) || a[1] - b[1]).map(x => x[0]);
  }
  async function save(table, obj) {
    const i = S[table].findIndex(x => x.id === obj.id);
    if (i >= 0) S[table][i] = obj; else S[table].push(obj);
    await idbPut(table, obj);
    if (table === 'stores') sortStores();
    return obj;
  }
  async function remove(table, id) {
    S[table] = S[table].filter(x => x.id !== id);
    await idbDel(table, id);
  }
  async function setSetting(key, value) {
    S.settings[key] = value;
    await idbPut('settings', { key, value });
  }
  async function seed() {
    if (!S.stores.length) {
      for (const d of Core.DEFAULT_STORES) await save('stores', { id: Core.uid(), ...d });
    }
    if (!S.settings.otherSeeded) {
      if (!S.stores.some(x => x.id === OTHER_ID)) await save('stores', { id: OTHER_ID, name: '其他賣場', kind: 'physical', template: '', rounding: 'line-round' });
      await setSetting('otherSeeded', true);
    }
    if (!S.settings.pxgoSeeded) {
      const px = S.stores.find(x => x.name === '全聯');
      if (px && (!px.template || px.template.includes('pxmart.com.tw'))) await save('stores', Object.assign({}, px, { template: 'https://shop.pxgo.com.tw/hourArrive/search?keyword={q}' }));
      await setSetting('pxgoSeeded', true);
    }
    if (!S.settings.campSplit) {
      // 取消「檔期」概念：同一檔期下有多條規則時，每條規則各自一份賣場與期間
      const seen = new Set();
      for (const r of S.promoRules.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
        if (!r.campaignId) continue;
        if (seen.has(r.campaignId)) {
          const c = S.promoCampaigns.find(x => x.id === r.campaignId);
          if (c) {
            const nc = Object.assign({}, c, { id: Core.uid() });
            await save('promoCampaigns', nc);
            await save('promoRules', Object.assign({}, r, { campaignId: nc.id }));
          }
        } else seen.add(r.campaignId);
      }
      await setSetting('campSplit', true);
    }
    if (!S.settings.categories) await setSetting('categories', Core.DEFAULT_CATEGORIES.slice());
    if (!S.settings.backupDays) await setSetting('backupDays', 14);
    if (!S.settings.bigGoTemplate) await setSetting('bigGoTemplate', Core.BIGGO_TEMPLATE);
    if (!S.settings.cart) await setSetting('cart', { storeId: '', lines: [] });
    if (!S.settings.installedAt) await setSetting('installedAt', Date.now());
  }

  /* ---------- 查詢輔助 ---------- */
  const itemById = id => S.items.find(i => i.id === id);
  const storeById = id => S.stores.find(s => s.id === id);
  const storeName = id => (storeById(id) || { name: '（已刪除賣場）' }).name;
  const OTHER_ID = 'store-other'; // 「其他賣場」：購買處不在清單時使用，可另填實際購買處
  const placeName = p => storeName(p.storeId) + (p.place ? '（' + p.place + '）' : '');
  const recStore = r => (r.storeName || storeName(r.storeId)) + (r.place ? '（' + r.place + '）' : '');
  // 單價：上排單位量（100g）、下排金額（$65）
  const unitCell = u => u ? '<div class="ucell"><span>' + esc(u.per) + '</span><b>' + fmt(u.value) + '</b></div>' : '-';
  const pricesOf = itemId => S.prices.filter(p => p.itemId === itemId);
  const byDateDesc = (a, b) => (b.date + (b.createdAt || 0)).localeCompare(a.date + (a.createdAt || 0));
  const readOnly = () => !!S.settings.readOnly;
  function specText(i) {
    if (!(Number(i.size) > 0)) return '';
    return i.size + (/^\d/.test(i.unit || '') ? ' × ' : '') + (i.unit || '') + (Number(i.packQty) > 1 ? ' × ' + i.packQty : '');
  }
  function latestPrice(itemId, storeId) {
    const ps = pricesOf(itemId).filter(p => p.storeId === storeId).sort(byDateDesc);
    return ps[0] || null;
  }
  function cart() { return S.settings.cart || { storeId: '', lines: [] }; }
  function cartStore() { return storeById(cart().storeId); }
  // 賣場標價（單件價）：有效的「N 件 $X」規則上設定的參考價，只用在購物車核對
  function bundleRef(r) { const p = r.params || {}; if (p.refMode === 'none') return null; return p.refMode === 'custom' && p.refPrice >= 0 ? Number(p.refPrice) : Number(p.total); }
  function cartDefaultPrice(itemId, storeId) {
    const c = cart();
    const r = activeRulesFor(storeId, c.date || Core.todayStr()).find(x => x.type === 'bundle' && x.itemIds.includes(itemId));
    const p = storeId ? latestPrice(itemId, storeId) : null;
    const hasSp = p && p.special !== undefined && p.special !== null && p.special !== '' && Number(p.special) >= 0;
    if (r) { const ref = bundleRef(r); return { price: p && !p.noSingle && !p.noOrig ? p.price : ref, special: hasSp ? Number(p.special) : null }; }
    if (!p) return { price: null, special: null };
    if (p.noSingle) return { price: null, special: null };
    return { price: p.noOrig ? null : p.price, special: hasSp ? Number(p.special) : null };
  }
  function roundingMode() { const s = cartStore(); return s && s.rounding ? s.rounding : 'line-round'; }

  /* ---------- 路由 ---------- */
  function route() {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    return { parts, params };
  }
  let lastHash = null;
  function render() {
    const { parts, params } = route();
    const v = parts[0] || 'home';
    if (v === 'item') { if (parts[1] !== lastItemId) { historyEdit = false; historySel.clear(); lastItemId = parts[1]; } } else lastItemId = null;
    let html = '', nav = v;
    try {
      if (v === 'home') html = viewHome(params);
      else if (v === 'item') html = viewItem(parts[1]);
      else if (v === 'edit') { html = viewEdit(parts[1], params); nav = 'home'; }
      else if (v === 'cart') html = viewCart();
      else if (v === 'promos') html = viewPromos();
      else if (v === 'rule') { html = viewRule(parts[1], params); nav = 'promos'; }
      else if (v === 'campaign') { html = viewCampaign(parts[1]); nav = 'promos'; }
      else if (v === 'records') html = viewRecords();
      else if (v === 'record') { html = parts[2] === 'edit' ? viewRecordEdit(parts[1]) : viewRecord(parts[1]); nav = 'records'; }
      else if (v === 'settings') html = viewSettings(parts);
      else html = viewHome(params);
    } catch (e) {
      html = '<div class="card">畫面發生錯誤：' + esc(e.message) + '</div>';
      console.error(e);
    }
    $('#view').innerHTML = html;
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
    const n = cart().lines.reduce((s, l) => s + (Number(l.qty) || 0), 0);
    $('#cartBadge').textContent = n ? ' (' + n + ')' : '';
    if (location.hash !== lastHash) { window.scrollTo(0, 0); lastHash = location.hash; }
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  /* ---------- 首頁 ---------- */
  function itemRow(i) {
    const ps = pricesOf(i.id).sort(byDateDesc);
    const last = ps[0];
    const photo = safeImg(i.photo);
    return '<a class="row" href="#/item/' + esc(i.id) + '">' +
      '<div class="thumb">' + (photo ? '<img src="' + photo + '" alt="">' : '📦') + '</div>' +
      '<div class="grow"><b>' + esc(i.name) + '</b><div class="sub">' +
      esc([i.brand, specText(i), catText(i), i.catNote].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div class="right">' + (last ? '<b>' + fmt(last.price) + '</b><div class="sub">' + esc(storeName(last.storeId)) + '</div>'
        : '<span class="sub">尚無價格</span>') + '</div></a>';
  }
  let homeQuery = '', homeCat = '', homeSub = '';
  let navList = []; // 商品頁左右滑動的順序（取自首頁目前的列表）
  function homeList() {
    const q = homeQuery.trim().toLowerCase();
    let list = S.items.slice();
    if (homeCat === '__none') list = list.filter(i => !i.category);
    else if (homeCat) { list = list.filter(i => i.category === homeCat); if (homeSub === '__none') list = list.filter(i => !i.subcategory); else if (homeSub) list = list.filter(i => i.subcategory === homeSub); }
    if (q) list = list.filter(i => [i.name, i.brand, i.barcode, i.category, i.subcategory].some(x => String(x || '').toLowerCase().includes(q)));
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  function categoryChips() {
    const counts = {};
    let none = 0;
    S.items.forEach(i => { if (i.category) counts[i.category] = (counts[i.category] || 0) + 1; else none++; });
    const cats = catTree().map(c => c.name);
    Object.keys(counts).forEach(c => { if (!cats.includes(c)) cats.push(c); });
    const chip = (v, label, n) => '<button class="chipbtn' + (homeCat === v ? ' on' : '') + '" data-act="cat" data-v="' + esc(v) + '">' + esc(label) + ' ' + n + '</button>';
    let h = '<div class="chips">' + chip('', '全部', S.items.length);
    cats.forEach(c => { if (counts[c] || homeCat === c) h += chip(c, c, counts[c] || 0); });
    if (none || homeCat === '__none') h += chip('__none', '未分類', none);
    h += '</div>';
    const node = homeCat && homeCat !== '__none' ? catTree().find(c => c.name === homeCat) : null;
    if (node) {
      const sc = {}; let sn = 0, tot = 0;
      S.items.filter(i => i.category === homeCat).forEach(i => { tot++; if (i.subcategory) sc[i.subcategory] = (sc[i.subcategory] || 0) + 1; else sn++; });
      const subs = (node.subs || []).slice(); Object.keys(sc).forEach(x => { if (!subs.includes(x)) subs.push(x); });
      if (subs.length) {
        const sb = (v, label, n) => '<button class="chipbtn' + (homeSub === v ? ' on' : '') + '" data-act="subcat" data-v="' + esc(v) + '">' + esc(label) + ' ' + n + '</button>';
        h += '<div class="chips">' + sb('', '全部' + homeCat, tot) + subs.map(x => sb(x, x, sc[x] || 0)).join('') + (sn ? sb('__none', '未分次類', sn) : '') + '</div>';
      }
    }
    return h;
  }
  function viewHome() {
    const list = homeList();
    navList = list.map(i => i.id);
    const q = homeQuery.trim();
    const days = Number(S.settings.backupDays) || 14;
    const last = S.settings.lastExport;
    let banner = '';
    if (S.items.length && (!last || (Date.now() - last) / 86400000 >= days)) {
      banner = '<div class="banner warn">' + (last ? '已超過 ' + days + ' 天未備份' : '尚未備份過') +
        '，資料只存在這支手機的瀏覽器裡，建議到「設定」匯出備份。</div>';
    }
    return '<h1>商品查價</h1>' + banner +
      (readOnly() ? '' : '<div class="btns"><button class="primary" data-act="scan"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px;margin-right:6px"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>掃描條碼</button></div>') +
      '<form data-form="barcode" class="grid2" style="grid-template-columns:minmax(0,1fr) auto auto">' +
      '<input name="code" inputmode="numeric" placeholder="手動輸入條碼" autocomplete="off"><button class="primary">查詢</button>' +
      (readOnly() ? '' : '<button type="button" data-act="homeNew">新增</button>') + '</form>' +
      '<label>搜尋商品（名稱、品牌、條碼、分類）</label>' +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px"><input id="homeSearch" type="search" value="' + esc(homeQuery) + '" placeholder="例如：洗髮精" autocomplete="off">' +
      (readOnly() ? '' : '<button type="button" data-act="batchToggle"' + (batchMode ? ' class="primary"' : '') + '>批次</button>') + '</div>' +
      '<label>分類</label>' + categoryChips() +
      '<h2>' + (q || homeCat ? '符合的商品（' + list.length + '）' : '最近的商品') + '</h2>' +
      (list.length ? list.slice(0, 100).map(batchMode ? batchRow : itemRow).join('') + (list.length > 100 ? '<div class="hint">只顯示前 100 筆，請用搜尋或分類縮小範圍。</div>' : '') :
        '<div class="card sub">' + (S.items.length ? '沒有符合的商品。' : '還沒有商品，掃描條碼或按「新增」。') + '</div>') +
      (batchMode ? batchPanel(list) : '');
  }
  function batchRow(i) {
    return '<label class="row"><input type="checkbox" data-bsel value="' + esc(i.id) + '"' + (batchSel.has(i.id) ? ' checked' : '') + ' style="width:22px;height:22px;flex:none">' +
      '<div class="grow"><b>' + esc(i.name) + '</b><div class="sub">' + esc([i.brand, catText(i)].filter(Boolean).join(' · ') || '未分類') + '</div></div></label>';
  }
  function batchPanel(list) {
    const tree = catTree();
    return '<div style="height:200px"></div><form data-form="batch" class="card" style="position:fixed;left:12px;right:12px;bottom:70px;z-index:20;border-color:var(--accent,#167860);box-shadow:0 -4px 18px rgba(0,0,0,.18);margin:0">' +
      '<b>已選 <span id="batchCount">' + batchSel.size + '</span> 件</b> <button type="button" class="small" data-act="batchAll">全選目前篩選結果（' + list.length + '）</button>' +
      '<div class="grid2"><div><label>主類別</label><select name="category" data-catsel><option value="">（未分類）</option>' + tree.map(c => '<option>' + esc(c.name) + '</option>').join('') + '</select></div>' +
      '<div><label>次類別</label><select name="subcategory"><option value="">（無）</option></select></div></div>' +
      '<div class="btns"><button class="primary">套用到已選商品</button><button type="button" data-act="batchToggle">取消批次</button></div></form>';
  }

  /* ---------- 商品頁 ---------- */
  function linkUrl(item, store) {
    const l = S.storeLinks.find(x => x.itemId === item.id && x.storeId === store.id);
    if (l && Core.isHttpUrl(l.url)) return { url: l.url, bound: true };
    const u = Core.searchUrl(store.template, item.name);
    return { url: Core.isHttpUrl(u) ? u : '', bound: false };
  }
  const SECTIONS = {
    price: '各賣場最新價', promos: '有效特價', add: '記錄價格',
    links: '到賣場查價', biggo: 'BigGo 歷史價（參考）', history: '我的價格歷史'
  };
  const DEFAULT_ORDER = ['price', 'promos', 'add', 'links', 'biggo', 'history'];
  let batchMode = false, batchSel = new Set(), cartEditIdx = null, histEditId = null, reorderMode = false, historyEdit = false, lastItemId = null, linksOpen = false;
  const historySel = new Set();
  function sectionOrder() {
    const out = (S.settings.itemOrder || []).filter(k => SECTIONS[k]);
    DEFAULT_ORDER.forEach(k => { if (!out.includes(k)) out.push(k); });
    return out;
  }
  function itemOrderIds(id) {
    if (navList.includes(id)) return navList;
    return S.items.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(i => i.id);
  }
  function stepItem(d) {
    const id = route().parts[1];
    if (!id) return;
    const ids = itemOrderIds(id).filter(x => itemById(x));
    const j = ids.indexOf(id) + d;
    if (j < 0) { toast('已是第一筆'); return; }
    if (j >= ids.length) { toast('已是最後一筆'); return; }
    location.replace(location.pathname + location.search + '#/item/' + ids[j]);
  }
  function priceEditForm(p) {
    return '<form data-form="priceedit" data-id="' + esc(p.id) + '"><div class="grid2"><div><label>日期</label><input name="date" type="date" value="' + esc(p.date) + '" required></div>' +
      '<div><label>賣場</label><select name="storeId">' + S.stores.map(x => '<option value="' + esc(x.id) + '"' + (x.id === p.storeId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div></div>' +
      '<div class="grid2"><div><label>單件原價（元，選填）</label><input name="price" type="number" inputmode="decimal" step="any" min="0" value="' + (p.noSingle || p.noOrig ? '' : esc(p.price)) + '"></div>' +
      '<div><label>單件特價（元，選填）</label><input name="special" type="number" inputmode="decimal" step="any" min="0" value="' + (p.special !== undefined && p.special !== null ? esc(p.special) : '') + '"></div></div>' +
      dealFieldsHtml(p.deal) +
      '<div><label>備註</label><input name="note" value="' + esc(p.note || '') + '"></div>' +
      '<div data-otherwrap' + (p.storeId === OTHER_ID ? '' : ' hidden') + '><label>實際購買處（備註，選填）</label><input name="place" value="' + esc(p.place || '') + '"></div>' +
      '<div class="btns"><button class="primary">儲存修改</button><button type="button" data-act="priceEditCancel">取消</button></div></form>';
  }
  // 讀單件原價／單件特價；沒選優惠方式時至少要填一個
  function readPriceFields(fd, deal) {
    const pv = String(fd.get('price') || '').trim(), sv = String(fd.get('special') || '').trim();
    if (pv !== '' && !(Number(pv) >= 0)) return { err: '請輸入正確的單件原價' };
    if (sv !== '' && !(Number(sv) >= 0)) return { err: '請輸入正確的單件特價' };
    if (pv === '' && sv === '' && !deal) return { err: '請至少填單件原價或單件特價（有選優惠方式時可都留空）' };
    const out = {};
    if (pv !== '') out.price = Number(pv); else if (sv !== '') { out.price = Number(sv); out.noOrig = true; } else { out.price = deal.total ? deal.total / deal.n : 0; out.noSingle = true; }
    if (sv !== '') out.special = Number(sv);
    return { out };
  }
  function dealText(p) { return p && p.deal ? Core.describePromo(p.deal.kind, p.deal) : ''; }

  function dealFieldsHtml(deal) {
    const dk = deal ? deal.kind : '';
    const opt = (v, t) => '<option value="' + v + '"' + (dk === v ? ' selected' : '') + '>' + t + '</option>';
    return '<label>優惠方式（選填，例如買 2 件比較便宜）</label><select name="dealKind" data-dealsel>' +
      opt('', '無（只記單件價格）') + opt('bundle', 'N 件 $X（例如 2 件 $90）') + opt('buyget', '買 N 送 M') + opt('nth', '第 N 件 X 折') + '</select>' +
      ['bundle', 'buyget', 'nth'].map(t => '<div data-deal="' + t + '"' + (dk === t ? '' : ' hidden') + '>' + paramFieldsHtml(t, dk === t ? deal : {}, true) + '</div>').join('') +
      (deal ? '' : '<div data-dealsync hidden><label class="check"><input type="checkbox" name="syncRule" checked> 同時建立特價規則（購物車自動計算）</label>' +
      '<label>特價到期日（選填）</label><input name="dealEnd" type="date"></div>');
  }

  function viewItem(id) {
    const it = itemById(id);
    if (!it) return '<div class="card">找不到這個商品。<div class="btns"><a class="btn" href="#/">回首頁</a></div></div>';
    const ro = readOnly();
    const ps = pricesOf(id).sort(byDateDesc);
    const latest = Core.latestByStore(ps);
    const low = Core.lowestPrice(ps);
    const photo = safeImg(it.photo);
    const ids = itemOrderIds(id).filter(x => itemById(x));
    const pos = ids.indexOf(id);
    const today = Core.todayStr();
    const inCart = cart().lines.filter(l => l.itemId === id).reduce((s, l) => s + Number(l.qty), 0);

    // ---- 上方：可左右滑動的商品資訊 ----
    let h = '<div id="swipeZone" class="hero">' +
      '<button class="nav-arrow" data-act="stepItem" data-d="-1" aria-label="上一筆"' + (pos <= 0 ? ' disabled' : '') + '>‹</button>' +
      '<div class="hero-main">' + (photo ? '<img class="big-photo" src="' + photo + '" alt="">' : '') +
      '<h1>' + esc(it.name) + '</h1>' +
      '<div class="sub">' + esc([it.brand, catText(it), it.catNote, specText(it)].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="sub">條碼：' + esc(it.barcode || '無') + '</div>' +
      (it.note ? '<div style="margin-top:6px">' + esc(it.note) + '</div>' : '') +
      (ids.length > 1 ? '<div class="sub" style="margin-top:6px">' + (pos + 1) + ' / ' + ids.length + ' · 左右滑動切換商品</div>' : '') +
      '</div>' +
      '<button class="nav-arrow" data-act="stepItem" data-d="1" aria-label="下一筆"' + (pos >= ids.length - 1 ? ' disabled' : '') + '>›</button></div>' +
      '<div class="btns"><button class="small" data-act="reorder">' + (reorderMode ? '✔ 完成調整' : '↕ 調整區塊順序') + '</button></div>' +
      (ro ? '' : '<div class="btns"><a class="btn small" href="#/edit/' + esc(id) + '">✎ 編輯商品</a><button class="small danger" data-act="delItem" data-id="' + esc(id) + '">🗑 刪除商品</button></div>');

    // ---- 各區塊內容 ----
    const body = {};

    // 各賣場最新價
    const storeIds = Object.keys(latest);
    if (!storeIds.length) body.price = '<div class="card sub">尚無價格紀錄。</div>';
    else {
      let b = '<div class="card"><table class="tbl"><tr><th>賣場</th><th class="r">每件價</th><th class="r">單價</th></tr>';
      storeIds.sort((a, c) => Core.effectivePrice(latest[a]) - Core.effectivePrice(latest[c])).forEach(sid => {
        const p = latest[sid], ep = Core.effectivePrice(p), u = Core.unitPrice(ep, it);
        b += '<tr><td>' + esc(placeName(p)) + (p.onSale ? '<span class="chip warn">特價</span>' : '') +
          '<div class="sub">' + esc(p.date) + '</div></td><td class="r"><b>' + fmt(ep) + '</b>' +
          (p.deal ? '<div class="sub">' + esc(dealText(p)) + (p.noSingle ? '' : '（單件 ' + fmt(p.price) + '）') + '</div>' : '') + '</td>' +
          '<td class="r sub">' + unitCell(u) + '</td></tr>';
      });
      b += '</table>' + (low ? '<div class="sub" style="margin-top:6px">歷史最低價：' + fmt(Core.effectivePrice(low)) + '（' +
        esc(placeName(low)) + '，' + esc(low.date) + (low.deal ? '，' + esc(dealText(low)) : '') + '）</div>' : '') + '</div>';
      body.price = b;
    }

    // 有效特價
    const rl = S.promoRules.filter(r => S.promoItems.some(x => x.ruleId === r.id && x.itemId === id))
      .map(r => ({ r, c: S.promoCampaigns.find(c => c.id === r.campaignId) })).filter(x => x.c);
    const live = rl.filter(x => Core.campaignStatus(x.c, today) !== 'expired')
      .sort((a, b) => STATUS_ORDER[Core.campaignStatus(a.c, today)] - STATUS_ORDER[Core.campaignStatus(b.c, today)]);
    const expired = rl.length - live.length;
    let pb = '<div class="card">';
    if (!live.length) pb += '<div class="sub">目前沒有進行中的特價。</div>';
    live.forEach(x => {
      pb += '<div class="row" style="margin:6px 0"><div class="grow"><b>' + esc(ruleDesc(x.r)) + '</b>' + statusChip(Core.campaignStatus(x.c, today)) +
        '<div class="sub">' + esc(storeName(x.c.storeId)) + ' · ' + esc(x.c.name) + ' · ' + esc(periodText(x.c)) + '</div></div>' +
        (ro ? '' : '<a class="btn small" href="#/rule/' + esc(x.r.id) + '">編輯</a>') + '</div>';
    });
    if (expired) pb += '<div class="hint">另有 ' + expired + ' 條已過期的特價，可在「特價」頁查看。</div>';
    if (!ro) pb += '<div class="btns"><a class="btn" href="#/rule/new?item=' + esc(id) + '">＋ 新增這個商品的特價</a></div>';
    body.promos = pb + '</div>';

    // 記錄價格
    if (!ro) {
      const lastStore = S.settings.lastStore || (S.stores[0] && S.stores[0].id);
      body.add = '<form class="card" data-form="price" data-id="' + esc(id) + '">' +
        '<div class="grid2"><div><label>賣場</label><select name="storeId">' +
        S.stores.map(s => '<option value="' + esc(s.id) + '"' + (s.id === lastStore ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
        '</select></div><div><label>日期</label><input name="date" type="date" value="' + today + '" required></div></div>' +
        '<div class="grid2"><div><label>單件原價（元，選填）</label><input name="price" type="number" inputmode="decimal" step="any" min="0"></div>' +
        '<div><label>單件特價（元，選填）</label><input name="special" type="number" inputmode="decimal" step="any" min="0"></div></div>' +
        '<div data-otherwrap' + (lastStore === OTHER_ID ? '' : ' hidden') + '><label>實際購買處（備註，選填）</label><input name="place" placeholder="例如：某某超市、網拍名稱"></div>' +
        '<label>備註</label><input name="note" placeholder="例如：會員價">' +
        '<label class="check"><input type="checkbox" name="onSale"> 這是特價價格</label>' + dealFieldsHtml() +
        '<div class="btns"><button class="primary">儲存價格</button></div></form>';
    }

    // 到賣場查價
    let lb = '<details class="card" data-det="links"' + (linksOpen ? ' open' : '') + '><summary>展開賣場連結（' + S.stores.filter(x => x.id !== OTHER_ID).length + ' 家）</summary><div class="hint">開啟賣場商品頁（已綁定網址）或用商品名稱搜尋，看完價格再回來記錄。</div>';
    S.stores.forEach(s => {
      if (s.id === OTHER_ID) return;
      const l = linkUrl(it, s);
      lb += '<div class="row" style="margin:6px 0"><div class="grow"><b>' + esc(s.name) + '</b><div class="sub">' +
        (l.bound ? '已綁定商品頁' : '名稱搜尋') + '</div></div>' +
        (l.url ? '<a class="btn small"' + (String(l.url).includes('pxgo.com.tw') ? ' data-copy="' + esc(it.name) + '"' : '') + ' href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">開啟</a>' : '<span class="sub">無網址範本</span>') +
        (ro ? '' : '<button class="small" data-act="bind" data-id="' + esc(it.id) + '" data-store="' + esc(s.id) + '">' + (l.bound ? '改網址' : '綁定') + '</button>') +
        '</div>';
    });
    const gTpl = 'https://www.google.com/search?q={q}';
    [['Google 搜尋（商品名稱）', [it.brand && !String(it.name).includes(it.brand) ? it.brand : '', it.name].filter(Boolean).join(' ')], it.barcode ? ['Google 搜尋（條碼）', it.barcode] : null].filter(Boolean).forEach(g => {
      lb += '<div class="row" style="margin:6px 0"><div class="grow"><b>' + g[0] + '</b><div class="sub">賣場查不到時用</div></div><a class="btn small" href="' + esc(Core.searchUrl(gTpl, g[1])) + '" target="_blank" rel="noopener noreferrer">開啟</a></div>';
    });
    body.links = lb + '</details>';

    // BigGo 參考
    const refs = S.refPrices.filter(r => r.itemId === id).sort((a, b) => b.date.localeCompare(a.date));
    const bigUrl = Core.searchUrl(S.settings.bigGoTemplate || Core.BIGGO_TEMPLATE, it.name);
    let bb = '<div class="card"><div class="hint">僅供比較，不計入你的價格紀錄與結帳。</div>' +
      '<div class="btns"><a class="btn" href="' + esc(bigUrl) + '" target="_blank" rel="noopener noreferrer">開啟 BigGo</a></div>';
    refs.forEach(r => {
      bb += '<div class="row" style="margin:6px 0"><div class="grow">' + fmt(r.price) + '<span class="chip">參考</span><div class="sub">' +
        esc(r.date) + (r.note ? ' · ' + esc(r.note) : '') + '</div></div>' +
        (ro ? '' : '<button class="small danger" data-act="delRef" data-id="' + esc(r.id) + '">刪除</button>') + '</div>';
    });
    if (!ro) {
      bb += '<form data-form="ref" data-id="' + esc(id) + '"><div class="grid2"><div><label>參考價（元）</label>' +
        '<input name="price" type="number" inputmode="decimal" step="any" min="0" required></div>' +
        '<div><label>日期</label><input name="date" type="date" value="' + today + '" required></div></div>' +
        '<label>備註</label><input name="note" placeholder="例如：近一年低點">' +
        '<div class="btns"><button>記下參考價</button></div></form>';
    }
    body.biggo = bb + '</div>';

    // 我的價格歷史（編輯模式可勾選多筆刪除）
    if (!ps.length) body.history = '<div class="card sub">尚無價格紀錄。</div>';
    else {
      let hb = '<div class="card">';
      if (historyEdit) {
        hb += '<div class="btns" style="margin-top:0"><button class="small" data-act="histAll">全選／取消全選</button>' +
          '<button class="small danger" data-act="histDel"' + (historySel.size ? '' : ' disabled') + '>刪除所選（' + historySel.size + '）</button></div>';
      }
      hb += '<div class="hint">比價只看「實付均價」；「原價」是當時賣場標價，僅供參考。</div>';
      hb += '<table class="tbl"><tr>' + (historyEdit ? '<th></th>' : '') + '<th>日期</th><th>賣場</th><th class="r">原價</th><th class="r">實付均價</th></tr>';
      ps.slice(0, 100).forEach(p => {
        const ep = Core.effectivePrice(p), u = Core.unitPrice(ep, it);
        if (historyEdit && histEditId === p.id) {
          hb += '<tr><td colspan="5">' + priceEditForm(p) + '</td></tr>'; return;
        }
        hb += '<tr>' + (historyEdit ? '<td><input type="checkbox" data-hsel="' + esc(p.id) + '"' + (historySel.has(p.id) ? ' checked' : '') + '></td>' : '') +
          '<td>' + esc(p.date) + '</td><td>' + esc(placeName(p)) + (p.onSale ? '<span class="chip warn">特價</span>' : '') +
          (p.deal ? '<div class="sub">' + esc(dealText(p)) + '</div>' : '') + (p.special !== undefined && p.special !== null && !p.deal ? '<div class="sub">特價 ' + fmt(p.special) + '</div>' : '') + (p.note ? '<div class="sub">' + esc(p.note) + '</div>' : '') + '</td>' +
          '<td class="r sub">' + (p.noSingle || p.noOrig ? '—' : fmt(p.price)) + '</td>' +
          '<td class="r"><b>' + fmt(ep) + '</b><div class="sub">' + unitCell(u) + '</div>' +
          (historyEdit ? '<button class="small" data-act="priceEdit" data-id="' + esc(p.id) + '">修改</button>' : '') + '</td></tr>';
      });
      body.history = hb + '</table>' + (ps.length > 100 ? '<div class="hint">只顯示最近 100 筆。</div>' : '') + '</div>';
    }

    // ---- 依使用者排序組裝 ----
    const order = sectionOrder().filter(k => body[k] !== undefined);
    order.forEach((k, idx) => {
      let ctl = '';
      if (reorderMode) {
        ctl = '<button class="small" data-act="secMove" data-k="' + k + '" data-d="-1"' + (idx === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button class="small" data-act="secMove" data-k="' + k + '" data-d="1"' + (idx === order.length - 1 ? ' disabled' : '') + '>▼</button>';
      } else if (k === 'history' && ps.length && !ro) {
        ctl = '<button class="small" data-act="histEdit">' + (historyEdit ? '完成' : '編輯') + '</button>';
      }
      h += '<section class="sec"><div class="sec-h"><h2>' + SECTIONS[k] + '</h2><span class="sec-ctl">' + ctl + '</span></div>' + body[k] + '</section>';
    });

    h += '<div style="height:72px"></div>';
    if (!ro) {
      h += '<button class="fab" data-act="addCart" data-id="' + esc(id) + '" aria-label="加入購物車">🛒<span class="fab-plus">＋</span>' +
        (inCart ? '<span class="fab-badge">' + inCart + '</span>' : '') + '</button>';
    }
    return h;
  }

  /* ---------- 新增／編輯商品 ---------- */
  function viewEdit(id, params) {
    if (readOnly()) return '<div class="card">目前是唯讀模式，無法編輯。</div>';
    const isNew = id === 'new';
    const it = isNew ? { barcode: params.get('barcode') || '', unit: 'ml', packQty: 1 } : itemById(id);
    if (!it) return '<div class="card">找不到這個商品。</div>';
    const tree = catTree();
    const mainNames = tree.map(c => c.name); if (it.category && !mainNames.includes(it.category)) mainNames.push(it.category);
    const subOpts = c => { const n = tree.find(x => x.name === c); const l = n ? n.subs.slice() : []; if (c === it.category && it.subcategory && !l.includes(it.subcategory)) l.push(it.subcategory); return l; };
    const unitOpts = unitList().slice(); if (it.unit && !unitOpts.includes(it.unit)) unitOpts.push(it.unit);
    const photo = safeImg(it.photo);
    return '<h1>' + (isNew ? '新增商品' : '編輯商品') + '</h1>' +
      '<form class="card" data-form="item" data-id="' + esc(isNew ? '' : it.id) + '">' +
      '<label>條碼（無條碼的商品可留空）</label><input name="barcode" inputmode="numeric" value="' + esc(it.barcode) + '" autocomplete="off">' +
      '<label>名稱 *</label><input name="name" required value="' + esc(it.name) + '">' +
      '<div class="grid2"><div><label>品牌</label><input name="brand" value="' + esc(it.brand) + '"></div>' +
      '<div><label>類別備註</label><input name="catNote" value="' + esc(it.catNote) + '" placeholder="例如：無糖、大包裝"></div></div>' +
      '<div class="grid2"><div><label>主類別</label><select name="category" data-catsel><option value="">（未分類）</option>' +
      mainNames.map(c => '<option' + (c === it.category ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
      '<div><label>次類別</label><select name="subcategory"><option value="">（無）</option>' +
      subOpts(it.category).map(c => '<option' + (c === it.subcategory ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div></div>' +
      '<div class="grid2"><div><label>容量／數量</label><input name="size" type="number" inputmode="decimal" step="any" min="0" value="' + esc(it.size) + '"></div>' +
      '<div><label>單位</label><select name="unit">' +
      unitOpts.map(u => '<option' + (u === it.unit ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select></div></div>' +
      '<label>每組入數（例如 6 入組填 6）</label><input name="packQty" type="number" inputmode="numeric" min="1" step="1" value="' + esc(it.packQty || 1) + '">' +
      '<label>照片</label>' + (photo ? '<img class="big-photo" id="photoPrev" src="' + photo + '" alt="">' : '<img class="big-photo" id="photoPrev" style="display:none" alt="">') +
      '<input id="photoFile" type="file" accept="image/*">' +
      (photo ? '<label class="check"><input type="checkbox" name="rmPhoto"> 移除照片</label>' : '') +
      '<label>商品備註</label><textarea name="note">' + esc(it.note) + '</textarea>' +
      '<div class="btns"><button class="primary">儲存</button><a class="btn" href="' + (isNew ? '#/' : '#/item/' + esc(it.id)) + '">取消</a></div></form>' + searchFabHtml();
  }
  let pendingPhoto = null;
  function resizeImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(fr.error);
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error('無法讀取這張圖片'));
        img.onload = () => {
          const max = 640, r = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.7));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------- 購物車 ---------- */
  // 取出某賣場、某日有效的特價規則（含適用商品）
  function activeRulesFor(storeId, date) {
    if (!storeId) return [];
    const camps = S.promoCampaigns.filter(c => c.storeId === storeId && Core.campaignStatus(c, date) === 'active');
    const byId = {};
    camps.forEach(c => { byId[c.id] = c; });
    return S.promoRules.filter(r => byId[r.campaignId]).map(r => ({
      id: r.id, type: r.type, params: r.params || {}, limit: r.limit,
      campaignName: byId[r.campaignId].name,
      itemIds: S.promoItems.filter(x => x.ruleId === r.id).map(x => x.itemId)
    }));
  }
  const hasNum = v => v !== null && v !== undefined && v !== '' && Number(v) >= 0;
  function cartCompute() {
    const c = cart();
    const all = activeRulesFor(c.storeId, c.date || Core.todayStr());
    const disabled = c.disabled || [];
    const rules = all.filter(r => !disabled.includes(r.id));
    const info = c.lines.map(l => {
      const orig = hasNum(l.price) ? Number(l.price) : null, sp = hasNum(l.special) ? Number(l.special) : null;
      const br = all.find(r => r.type === 'bundle' && r.itemIds.includes(l.itemId));
      let base = sp !== null ? sp : orig, noOrig = orig === null;
      if (base === null && br) base = Number(br.params.total) / Number(br.params.n);
      return { orig, sp, base, noOrig, spSave: sp !== null && orig !== null ? Math.max(0, orig - sp) * (Number(l.qty) || 0) : 0 };
    });
    const res = Core.computePromos(c.lines.map((l, i) => { const it = itemById(l.itemId) || {}; return { itemId: l.itemId, qty: l.qty, price: info[i].base, brand: it.brand || '', name: it.name || '', category: it.category || '', sub: it.subcategory || '' }; }), rules, roundingMode());
    const spTotal = info.reduce((a, x) => a + x.spSave, 0);
    return { c, all, rules, res, disabled, info, spTotal, rawSum: res.rawSum + spTotal, discount: res.promoDiscount + spTotal, savings: res.savings + spTotal };
  }
  function ruleLabel(r) {
    return Core.describePromo(r.type, r.params) + (Number(r.limit) > 0 && r.type !== 'threshold' ? '・每單限 ' + r.limit + ' 組' : '');
  }

  function viewCart() {
    if (readOnly()) return '<div class="card">目前是唯讀模式，購物車停用。</div>';
    const { c, all, res, disabled, info, rawSum, discount, savings } = cartCompute();
    const mode = roundingMode();
    const missing = info.filter(x => x.base === null).length;
    const detail = !!S.settings.cartDetail;
    let h = '<div class="row" style="background:none;border:0;padding:0;margin:0"><h1 class="grow">購物車</h1>' + (c.lines.length ? '<button class="small" data-act="cartDetail">' + (detail ? '顯示精簡' : '顯示實付／均價') + '</button>' : '') + '</div><label>結帳賣場</label><select id="cartStore"><option value="">請選擇賣場</option>' +
      S.stores.map(s => '<option value="' + esc(s.id) + '"' + (s.id === c.storeId ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select>' +
      '<label>購物日期（預設今天，可改成過去日期補記）</label><input type="date" id="cartDate" value="' + esc(c.date || Core.todayStr()) + '" max="' + esc(Core.todayStr()) + '">' +
      (c.storeId === OTHER_ID ? '<label>實際購買處（備註，選填）</label><input id="cartPlace" value="' + esc(c.place || '') + '" placeholder="例如：某某超市">' : '');
    if (!c.lines.length) return h + '<div class="card sub" style="margin-top:12px">購物車是空的。到商品頁按右下角的購物車鈕加入。</div>';

    h += '<div style="margin-top:8px">';
    c.lines.forEach((l, idx) => {
      const it = itemById(l.itemId), L = res.lines[idx], X = info[idx];
      const q = Number(l.qty) || 1;
      const unit = X.base === null ? null : L.sub / q;
      h += '<div class="card"><div class="row" style="background:none;border:0;padding:0;margin:0"><div class="grow"><b>' + esc(it ? it.name : '（已刪除商品）') + '</b>' +
        '<div class="sub">' + esc(it ? specText(it) : '') + '</div></div>' +
        '<button class="small danger" data-act="cartDel" data-i="' + idx + '">移除</button></div>' +
        '<div class="row" style="background:none;border:0;padding:0;margin:6px 0 0;align-items:center"><div class="grow">';
      const tl = [];
      if (X.orig !== null && (X.sp !== null || L.promos.length || all.some(r => r.type === 'bundle' && r.itemIds.includes(l.itemId)))) tl.push('原價 ' + fmt(X.orig));
      if (X.sp !== null) tl.push('特價 ' + fmt(X.sp));
      L.promos.forEach(p => {
        const r = all.find(x => x.id === p.ruleId);
        tl.push(esc(r ? ruleLabel(r) : '特價') + (r && r.type === 'brand' ? '（本行分攤 −' + fmt(p.amount) + '）' : ''));
      });
      all.filter(r => r.type === 'bundle' && r.itemIds.includes(l.itemId) && !L.promos.some(p => p.ruleId === r.id)).forEach(r => {
        const need = Math.max(0, Number(r.params.n) - q);
        tl.push(esc(ruleLabel(r)) + (disabled.includes(r.id) ? ' 已停用' : (need === 0 && X.orig === null ? ' 已套用' : ' 未達，再加 ' + need + ' 件')));
      });
      if (tl.length) h += '<div class="sub promo-line" style="color:#a04a00;display:flex;gap:4px;align-items:flex-start"><span>🏷</span><div>' + tl.map(x => x.startsWith('原價') || x.startsWith('特價') ? esc(x) : x).join('<br>') + '</div></div>';
      if (X.base === null) h += '<div class="hint">請點右邊輸入單價。</div>';
      h += '</div><button class="small" style="min-width:76px;font-weight:600" data-act="cartEditPrice" data-i="' + idx + '">' + (unit === null ? '輸入價格' : fmt(Math.round(unit * 100) / 100)) + '</button>' +
        '<div class="qty"><button data-act="cartQty" data-i="' + idx + '" data-d="-1">−</button><span>' + esc(l.qty) +
        '</span><button data-act="cartQty" data-i="' + idx + '" data-d="1">＋</button></div></div>';
      if (detail && X.base !== null) {
        const saved = (X.orig !== null ? X.orig * q : L.raw) - L.sub;
        h += '<table class="tbl" style="margin-top:6px">' +
          (X.orig !== null ? '<tr><td>原價 ' + fmt(X.orig) + ' × ' + esc(l.qty) + '</td><td class="r">' + fmt(X.orig * q) + '</td></tr>' : '') +
          (saved > 0.005 ? '<tr><td>特價</td><td class="r" style="color:#a04a00">−' + fmt(saved) + '</td></tr>' : '') +
          '<tr><td><b>本行實付</b></td><td class="r"><b>' + fmt(L.sub) + '</b>' + (q > 1 ? '<div class="sub">均 ' + fmt(Math.round(L.sub / q * 100) / 100) + '／件</div>' : '') + '</td></tr></table>';
      }
      h += '</div>';
    });
    h += '</div>';
    if (cartEditIdx !== null && c.lines[cartEditIdx]) {
      const l = c.lines[cartEditIdx], X = info[cartEditIdx], it = itemById(l.itemId);
      h += '<div style="position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:50;display:flex;align-items:center;justify-content:center;padding:16px"><form class="card" data-form="cartprice" data-i="' + cartEditIdx + '" style="width:100%;max-width:420px;margin:0">' +
        '<b>修改「' + esc(it ? it.name : '') + '」單價</b>' +
        '<label>單件原價（元，選填）</label><input name="price" type="number" inputmode="decimal" step="any" min="0" value="' + (X.orig === null ? '' : esc(X.orig)) + '">' +
        '<label>單件特價（元，選填）</label><input name="special" type="number" inputmode="decimal" step="any" min="0" value="' + (X.sp === null ? '' : esc(X.sp)) + '">' +
        '<div class="hint">有填特價或組合價時，改原價不會改變折後單價；每件折 $、第 N 件折這類由原價算出的折扣才會跟著變。</div>' +
        '<div class="btns"><button class="primary">確定</button><button type="button" data-act="cartEditCancel">取消</button></div></form></div>';
    }

    // 本店與購物車有關的特價（可逐條關閉，以收銀實際為準）
    const relevant = all.filter(r => r.type === 'threshold' || (r.type === 'brand' && c.lines.some(l => Core.brandMatch(r.params, itemById(l.itemId) || {}))) || r.itemIds.some(id => c.lines.some(l => l.itemId === id)));
    const progress = r => {
      if (r.type === 'brand') {
        let u = 0, cost = 0;
        c.lines.forEach(l => { const it = itemById(l.itemId) || {}; if (Core.brandMatch(r.params, { brand: it.brand, name: it.name, category: it.category, sub: it.subcategory })) { u += Number(l.qty) || 0; cost += (Number(l.qty) || 0) * (Number(l.price) || 0); } });
        return r.params.mode === 'amount' ? '符合商品合計 ' + fmt(cost) + ' / 門檻 ' + fmt(r.params.threshold) : '符合商品已 ' + u + ' / ' + r.params.n + ' 件';
      }
      const gi = Core.groupInfo(r.type, r.params, 1);
      if (gi) { let u = 0; c.lines.forEach(l => { if (r.itemIds.includes(l.itemId)) u += Number(l.qty) || 0; }); return '適用商品已 ' + u + ' / ' + gi.k + ' 件'; }
      return '';
    };
    if (c.storeId && relevant.length) {
      h += '<div class="card"><b>本店進行中的特價</b><div class="hint">與實際收銀不符時，可取消勾選該條規則。</div>';
      relevant.forEach(r => {
        const on = !disabled.includes(r.id), used = res.applied.includes(r.id) || (r.type === 'bundle' && c.lines.some((l, k) => r.itemIds.includes(l.itemId) && info[k].orig === null && (Number(l.qty) || 0) >= Number(r.params.n)));
        h += '<label class="check" style="margin:8px 0"><input type="checkbox" data-ruletoggle="' + esc(r.id) + '"' + (on ? ' checked' : '') + '> <span>' +
          esc(ruleLabel(r)) + '<span class="sub"> · ' + esc(r.campaignName) + '</span>' +
          (on ? (used ? '<span class="chip">已套用</span>' : '<span class="chip warn">未達條件</span><span class="sub"> ' + esc(progress(r)) + '</span>') : '<span class="chip warn">已停用</span>') + '</span></label>';
      });
      h += '</div>';
    } else if (!c.storeId) {
      h += '<div class="hint">選擇結帳賣場後，會自動套用該店進行中的特價。</div>';
    }

    const store = cartStore();
    const ptOn = !!(store && store.points && store.points.on);
    const isCh = !!(store && String(store.name).includes('晨光'));
    const off = isCh ? Math.min(Math.max(0, Number(c.wholeOff) || 0), res.total) : 0;
    const pc = Core.pointsCalc(ptOn ? store.points : null, res.total - off, ptOn && c.usePoints);
    h += '<div class="card"><div class="sub">共 ' + c.lines.length + ' 項、' + res.qtyCount + ' 件 · ' + esc(Core.ROUNDING_MODES[mode]) + '</div>' +
      '<table class="tbl"><tr><td>原價合計</td><td class="r">' + fmt(rawSum) + '</td></tr>' +
      (discount > 0.005 ? '<tr><td>特價折扣</td><td class="r">−' + fmt(discount) + '</td></tr>' : '') +
      (res.threshold ? '<tr><td>滿額折抵</td><td class="r">−' + fmt(res.threshold.amount) + '</td></tr>' : '') +
      (isCh ? '<tr><td>整單折扣（元）<div class="sub">收銀台整單再折的金額</div></td><td class="r"><input id="wholeOff" type="number" inputmode="decimal" min="0" step="any" style="width:90px;text-align:right" placeholder="0" value="' + (c.wholeOff ? esc(c.wholeOff) : '') + '"></td></tr>' : '') +
      (pc.use > 0 ? '<tr><td>點數折抵（' + pc.use + ' 點）</td><td class="r">−' + fmt(pc.amt) + '</td></tr>' : '') + '</table>' +
      (ptOn ? '<label class="check"><input type="checkbox" data-usepts' + (c.usePoints ? ' checked' : '') + '> 使用會員點數（餘額 ' + Math.floor(store.points.balance || 0) + ' 點' + (store.points.redeemPer ? '，' + store.points.redeemPer + ' 點折 $1' : '') + '）</label>' : '') +
      '<div class="total">' + fmt(pc.paid) + '</div>' +
      (ptOn && pc.earn > 0 ? '<div class="sub">本次預計獲得 ' + pc.earn + ' 點（以收銀明細為準）</div>' : '') +
      (savings + pc.amt + off > 0.005 ? '<div class="sub">本次省下約 ' + fmt(savings + pc.amt + off) + '</div>' : '') +
      (missing ? '<div class="banner warn">有 ' + missing + ' 項尚未輸入價格</div>' : '') +
      '<label>付款方式</label><select id="payMethod">' + PAYS.map(p => '<option' + (p === '行動支付' ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
      '<label class="check"><input type="checkbox" id="recPrice"> 把這次手動改的單件原價／特價記入價格紀錄</label>' +
      '<div class="btns"><button class="primary" data-act="checkout">結帳完成</button><button class="danger" data-act="cartClear">清空</button></div></div>';
    return h;
  }
  async function addToCart(itemId) {
    const c = cart();
    const found = c.lines.find(l => l.itemId === itemId);
    if (found) found.qty = Number(found.qty) + 1;
    else {
      const d = c.storeId ? cartDefaultPrice(itemId, c.storeId) : { price: null, special: null };
      c.lines.push({ itemId, qty: 1, price: d.price, special: d.special, manual: false });
    }
    await setSetting('cart', c);
    const n = c.lines.find(l => l.itemId === itemId).qty;
    toast('已加入購物車（這個商品共 ' + n + ' 件）');
    render();
  }
  async function checkout() {
    const { c, all, res, info, rawSum, savings } = cartCompute();
    const store = cartStore();
    if (!store) { toast('請先選擇結帳賣場'); return; }
    if (info.some(x => x.base === null)) { toast('還有商品沒有輸入價格'); return; }
    const mode = roundingMode();
    const now = new Date(), date = c.date || Core.todayStr(now);
    const ptOn = !!(store.points && store.points.on);
    const off = String(store.name).includes('晨光') ? Math.min(Math.max(0, Number(c.wholeOff) || 0), res.total) : 0;
    const pc = Core.pointsCalc(ptOn ? store.points : null, res.total - off, ptOn && c.usePoints);
    const label = id => { const r = all.find(x => x.id === id); return r ? ruleLabel(r) : '特價'; };
    const rec = {
      id: Core.uid(), date, time: new Date(date + 'T' + now.toTimeString().slice(0, 8)).toISOString(), storeId: store.id, storeName: store.name,
      payMethod: $('#payMethod').value, rounding: mode, total: pc.paid, qtyCount: res.qtyCount,
      rawTotal: rawSum, savings: savings + pc.amt + off, wholeOff: off || undefined, pointsUsed: pc.use, pointsAmt: pc.amt, pointsEarned: ptOn ? pc.earn : 0, place: store.id === OTHER_ID ? (c.place || '') : '',
      threshold: res.threshold ? { label: label(res.threshold.ruleId), amount: res.threshold.amount } : null,
      lines: c.lines.map((l, i) => {
        const it = itemById(l.itemId) || {};
        const L = res.lines[i];
        const X = info[i];
        return {
          itemId: l.itemId, name: it.name || '', qty: Number(l.qty), price: X.orig !== null ? X.orig : X.base, sub: L.sub,
          disc: Math.max(0, L.raw - L.net) + X.spSave, promos: (X.spSave > 0 ? ['特價 ' + fmt(X.sp)] : []).concat(L.promos.map(p => label(p.ruleId))).concat(X.orig === null ? all.filter(r => r.type === 'bundle' && r.itemIds.includes(l.itemId) && !(c.disabled || []).includes(r.id) && Number(l.qty) >= Number(r.params.n)).map(r => label(r.id)) : [])
        };
      })
    };
    await save('records', rec);
    if ($('#recPrice').checked) {
      for (const l of c.lines) {
        if (!l.manual || !hasNum(l.price)) continue;
        const last = latestPrice(l.itemId, store.id);
        if (!last || Number(last.price) !== Number(l.price)) {
          await save('prices', { id: Core.uid(), itemId: l.itemId, storeId: store.id, price: Number(l.price), ...(hasNum(l.special) ? { special: Number(l.special), onSale: true } : { onSale: false }), date, note: '購物車結帳', createdAt: Date.now(), ...(store.id === OTHER_ID && c.place ? { place: c.place } : {}) });
        }
      }
    }
    if (ptOn) await save('stores', Object.assign({}, store, { points: Object.assign({}, store.points, { balance: pc.balanceAfter }) }));
    await setSetting('cart', { storeId: store.id, lines: [], disabled: [], usePoints: !!c.usePoints });
    toast('已儲存購物紀錄');
    go('#/record/' + rec.id);
  }

  /* ---------- 購物紀錄 ---------- */
  function viewRecords() {
    const list = S.records.slice().sort((a, b) => (b.time || '').localeCompare(a.time || ''));
    let h = '<h1>購物紀錄</h1>';
    if (!list.length) return h + '<div class="card sub">還沒有購物紀錄。</div>';
    list.forEach(r => {
      h += '<a class="row" href="#/record/' + esc(r.id) + '"><div class="grow"><b>' + esc(r.date) + ' · ' + esc(recStore(r)) +
        '</b><div class="sub">' + (r.lines || []).length + ' 項 · ' + esc(r.payMethod || '') + '</div></div><div class="right"><b>' + fmt(r.total) + '</b></div></a>';
    });
    return h;
  }
  function viewRecord(id) {
    const r = S.records.find(x => x.id === id);
    if (!r) return '<div class="card">找不到這筆紀錄。<div class="btns"><a class="btn" href="#/records">回紀錄</a></div></div>';
    let h = '<h1>' + esc(r.date) + ' · ' + esc(recStore(r)) + '</h1><div class="card">' +
      '<table class="tbl"><tr><th>商品</th><th class="r">數量</th><th class="r">單價</th><th class="r">小計</th></tr>';
    (r.lines || []).forEach(l => {
      const exists = itemById(l.itemId);
      h += '<tr><td>' + (exists ? '<a href="#/item/' + esc(l.itemId) + '">' + esc(l.name) + '</a>' : esc(l.name)) +
        (l.disc > 0.005 ? '<div class="sub" style="color:#a04a00">🏷 原價' + fmt(l.price) + (Number(l.qty) > 1 ? '×' + esc(l.qty) : '') + ' −' + fmt(l.disc) + '</div>' :
          ((l.promos || []).length ? '<div class="sub" style="color:#a04a00">🏷 ' + esc(l.promos.join('、')) + '</div>' : '')) +
        '</td><td class="r">' + esc(l.qty) + '</td><td class="r"><b>' + fmt(Math.round(l.sub / (Number(l.qty) || 1) * 100) / 100) + '</b></td><td class="r">' + fmt(l.sub) + '</td></tr>';
    });
    h += '</table>';
    if (r.savings > 0.005 || r.threshold || r.pointsUsed || r.pointsEarned) {
      const promoOnly = Math.max(0, (r.savings || 0) - (r.pointsAmt || 0) - (r.wholeOff || 0) - (r.threshold ? r.threshold.amount : 0));
      h += '<table class="tbl" style="margin-top:6px"><tr><td>原價合計</td><td class="r">' + fmt(r.rawTotal) + '</td></tr>' +
        (promoOnly > 0.005 ? '<tr><td>特價折扣</td><td class="r">−' + fmt(promoOnly) + '</td></tr>' : '') +
        (r.threshold ? '<tr><td>滿額折抵（' + esc(r.threshold.label) + '）</td><td class="r">−' + fmt(r.threshold.amount) + '</td></tr>' : '') +
        (r.wholeOff ? '<tr><td>整單折扣</td><td class="r">−' + fmt(r.wholeOff) + '</td></tr>' : '') +
        (r.pointsUsed ? '<tr><td>點數折抵（' + esc(r.pointsUsed) + ' 點）</td><td class="r">−' + fmt(r.pointsAmt) + '</td></tr>' : '') +
        (r.pointsEarned ? '<tr><td>獲得點數</td><td class="r">' + esc(r.pointsEarned) + ' 點</td></tr>' : '') + '</table>';
    }
    h += '<div class="total" style="margin-top:8px">' + fmt(r.total) + '</div>' +
      (r.savings > 0.005 ? '<div class="sub">本次省下約 ' + fmt(r.savings) + '</div>' : '') +
      '<div class="sub">' + esc(r.payMethod || '') + ' · ' + esc(Core.ROUNDING_MODES[r.rounding] || '') + ' · 紀錄編號 ' + esc(r.id) + '</div></div>' +
      '<div class="btns"><button data-act="copyLink" data-id="' + esc(r.id) + '">複製這筆明細的連結</button>' +
      (readOnly() ? '' : '<a class="btn" href="#/record/' + esc(r.id) + '/edit">編輯紀錄</a><button class="danger" data-act="delRecord" data-id="' + esc(r.id) + '">刪除紀錄</button>') + '</div>' +
      '<div class="hint">連結可貼到個人記事本，之後點開就能回到這筆明細。</div>';
    return h;
  }

  function viewRecordEdit(id) {
    const r = S.records.find(x => x.id === id);
    if (!r) return '<div class="card">找不到這筆紀錄。<div class="btns"><a class="btn" href="#/records">回紀錄</a></div></div>';
    if (readOnly()) return '<div class="card">唯讀模式無法編輯。</div>';
    const cur = r.storeId;
    const manualD = Math.max(0, (r.rawTotal || 0) - (r.total || 0) - (r.pointsAmt || 0));
    let h = '<h1>編輯紀錄</h1><form class="card" data-form="recedit" data-id="' + esc(r.id) + '">' +
      '<label>購物日期</label><input type="date" name="date" required value="' + esc(r.date) + '">' +
      '<label>賣場</label><select name="storeId">' + S.stores.map(x => '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>' +
      '<label>付款方式</label><select name="payMethod">' + PAYS.map(x => '<option' + (x === r.payMethod ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' +
      '<table class="tbl" style="margin-top:10px"><tr><th>商品</th><th>數量</th><th>單價</th><th>刪</th></tr>';
    (r.lines || []).forEach((l, i) => {
      h += '<tr><td>' + esc(l.name) + '</td><td><input name="q' + i + '" type="number" inputmode="numeric" min="0" step="1" value="' + esc(l.qty) + '" style="width:64px"></td>' +
        '<td><input name="p' + i + '" type="number" inputmode="decimal" min="0" step="any" value="' + esc(l.price) + '" style="width:84px"></td>' +
        '<td><input type="checkbox" name="d' + i + '"></td></tr>';
    });
    h += '</table><label>折扣金額</label>' +
      '<label class="check"><input type="radio" name="dmode" value="auto" checked> 自動重算（依該日期該賣場的特價規則）</label>' +
      '<label class="check"><input type="radio" name="dmode" value="manual"> 手動輸入（以收銀明細為準）</label>' +
      '<input name="dman" type="number" inputmode="decimal" min="0" step="any" value="' + esc(Math.round(manualD * 100) / 100) + '" placeholder="折扣合計（元）">' +
      (r.pointsUsed ? '<div class="hint">點數折抵 ' + esc(r.pointsUsed) + ' 點（' + fmt(r.pointsAmt) + '）維持不變；賣場點數餘額不會因編輯而改動。</div>' : '') +
      '<div class="btns"><button class="primary">儲存修改</button><a class="btn" href="#/record/' + esc(r.id) + '">取消</a></div></form>';
    return h;
  }
  async function saveRecordEdit(f) {
    const id = f.dataset.id, r = S.records.find(x => x.id === id);
    if (!r) return;
    const fd = new FormData(f);
    const date = fd.get('date'), store = storeById(fd.get('storeId'));
    if (!date || !store) { toast('請選擇日期與賣場'); return; }
    const lines = [];
    (r.lines || []).forEach((l, i) => {
      const q = Number(fd.get('q' + i)), pr = Number(fd.get('p' + i));
      if (fd.get('d' + i) || !(q > 0)) return;
      if (!(pr >= 0) || fd.get('p' + i) === '') return;
      lines.push(Object.assign({}, l, { qty: q, price: pr }));
    });
    if (!lines.length) { toast('至少要保留一個商品；要整筆刪除請回明細頁按「刪除紀錄」'); return; }
    const all = activeRulesFor(store.id, date);
    const mode = store.rounding || 'line-round';
    const res = Core.computePromos(lines.map(l => { const it = itemById(l.itemId) || {}; return { itemId: l.itemId, qty: l.qty, price: l.price, brand: it.brand || '', name: it.name || l.name || '', category: it.category || '', sub: it.subcategory || '' }; }), all, mode);
    const label = rid => { const x = all.find(y => y.id === rid); return x ? ruleLabel(x) : '特價'; };
    const pAmt = Number(r.pointsAmt) || 0, wOff = Number(r.wholeOff) || 0;
    const rec = Object.assign({}, r, { date, storeId: store.id, storeName: store.name, payMethod: fd.get('payMethod'), rounding: mode, qtyCount: lines.reduce((s, l) => s + l.qty, 0), edited: Date.now() });
    rec.time = new Date(date + 'T' + (r.time ? new Date(r.time).toTimeString().slice(0, 8) : '12:00:00')).toISOString();
    if (fd.get('dmode') === 'manual') {
      const D = Math.max(0, Number(fd.get('dman')) || 0);
      const raw = lines.reduce((s, l) => s + l.qty * l.price, 0);
      rec.rawTotal = raw; rec.total = Math.max(0, raw - D - pAmt - wOff); rec.savings = D + pAmt + wOff; rec.threshold = null;
      rec.lines = lines.map(l => Object.assign({}, l, { sub: l.qty * l.price, disc: 0, promos: [] }));
    } else {
      rec.rawTotal = res.rawSum; rec.total = Math.max(0, res.total - wOff - pAmt); rec.savings = res.savings + pAmt + wOff;
      rec.threshold = res.threshold ? { label: label(res.threshold.ruleId), amount: res.threshold.amount } : null;
      rec.lines = lines.map((l, i) => { const L = res.lines[i]; return Object.assign({}, l, { sub: L.sub, disc: Math.max(0, L.raw - L.net), promos: L.promos.map(p => label(p.ruleId)) }); });
    }
    await save('records', rec);
    toast('已更新紀錄'); go('#/record/' + id);
  }

  /* ---------- 特價 ---------- */
  let promoView = 'store', promoQuery = '';
  const STATUS_TEXT = { active: '進行中', upcoming: '未開始', expired: '已過期' };
  const STATUS_ORDER = { active: 0, upcoming: 1, expired: 2 };
  const RULE_TYPE_ORDER = ['bundle', 'buyget', 'nth', 'unitoff', 'brand', 'threshold'];
  function ruleDesc(r) { return ruleLabel(r); }
  function periodText(c) { return (c.start || '不限') + ' ~ ' + (c.end || '不限'); }
  function statusChip(st) { return '<span class="chip' + (st === 'active' ? '' : ' warn') + '">' + STATUS_TEXT[st] + '</span>'; }
  function ruleItems(rid) { return S.promoItems.filter(x => x.ruleId === rid).map(x => itemById(x.itemId)).filter(Boolean); }
  function itemNamesText(list) {
    if (!list.length) return '';
    const names = list.slice(0, 3).map(i => i.name).join('、');
    return names + (list.length > 3 ? ' 等 ' + list.length + ' 項' : '');
  }

  let promoCat = '', promoSub = '', promoSort = 'store';
  function ruleItemsAll(r) {
    if (r.type === 'threshold') return [];
    if (r.type === 'brand') return S.items.filter(i => Core.brandMatch(r.params, { brand: i.brand, name: i.name, category: i.category, sub: i.subcategory }));
    return ruleItems(r.id);
  }
  function viewPromos() {
    const ro = readOnly(), today = Core.todayStr();
    let h = '<h1>特價</h1>';
    if (!ro) h += '<div class="btns"><a class="btn" href="#/rule/new">＋ 新增特價規則</a></div>';
    const rows = S.promoRules.map(r => ({ r, c: S.promoCampaigns.find(c => c.id === r.campaignId), items: ruleItemsAll(r) })).filter(x => x.c);
    if (!rows.length) return h + '<div class="card sub">還沒有特價規則。按「新增特價規則」，填賣場、期間、適用商品或品牌／分類。</div>';
    h += '<input id="promoSearch" type="search" placeholder="搜尋商品、品牌或規則" value="' + esc(promoQuery) + '" autocomplete="off">';
    // 分類篩選
    const mains = catTree().map(c => c.name);
    h += '<div class="chips"><button class="chipbtn' + (!promoCat ? ' on' : '') + '" data-act="pcat" data-v="">全部</button>' +
      mains.map(m => '<button class="chipbtn' + (promoCat === m ? ' on' : '') + '" data-act="pcat" data-v="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div>';
    const node = promoCat ? catTree().find(c => c.name === promoCat) : null;
    if (node && node.subs && node.subs.length) {
      h += '<div class="chips"><button class="chipbtn' + (!promoSub ? ' on' : '') + '" data-act="psub" data-v="">全部' + esc(promoCat) + '</button>' +
        node.subs.map(x => '<button class="chipbtn' + (promoSub === x ? ' on' : '') + '" data-act="psub" data-v="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
    }
    h += '<div class="chips">' + [['store', '依賣場'], ['name', '依商品名稱'], ['new', '依新增日期（近→遠）']].map(x =>
      '<button class="chipbtn' + (promoSort === x[0] ? ' on' : '') + '" data-act="psort" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    const q = promoQuery.trim().toLowerCase();
    const matchCat = x => {
      if (!promoCat) return true;
      const key = promoCat + (promoSub ? '/' + promoSub : '');
      if (x.r.type === 'brand' && (x.r.params.cats || []).some(c => c === key || (!promoSub && c.split('/')[0] === promoCat))) return true;
      return x.items.some(i => i.category === promoCat && (!promoSub || i.subcategory === promoSub));
    };
    const matchQ = x => !q || (ruleDesc(x.r) + ' ' + x.c.name + ' ' + x.items.map(i => i.name + ' ' + (i.brand || '')).join(' ')).toLowerCase().includes(q);
    let list = rows.filter(x => matchCat(x) && matchQ(x));
    if (!list.length) return h + '<div class="card sub">沒有符合的特價。</div>';
    const st = x => Core.campaignStatus(x.c, today);
    const created = x => x.r.createdAt || Date.parse(x.c.start || '') || 0;
    const firstName = x => (x.items.map(i => i.name).sort((a, b) => a.localeCompare(b))[0]) || ruleDesc(x.r);
    const card = x => '<div class="card"><div class="row" style="background:none;border:0;padding:0;margin:0"><div class="grow"><b>' + esc(ruleDesc(x.r)) + '</b>' + statusChip(st(x)) +
      '<div class="sub">' + esc(storeName(x.c.storeId)) + ' · ' + esc(periodText(x.c)) + '</div>' +
      '<div class="sub">' + (x.r.type === 'threshold' ? '整張購物車' : x.r.type === 'brand' ? '符合 ' + x.items.length + ' 件商品：' + esc(itemNamesText(x.items)) : esc(itemNamesText(x.items)) || '（沒有適用商品）') + '</div></div>' +
      (ro ? '' : '<a class="btn small" href="#/rule/' + esc(x.r.id) + '">編輯</a>') + '</div></div>';
    if (promoSort === 'store') {
      list.sort((a, b) => storeName(a.c.storeId).localeCompare(storeName(b.c.storeId)) || STATUS_ORDER[st(a)] - STATUS_ORDER[st(b)] || created(b) - created(a));
      let last = null;
      list.forEach(x => { if (x.c.storeId !== last) { last = x.c.storeId; h += '<h2>' + esc(storeName(x.c.storeId)) + '</h2>'; } h += card(x); });
    } else {
      if (promoSort === 'name') list.sort((a, b) => firstName(a).localeCompare(firstName(b)) || created(b) - created(a));
      else list.sort((a, b) => created(b) - created(a));
      list.forEach(x => { h += card(x); });
    }
    return h;
  }

  /* 規則參數欄位 */
  function numField(name, label, val, min, step) {
    const v = (val === undefined || val === null || (typeof val === 'number' && isNaN(val))) ? '' : val;
    return '<div><label>' + label + '</label><input name="' + name + '" type="number" inputmode="decimal" step="' + (step || 'any') + '"' +
      (min !== undefined ? ' min="' + min + '"' : '') + ' value="' + esc(v) + '"></div>';
  }
  function paramFieldsHtml(type, p, noRef) {
    p = p || {};
    if (type === 'buyget') return '<div class="grid2">' + numField('buyget_n', '買 N 件', p.n || 1, 1, 1) + numField('buyget_m', '送 M 件', p.m || 1, 1, 1) + '</div>';
    if (type === 'nth') return '<div class="grid2">' + numField('nth_n', '第幾件', p.n || 2, 2, 1) + numField('nth_zhe', '折數（5＝5折、85＝85折）', p.zhe, 0) + '</div>';
    if (type === 'bundle') return '<div class="grid2">' + numField('bundle_n', '件數', p.n || 2, 2, 1) + numField('bundle_total', '組合價（元）', p.total, 0) + '</div>' +
      (noRef ? '' : '<div class="card" style="border-color:var(--accent,#167860)"><b>賣場標價（單件價）</b>' +
      '<label class="check"><input type="radio" name="bundle_refmode" value="same"' + (p.refMode === 'custom' ? '' : ' checked') + '> <span>單件價 ＝ 組合價（預設）<span class="sub">賣場貨架標價就是組合價那個數字</span></span></label>' +
      '<label class="check"><input type="radio" name="bundle_refmode" value="none"' + (p.refMode === 'none' ? ' checked' : '') + '> <span>不知道單件價<span class="sub">購物車只算組合均價，不顯示原價</span></span></label>' +
      '<label class="check"><input type="radio" name="bundle_refmode" value="custom"' + (p.refMode === 'custom' ? ' checked' : '') + '> <span>另行輸入單件價<span class="sub">標價和組合價不同時才填</span></span></label>' +
      '<input name="bundle_refprice" type="number" inputmode="decimal" step="any" min="0" placeholder="單件價 $" value="' + esc(p.refMode === 'custom' && p.refPrice != null ? p.refPrice : '') + '">' +
      '<div class="hint">只用來讓購物車核對標價與折扣，不會寫進價格歷史，也不會蓋掉商品的一般價。</div></div>');
    if (type === 'unitoff') return '<div class="grid2"><div><label>折扣方式</label><select name="unitoff_mode"><option value="amount"' + (p.mode !== 'zhe' ? ' selected' : '') +
      '>每件折 $</option><option value="zhe"' + (p.mode === 'zhe' ? ' selected' : '') + '>每件打折</option></select></div>' + numField('unitoff_value', '折扣值（折 $ 或折數）', p.value, 0) + '</div>';
    if (type === 'brand') {
      const sel = new Set((p.brands || []).map(x => String(x).toLowerCase()));
      const cnt = {};
      S.items.forEach(i => { const b = String(i.brand || '').trim(); if (b) cnt[b] = (cnt[b] || 0) + 1; });
      const names = Object.keys(cnt).sort((a, b) => a.localeCompare(b));
      (p.brands || []).forEach(b => { if (!cnt[b]) names.push(b); });
      const csel = new Set((p.cats || []).map(x => String(x).toLowerCase()));
      const ccnt = {};
      S.items.forEach(i => { if (i.category) { ccnt[i.category] = (ccnt[i.category] || 0) + 1; if (i.subcategory) { const k = i.category + '/' + i.subcategory; ccnt[k] = (ccnt[k] || 0) + 1; } } });
      const copts = [];
      catTree().forEach(c => { copts.push(c.name); (c.subs || []).forEach(x => copts.push(c.name + '/' + x)); });
      (p.cats || []).forEach(x => { if (!copts.includes(x)) copts.push(x); });
      const amount = p.mode === 'amount' || (!p.mode && !p.n);
      return '<div class="hint">適用商品：下面「品牌」「分類」「關鍵字」任一符合就算（可只填其中一種）。</div>' +
        '<label>適用品牌／廠商（可複選）</label><div class="pick">' +
        (names.length ? names.map(b => '<label class="check"><input type="checkbox" name="brand_b" value="' + esc(b) + '"' + (sel.has(b.toLowerCase()) ? ' checked' : '') + '> <span>' + esc(b) + '<span class="sub"> ' + (cnt[b] || 0) + ' 件商品</span></span></label>').join('') : '<div class="sub">商品庫還沒有填品牌的商品。</div>') + '</div>' +
        '<label>適用商品分類（可複選；主類別／次類別）</label><div class="pick">' +
        (copts.length ? copts.map(c => '<label class="check"><input type="checkbox" name="brand_c" value="' + esc(c) + '"' + (csel.has(c.toLowerCase()) ? ' checked' : '') + '> <span>' + esc(c.replace('/', '／')) + '<span class="sub"> ' + (ccnt[c] || 0) + ' 件商品</span></span></label>').join('') : '<div class="sub">尚未設定分類。</div>') + '</div>' +
        '<label>名稱關鍵字（選填；商品名稱或品牌含此字就算，例如系列名）</label><input name="brand_keyword" value="' + esc(p.keyword || '') + '" placeholder="例如：洗髮精">' +
        '<label>折扣方式</label><select name="brand_mode" data-brandmode><option value="count"' + (!amount ? ' selected' : '') + '>任選 N 件，現折 $X</option><option value="amount"' + (amount ? ' selected' : '') + '>滿額 $T，現折 $X</option></select>' +
        '<div data-bm="count"' + (amount ? ' hidden' : '') + '><div class="grid2">' + numField('brand_n', '任選幾件', p.n || 3, 1, 1) + numField('brand_off', '現折（元）', amount ? '' : p.off, 0) + '</div>' +
        '<div class="hint">湊滿 N 件折一次，買 2N 件折兩次。</div></div>' +
        '<div data-bm="amount"' + (!amount ? ' hidden' : '') + '><div class="grid2">' + numField('brand_threshold', '滿額門檻（元）', p.threshold, 0) + numField('brand_off2', '現折（元）', amount ? p.off : '', 0) + '</div>' +
        '<label class="check"><input type="checkbox" name="brand_repeat"' + (p.repeat ? ' checked' : '') + '> 每滿門檻就累計折抵</label></div>' +
        '<div class="hint">可與單件折扣、買送等其他折扣疊加。</div>';
    }
    if (type === 'threshold') return '<div class="grid2">' + numField('threshold_threshold', '滿額門檻（元）', p.threshold, 0) + numField('threshold_amount', '折抵金額（元）', p.amount, 0) +
      '</div><label class="check"><input type="checkbox" name="threshold_repeat"' + (p.repeat ? ' checked' : '') + '> 每滿門檻就累計折抵</label>' +
      '<div class="hint">這是整張購物車的滿額折抵。想只算某類商品（例如次類別）滿額折，請改選上面的「依品牌／分類／關鍵字」，折扣方式選「滿額」。</div>';
    return '';
  }
  function readParams(type, fd) {
    const g = k => fd.get(type + '_' + k);
    const num = v => (v === null || String(v).trim() === '' ? NaN : Number(v));
    if (type === 'buyget') return { n: num(g('n')), m: num(g('m')) };
    if (type === 'nth') return { n: num(g('n')), zhe: num(g('zhe')) };
    if (type === 'bundle') {
      const b = { n: num(g('n')), total: num(g('total')) };
      if (fd.get('bundle_refmode') === 'none') b.refMode = 'none';
      if (fd.get('bundle_refmode') === 'custom') { b.refMode = 'custom'; b.refPrice = num(g('refprice')); }
      return b;
    }
    if (type === 'unitoff') return { mode: g('mode') === 'zhe' ? 'zhe' : 'amount', value: num(g('value')) };
    if (type === 'brand') {
      const mode = fd.get('brand_mode') === 'amount' ? 'amount' : 'count';
      const base = { brands: fd.getAll('brand_b').map(x => String(x)), cats: fd.getAll('brand_c').map(x => String(x)), keyword: String(g('keyword') || '').trim(), mode };
      return mode === 'amount' ? Object.assign(base, { threshold: num(g('threshold')), off: num(g('off2')), repeat: !!fd.get('brand_repeat') }) : Object.assign(base, { n: num(g('n')), off: num(g('off')) });
    }
    if (type === 'threshold') return { threshold: num(g('threshold')), amount: num(g('amount')), repeat: !!g('repeat') };
    return {};
  }
  function validateParams(type, p) {
    const int = x => Number.isInteger(x);
    if (type === 'buyget') return int(p.n) && p.n >= 1 && int(p.m) && p.m >= 1 ? '' : '買 N 送 M 的數量要是 1 以上的整數';
    if (type === 'nth') return int(p.n) && p.n >= 2 && Number.isFinite(p.zhe) && p.zhe >= 0 ? '' : '第 N 件要 2 以上，且要填折數';
    if (type === 'bundle') return !(int(p.n) && p.n >= 2 && Number.isFinite(p.total) && p.total >= 0) ? '件數要 2 以上，且要填組合價' : (p.refMode === 'custom' && !(p.refPrice >= 0) ? '請填單件價' : '');
    if (type === 'unitoff') return Number.isFinite(p.value) && p.value > 0 ? '' : '請填折扣值';
    if (type === 'brand') return !(p.brands && p.brands.length) && !(p.cats && p.cats.length) && !p.keyword ? '請至少選一個品牌或分類，或填名稱關鍵字' : (p.mode === 'amount' ? (p.threshold > 0 && p.off > 0 ? '' : '請填滿額門檻與現折金額') : (Number.isInteger(p.n) && p.n >= 1 && p.off > 0 ? '' : '任選件數要是 1 以上整數，且要填現折金額'));
    if (type === 'threshold') return p.threshold > 0 && p.amount > 0 ? '' : '請填滿額門檻與折抵金額';
    return '請選擇特價型態';
  }

  function viewRule(id, params) {
    if (readOnly()) return '<div class="card">目前是唯讀模式，無法編輯。</div>';
    const isNew = id === 'new';
    const r = isNew ? { type: 'bundle', params: {}, limit: '' } : S.promoRules.find(x => x.id === id);
    if (!r) return '<div class="card">找不到這條規則。<div class="btns"><a class="btn" href="#/promos">回特價</a></div></div>';
    const preItem = isNew ? params.get('item') : '';
    const preItemObj = preItem ? itemById(preItem) : null;
    const selected = new Set(isNew ? (preItem ? [preItem] : []) : S.promoItems.filter(x => x.ruleId === r.id).map(x => x.itemId));
    const ownCamp = isNew ? null : S.promoCampaigns.find(c => c.id === r.campaignId);
    const camp = ownCamp ? { storeId: ownCamp.storeId, name: ownCamp.name === Core.describePromo(r.type, r.params) ? '' : ownCamp.name, start: ownCamp.start, end: ownCamp.end } : { storeId: S.settings.lastStore || (S.stores[0] && S.stores[0].id) || '', name: '', start: Core.todayStr(), end: '' };
    const lastStore = S.settings.lastStore || (S.stores[0] && S.stores[0].id) || '';
    const today = Core.todayStr();
    const ret = isNew && preItem ? '#/item/' + preItem : '#/promos';
    const grouped = !['unitoff', 'threshold'].includes(r.type);
    const noItems = ['threshold', 'brand'].includes(r.type);

    let h = '<h1>' + (isNew ? '新增特價規則' : '編輯特價規則') + '</h1><form class="card" data-form="rule" data-id="' + esc(isNew ? '' : r.id) + '">' +
      '<input type="hidden" name="ret" value="' + esc(ret) + '">' +
      '<div class="grid2"><div><label>賣場</label><select name="c_store">' +
      S.stores.map(x => '<option value="' + esc(x.id) + '"' + (x.id === camp.storeId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
      '<div><label>活動名稱（選填）</label><input name="c_name" value="' + esc(camp.name || '') + '" placeholder="不填就用特價內容"></div></div>' +
      '<div class="grid2"><div><label>開始日</label><input name="c_start" type="date" value="' + esc(camp.start || '') + '"></div><div><label>結束日（選填）</label><input name="c_end" type="date" value="' + esc(camp.end || '') + '"></div></div>' +
      '<label>特價型態</label><select name="type" data-typesel>' +
      RULE_TYPE_ORDER.map(t => '<option value="' + t + '"' + (t === r.type ? ' selected' : '') + '>' + esc(Core.PROMO_TYPES[t]) + '</option>').join('') + '</select>' +
      RULE_TYPE_ORDER.map(t => '<div data-ptype="' + t + '"' + (t === r.type ? '' : ' hidden') + '>' + paramFieldsHtml(t, t === r.type ? r.params : {}) + '</div>').join('') +
      '<div data-limitwrap' + (grouped ? '' : ' hidden') + '><label>每單最多套用幾組（選填）</label><input name="limit" type="number" inputmode="numeric" min="1" step="1" value="' + esc(r.limit || '') + '"></div>' +
      '<div data-itempick' + (noItems ? ' hidden' : '') + '><label>適用商品（可多選；混搭時用平均單價計算）</label>' +
      '<input type="search" data-filter="itemPick" placeholder="篩選商品名稱" autocomplete="off"><div class="pick">' +
      (S.items.length ? S.items.slice().sort((a, b) => a.name.localeCompare(b.name)).map(i =>
        '<label class="check" data-name="' + esc((i.name + ' ' + (i.brand || '') + ' ' + (i.barcode || '')).toLowerCase()) + '"><input type="checkbox" name="item" value="' + esc(i.id) + '"' +
        (selected.has(i.id) ? ' checked' : '') + '> <span>' + esc(i.name) + '<span class="sub"> ' + esc(specText(i)) + '</span></span></label>').join('') :
        '<div class="sub">商品庫還沒有商品。</div>') + '</div></div>' +
      '<div class="btns"><button class="primary">儲存</button><a class="btn" href="' + esc(isNew ? ret : '#/promos') + '">取消</a>' +
      (isNew ? '' : '<button type="button" class="danger" data-act="delRule" data-id="' + esc(r.id) + '">刪除規則</button>') + '</div></form>';
    return h;
  }

  function viewCampaign(id) {
    if (readOnly()) return '<div class="card">目前是唯讀模式，無法編輯。</div>';
    const isNew = id === 'new';
    const c = isNew ? { storeId: S.settings.lastStore || (S.stores[0] && S.stores[0].id) || '', start: Core.todayStr(), end: '', name: '', note: '' } : S.promoCampaigns.find(x => x.id === id);
    if (!c) return '<div class="card">找不到這個檔期。<div class="btns"><a class="btn" href="#/promos">回特價</a></div></div>';
    return '<h1>' + (isNew ? '新增檔期' : '編輯檔期') + '</h1><form class="card" data-form="campaign" data-id="' + esc(isNew ? '' : c.id) + '">' +
      '<label>賣場</label><select name="storeId">' + S.stores.map(s => '<option value="' + esc(s.id) + '"' + (s.id === c.storeId ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select>' +
      '<label>檔期名稱 *</label><input name="name" required value="' + esc(c.name) + '" placeholder="例如：全聯 11 月第二週">' +
      '<div class="grid2"><div><label>開始日</label><input name="start" type="date" value="' + esc(c.start) + '"></div><div><label>結束日（選填）</label><input name="end" type="date" value="' + esc(c.end) + '"></div></div>' +
      '<label>備註</label><input name="note" value="' + esc(c.note) + '">' +
      '<div class="hint">過了結束日，這個檔期的規則會自動停用（購物車不再套用）。</div>' +
      '<div class="btns"><button class="primary">' + (isNew ? '儲存並新增規則' : '儲存') + '</button><a class="btn" href="#/promos">取消</a>' +
      (isNew ? '' : '<button type="button" class="danger" data-act="delCampaign" data-id="' + esc(c.id) + '">刪除檔期</button>') + '</div></form>';
  }

  // 價格紀錄上「買 N 件較便宜」同時建立特價規則（避免重複建立）
  async function createDealRule(it, storeId, deal, date, endDate) {
    const params = Object.assign({}, deal); delete params.kind;
    const dup = S.promoRules.find(r => r.type === deal.kind && JSON.stringify(r.params) === JSON.stringify(params) &&
      S.promoItems.some(x => x.ruleId === r.id && x.itemId === it.id) &&
      S.promoCampaigns.some(c => c.id === r.campaignId && c.storeId === storeId && Core.campaignStatus(c, Core.todayStr()) !== 'expired'));
    if (dup) return false;
    const camp = { id: Core.uid(), storeId, name: it.name + ' ' + Core.describePromo(deal.kind, params), start: date, end: endDate || '', note: '由價格紀錄建立' };
    const rule = { id: Core.uid(), createdAt: Date.now(), campaignId: camp.id, type: deal.kind, params, limit: '' };
    await save('promoCampaigns', camp);
    await save('promoRules', rule);
    await save('promoItems', { id: rule.id + '|' + it.id, ruleId: rule.id, itemId: it.id });
    return true;
  }

  /* ---------- 設定 ---------- */
function ptFields(s) {
    const p = (s && s.points) || {};
    return '<div class="subcard"><label class="check"><input type="checkbox" name="pt_on"' + (p.on ? ' checked' : '') + '> 啟用會員點數</label>' +
      '<div class="grid2"><div><label>每消費幾元得 1 點</label><input name="pt_earn" type="number" inputmode="decimal" min="0" step="any" value="' + esc(p.earnPer || '') + '"></div>' +
      '<div><label>幾點折 1 元</label><input name="pt_redeem" type="number" inputmode="decimal" min="0" step="any" value="' + esc(p.redeemPer || '') + '"></div></div>' +
      '<div class="grid2"><div><label>點數取整</label><select name="pt_round"><option value="floor"' + (p.round !== 'round' && p.round !== 'ceil' ? ' selected' : '') + '>無條件捨去</option><option value="round"' + (p.round === 'round' ? ' selected' : '') + '>四捨五入</option><option value="ceil"' + (p.round === 'ceil' ? ' selected' : '') + '>無條件進位</option></select></div>' +
      '<div><label>目前點數餘額</label><input name="pt_bal" type="number" inputmode="numeric" min="0" step="1" value="' + esc(p.balance || 0) + '"></div></div>' +
      '<div class="hint">餘額以賣場 App 為準，可隨時手動校正；結帳時會自動增減。</div></div>';
  }
  function setMenu(href, title, sub) {
    return '<a class="row" href="' + href + '"><div class="grow"><b>' + esc(title) + '</b><div class="sub">' + esc(sub) + '</div></div><span>›</span></a>';
  }
  function setBack(title, back) {
    return '<div class="row" style="background:none;border:0;padding:0;margin:0"><a class="btn small" href="#/settings' + (back || '') + '">‹ 返回</a><h1 class="grow" style="margin:6px 0">' + esc(title) + '</h1></div>';
  }
  function storeForm(s) {
    const isNew = !s;
    return '<form class="card" data-form="store" data-id="' + esc(isNew ? '' : s.id) + '"><label>名稱</label><input name="name" required value="' + esc(isNew ? '' : s.name) + '">' +
      '<div class="grid2"><div><label>類型</label><select name="kind"><option value="physical"' + (!isNew && s.kind === 'physical' ? ' selected' : '') + '>實體</option><option value="online"' + (!isNew && s.kind === 'online' ? ' selected' : '') + '>網路</option></select></div>' +
      '<div><label>進位模式</label><select name="rounding">' +
      Object.keys(Core.ROUNDING_MODES).map(k => '<option value="' + k + '"' + (!isNew && (s.rounding || 'line-round') === k ? ' selected' : '') + '>' + esc(Core.ROUNDING_MODES[k]) + '</option>').join('') + '</select></div></div>' +
      '<label>搜尋網址範本（用 {q} 代入商品名稱）</label><input name="template" value="' + esc(isNew ? '' : s.template) + '" placeholder="https://…?q={q}">' + ptFields(isNew ? null : s) +
      '<div class="btns"><button class="primary">' + (isNew ? '新增' : '儲存') + '</button>' + (isNew ? '' : '<button type="button" class="danger" data-act="delStore" data-id="' + esc(s.id) + '">刪除</button>') + '<a class="btn" href="#/settings/stores">取消</a></div></form>';
  }
  function inputRow(name, val, extra) {
    return '<div class="row inrow" style="margin:4px 0"><input name="' + name + '" value="' + esc(val || '') + '" class="grow" placeholder="名稱">' + (extra || '') + '<button type="button" class="small" data-act="rowMove" data-d="-1">▲</button><button type="button" class="small" data-act="rowMove" data-d="1">▼</button><button type="button" class="small danger" data-act="rowDel">刪</button></div>';
  }
  function viewSettings(parts) {
    const sec = (parts && parts[1]) || '';
    const ro = readOnly();
    if (!sec) {
      const last = S.settings.lastExport;
      return '<h1>設定</h1>' +
        setMenu('#/settings/appearance', '外觀與模式', '主題、唯讀模式、還原區塊順序') +
        setMenu('#/settings/backup', '備份與還原', '上次匯出：' + (last ? new Date(last).toLocaleDateString('zh-TW') : '尚未') + '，提醒 ' + (S.settings.backupDays || 14) + ' 天') +
        setMenu('#/settings/stores', '賣場與會員點數', S.stores.length + ' 個賣場，點進去再逐一編輯') +
        setMenu('#/settings/cats', '分類與單位', '主類別、次類別、單位，用清單編輯') +
        setMenu('#/settings/search', '搜尋與比價', 'BigGo 網址範本') +
        setMenu('#/settings/about', '關於與更新紀錄', '版本 ' + VERSION);
    }
    if (sec === 'appearance') {
      return setBack('外觀與模式') + '<div class="card"><label>主題</label><select id="theme">' +
        [['auto', '跟隨系統'], ['light', '淺色'], ['dark', '深色']].map(o => '<option value="' + o[0] + '"' + ((S.settings.theme || 'auto') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
        '<div class="btns"><button class="small" data-act="resetOrder">還原商品頁區塊預設順序</button></div>' +
        '<label class="check"><input type="checkbox" id="readOnly"' + (ro ? ' checked' : '') + '> 唯讀模式（桌機查帳用，停用新增、修改、購物車）</label>' +
        '<label class="check"><input type="checkbox" id="cartDetailSet"' + (S.settings.cartDetail ? ' checked' : '') + '> 購物車預設顯示實付／均價（詳細版）</label></div>';
    }
    if (sec === 'backup') {
      return setBack('備份與還原') + '<div class="card">' +
        '<div class="sub">上次匯出：' + (S.settings.lastExport ? esc(new Date(S.settings.lastExport).toLocaleString('zh-TW')) : '尚未匯出') + '</div>' +
        '<div class="btns"><button class="primary" data-act="export" data-photos="0">匯出（不含照片）</button>' +
        '<button data-act="export" data-photos="1">匯出（含照片）</button></div>' +
        '<div class="hint">備份檔可用 LINE 或 Email 傳給自己；經這些服務傳送時，檔案會經過該服務。</div>' +
        '<label>匯入備份檔</label><input id="importFile" type="file" accept=".json,application/json">' +
        '<label>匯入方式</label><select id="importMode"><option value="merge">合併（以條碼與編號去重）</option><option value="replace">取代（清除目前資料）</option></select>' +
        '<div class="hint">匯入前會先自動下載一份目前資料的備份。</div>' +
        '<label>備份提醒（天數）</label><input id="backupDays" type="number" min="1" step="1" value="' + esc(S.settings.backupDays || 14) + '"></div>';
    }
    if (sec === 'stores') {
      const id = parts[2];
      if (id === 'new') return setBack('新增賣場', '/stores') + storeForm(null);
      if (id) { const st = storeById(id); return setBack('編輯賣場', '/stores') + (st ? storeForm(st) : '<div class="card">找不到這個賣場。</div>'); }
      let h = setBack('賣場與會員點數');
      h += '<div class="card" style="padding-top:2px;padding-bottom:2px">';
      S.stores.forEach(st => {
        const pt = st.points && st.points.on ? '・點數 ' + Math.floor(st.points.balance || 0).toLocaleString('zh-TW') : '';
        const k = S.stores.indexOf(st);
        h += '<div class="row" style="background:none;border:0;border-bottom:1px solid var(--line,#e1e6e3);border-radius:0;margin:0"><div class="grow"><b>' + esc(st.name) + '</b> <span class="sub">' + (st.kind === 'online' ? '網路' : '實體') + pt + '</span></div>' +
          '<button class="small" data-act="storeMove" data-id="' + esc(st.id) + '" data-d="-1"' + (k === 0 ? ' disabled' : '') + '>▲</button><button class="small" data-act="storeMove" data-id="' + esc(st.id) + '" data-d="1"' + (k === S.stores.length - 1 ? ' disabled' : '') + '>▼</button>' +
          '<a class="btn small" href="#/settings/stores/' + esc(st.id) + '">編輯</a></div>';
      });
      return h + '<div class="row" style="background:none;border:0;margin:0"><div class="grow"><b>＋ 新增賣場</b></div><a class="btn small" href="#/settings/stores/new">新增</a></div></div>';
    }
    if (sec === 'cats') {
      const n = parts[2];
      if (n === 'main') return setBack('主類別', '/cats') + catEditForm(Number(parts[3]));
      if (n === 'units') {
        return setBack('單位', '/cats') + '<form class="card" data-form="units"><div class="hint">可新增「100張」「6入」這類單位。</div><div data-rows>' +
          unitList().map(u => inputRow('unit', u)).join('') + '</div><div class="btns"><button type="button" class="small" data-act="rowAdd" data-name="unit">＋ 新增單位</button></div>' +
          '<div class="btns"><button class="primary">儲存</button></div></form>';
      }
      let h = setBack('分類與單位') + '<h2>主類別</h2><div class="card" style="padding-top:2px;padding-bottom:2px">';
      catTree().forEach((c, i) => {
        h += '<div class="row" style="background:none;border:0;border-bottom:1px solid var(--line,#e1e6e3);border-radius:0;margin:0"><div class="grow"><b>' + esc(c.name) + '</b> <span class="sub">' + esc((c.subs || []).join('、')) + '</span></div><button class="small" data-act="catMove" data-id="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>▲</button><button class="small" data-act="catMove" data-id="' + i + '" data-d="1"' + (i === catTree().length - 1 ? ' disabled' : '') + '>▼</button><a class="btn small" href="#/settings/cats/main/' + i + '">改</a></div>';
      });
      h += '<div class="row" style="background:none;border:0;margin:0"><div class="grow"><b>＋ 新增主類別</b></div><a class="btn small" href="#/settings/cats/main/new">新增</a></div></div>';
      h += '<h2>單位</h2>' + setMenu('#/settings/cats/units', '商品單位', unitList().join('、'));
      return h;
    }
    if (sec === 'search') {
      return setBack('搜尋與比價') + '<form class="card" data-form="bigGo"><label>BigGo 搜尋網址範本（用 {q} 代入商品名稱）</label><input name="bigGo" value="' + esc(S.settings.bigGoTemplate || '') + '">' +
        '<div class="hint">各賣場的搜尋網址範本請到「賣場與會員點數」逐一設定。</div><div class="btns"><button class="primary">儲存</button></div></form>';
    }
    if (sec === 'about') {
      return setBack('關於與更新紀錄') + '<div class="card"><div>版本 ' + VERSION + '</div><div class="sub">資料版本 ' + Core.DATA_VERSION + ' · 商品 ' + S.items.length + ' 筆 · 價格 ' + S.prices.length + ' 筆</div>' +
        '<div class="hint">各賣場的搜尋網址範本是預設值，請在手機實測，網站改版時在設定裡修改即可。</div>' +
        '<table class="tbl" style="margin-top:8px">' + CHANGELOG.map(c => '<tr><td>' + esc(c[0]) + '</td><td>' + esc(c[1]) + '</td><td>' + esc(c[2]) + '</td></tr>').join('') + '</table></div>';
    }
    return '<div class="card">找不到這個設定頁。</div>';
  }
  function catEditForm(i) {
    const tree = catTree();
    const isNew = !(i >= 0 && tree[i]);
    const c = isNew ? { name: '', subs: [] } : tree[i];
    return '<form class="card" data-form="catedit" data-id="' + (isNew ? 'new' : i) + '"><label>主類別名稱</label><input name="mainname" required value="' + esc(c.name) + '">' +
      '<input type="hidden" name="mainold" value="' + esc(c.name) + '">' +
      '<label>次類別</label><div data-rows>' + (c.subs || []).map(x => inputRow('sub', x, '<input type="hidden" name="subold" value="' + esc(x) + '">')).join('') + '</div>' +
      '<div class="btns"><button type="button" class="small" data-act="rowAdd" data-name="sub">＋ 新增次類別</button></div>' +
      '<div class="hint">改名後，已使用這個類別的商品會一起更新。</div>' +
      '<div class="btns"><button class="primary">儲存</button>' + (isNew ? '' : '<button type="button" class="danger" data-act="catDel" data-id="' + i + '">刪除主類別</button>') + '<a class="btn" href="#/settings/cats">取消</a></div></form>';
  }

  /* ---------- 匯出入 ---------- */
  function download(name, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return blob.size;
  }
  function currentDump(photos) {
    const settings = {};
    SETTING_KEYS.forEach(k => { if (S.settings[k] !== undefined) settings[k] = S.settings[k]; });
    const db = { settings };
    TABLES.forEach(t => { db[t] = S[t]; });
    return Core.buildExport(db, { photos });
  }
  async function doExport(photos) {
    const text = JSON.stringify(currentDump(photos));
    const size = download('shopping_' + Core.stamp() + '.json', text);
    await setSetting('lastExport', Date.now());
    toast('已匯出（' + (size / 1024 < 1024 ? Math.round(size / 1024) + ' KB' : (size / 1048576).toFixed(1) + ' MB') + '）');
    render();
  }
  async function doImport(file, mode) {
    let data;
    try { data = Core.migrate(JSON.parse(await file.text())); }
    catch (e) { toast('匯入失敗：' + e.message); return; }
    if (mode === 'replace' && !confirm('取代會清除目前所有資料，確定嗎？')) return;
    download('shopping_before_import_' + Core.stamp() + '.json', JSON.stringify(currentDump(true)));
    if (mode === 'replace') {
      for (const t of TABLES) {
        await idbClear(t);
        S[t] = [];
        for (const row of data[t]) await save(t, row);
      }
      for (const k of SETTING_KEYS) if (data.settings[k] !== undefined) await setSetting(k, data.settings[k]);
      await setSetting('cart', { storeId: '', lines: [], disabled: [] });
      toast('已取代為備份內容');
    } else {
      const cur = {}; TABLES.forEach(t => { cur[t] = S[t]; });
      const { data: merged, stat } = Core.mergeData(cur, data);
      for (const t of TABLES) for (const row of merged[t]) if (!S[t].some(x => x === row)) await save(t, row);
      toast('合併完成：新增 ' + stat.added + ' 筆，略過 ' + stat.skipped + ' 筆重複');
    }
    applyTheme();
    render();
  }

  /* ---------- 掃碼 ---------- */
  let scanStream = null, scanTimer = null;
  async function startScan() {
    if (!('BarcodeDetector' in window)) { toast('這個瀏覽器不支援相機掃碼，請手動輸入條碼'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('無法使用相機（需要 HTTPS 網址）'); return; }
    try {
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) { toast('無法開啟相機，請確認已允許相機權限'); return; }
    const v = $('#scanVideo'); v.srcObject = scanStream; await v.play().catch(() => {});
    $('#scan').classList.add('on');
    let formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'];
    try { const sup = await BarcodeDetector.getSupportedFormats(); formats = formats.filter(f => sup.includes(f)); } catch (e) { /* 使用預設 */ }
    const det = new BarcodeDetector({ formats });
    let busy = false;
    scanTimer = setInterval(async () => {
      if (busy) return; busy = true;
      try {
        const codes = await det.detect(v);
        if (codes.length && codes[0].rawValue) { const code = codes[0].rawValue; stopScan(); if (navigator.vibrate) navigator.vibrate(60); handleCode(code); }
      } catch (e) { /* 單次失敗忽略 */ }
      busy = false;
    }, 250);
  }
  function stopScan() {
    clearInterval(scanTimer); scanTimer = null;
    if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
    $('#scan').classList.remove('on');
  }
  function handleCode(code) {
    code = String(code).trim();
    if (!code) return;
    const it = S.items.find(i => i.barcode === code);
    if (it) go('#/item/' + it.id);
    else { toast('資料庫沒有這個條碼，請新增商品'); go('#/edit/new?barcode=' + encodeURIComponent(code)); }
  }

  /* ---------- 主題 ---------- */
  function applyTheme() {
    const t = S.settings.theme || 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', async e => {
    if (e.target.id === 'sheet') { closeSheet(); return; }
    if (e.target.closest('[data-fabsearch]')) { if (fabLong) { fabLong = false; return; } openSearch(defaultSearchStore()); return; }
    const cp = e.target.closest('[data-copy]'); if (cp) copyText(cp.dataset.copy);
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act, id = el.dataset.id;
    try {
      if (act === 'scan') startScan();
      else if (act === 'addCart') await addToCart(id);
      else if (act === 'delItem') {
        if (confirm('刪除這個商品與它的價格紀錄？')) {
          await remove('items', id);
          for (const p of S.prices.filter(x => x.itemId === id)) await remove('prices', p.id);
          for (const p of S.refPrices.filter(x => x.itemId === id)) await remove('refPrices', p.id);
          for (const p of S.storeLinks.filter(x => x.itemId === id)) await remove('storeLinks', p.id);
          for (const p of S.promoItems.filter(x => x.itemId === id)) await remove('promoItems', p.id);
          const c = cart(); c.lines = c.lines.filter(l => l.itemId !== id); await setSetting('cart', c);
          toast('已刪除'); go('#/');
        }
      }
      else if (act === 'delPrice') { if (confirm('刪除這筆價格？')) { await remove('prices', id); render(); } }
      else if (act === 'delRef') { await remove('refPrices', id); render(); }
      else if (act === 'bind') {
        const sid = el.dataset.store, lid = id + '|' + sid;
        const cur = S.storeLinks.find(x => x.id === lid);
        const url = prompt('貼上 ' + storeName(sid) + ' 的商品頁網址（留空可解除綁定）', cur ? cur.url : '');
        if (url === null) return;
        if (!url.trim()) { if (cur) await remove('storeLinks', lid); }
        else if (!Core.isHttpUrl(url.trim())) { toast('網址必須以 http 或 https 開頭'); return; }
        else await save('storeLinks', { id: lid, itemId: id, storeId: sid, url: url.trim() });
        render();
      }
      else if (act === 'cartQty') {
        const c = cart(), l = c.lines[Number(el.dataset.i)];
        l.qty = Math.max(1, Number(l.qty) + Number(el.dataset.d));
        await setSetting('cart', c); render();
      }
      else if (act === 'cartDel') { const c = cart(); c.lines.splice(Number(el.dataset.i), 1); await setSetting('cart', c); render(); }
      else if (act === 'cartClear') { if (confirm('清空購物車？')) { const c = cart(); c.lines = []; await setSetting('cart', c); render(); } }
      else if (act === 'checkout') await checkout();
      else if (act === 'copyLink') {
        const link = location.origin + location.pathname + '#/record/' + id;
        try { await navigator.clipboard.writeText(link); toast('已複製連結'); } catch (err) { prompt('複製這個連結', link); }
      }
      else if (act === 'delRecord') { if (confirm('刪除這筆購物紀錄？')) { await remove('records', id); go('#/records'); } }
      else if (act === 'openGoogle') { openGoogle(); closeSheet(); }
      else if (act === 'openSearch') { openSearch(storeById(el.dataset.store)); closeSheet(); }
      else if (act === 'closeSheet') closeSheet();
      else if (act === 'pcat') { promoCat = el.dataset.v || ''; promoSub = ''; render(); }
      else if (act === 'psub') { promoSub = el.dataset.v || ''; render(); }
      else if (act === 'psort') { promoSort = el.dataset.v || 'store'; render(); }
      else if (act === 'cat') { homeCat = el.dataset.v || ''; homeSub = ''; render(); }
      else if (act === 'subcat') { homeSub = el.dataset.v || ''; render(); }
      else if (act === 'stepItem') stepItem(Number(el.dataset.d));
      else if (act === 'reorder') { reorderMode = !reorderMode; render(); }
      else if (act === 'secMove') {
        const order = sectionOrder(), k = el.dataset.k, i = order.indexOf(k), j = i + Number(el.dataset.d);
        if (i >= 0 && j >= 0 && j < order.length) {
          order.splice(i, 1); order.splice(j, 0, k);
          await setSetting('itemOrder', order); render();
        }
      }
      else if (act === 'resetOrder') { await setSetting('itemOrder', DEFAULT_ORDER.slice()); toast('已還原商品頁區塊順序'); render(); }
      else if (act === 'rowMove') {
        const row = el.closest('.inrow'), d = Number(el.dataset.d);
        if (d < 0 && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
        if (d > 0 && row.nextElementSibling) row.parentNode.insertBefore(row.nextElementSibling, row);
      }
      else if (act === 'batchToggle') { batchMode = !batchMode; batchSel.clear(); render(); }
      else if (act === 'batchAll') { homeList().forEach(i => batchSel.add(i.id)); render(); }
      else if (act === 'homeNew') {
        const code = String((document.querySelector('form[data-form=barcode] [name=code]') || {}).value || '').replace(/\s+/g, '');
        go('#/edit/new' + (code ? '?barcode=' + encodeURIComponent(code) : ''));
      }
      else if (act === 'storeMove') {
        const ids = S.stores.map(x => x.id), i = ids.indexOf(id), j = i + Number(el.dataset.d);
        if (i >= 0 && j >= 0 && j < ids.length) { const t = ids[i]; ids[i] = ids[j]; ids[j] = t; await setSetting('storeOrder', ids); sortStores(); render(); }
      }
      else if (act === 'catMove') {
        const tree = catTree(), i = Number(id), j = i + Number(el.dataset.d);
        if (tree[i] && tree[j]) { const t = tree[i]; tree[i] = tree[j]; tree[j] = t; await setSetting('catTree', tree); await setSetting('categories', tree.map(x => x.name)); render(); }
      }
      else if (act === 'rowDel') { el.closest('.inrow').remove(); }
      else if (act === 'rowAdd') {
        const rows = el.closest('form').querySelector('[data-rows]');
        const d = document.createElement('div'); d.innerHTML = inputRow(el.dataset.name, '', el.dataset.name === 'sub' ? '<input type="hidden" name="subold" value="">' : '');
        rows.appendChild(d.firstChild); const inp = rows.lastChild.querySelector('input'); if (inp) inp.focus();
      }
      else if (act === 'catDel') {
        const tree = catTree(); const c = tree[Number(id)];
        if (c && confirm('刪除主類別「' + c.name + '」？已使用它的商品會保留原類別文字。')) {
          tree.splice(Number(id), 1); await setSetting('catTree', tree); await setSetting('categories', tree.map(x => x.name)); go('#/settings/cats');
        }
      }
      else if (act === 'cartEditPrice') { cartEditIdx = Number(el.dataset.i); render(); }
      else if (act === 'cartEditCancel') { cartEditIdx = null; render(); }
      else if (act === 'cartDetail') { await setSetting('cartDetail', !S.settings.cartDetail); render(); }
      else if (act === 'histEdit') { historyEdit = !historyEdit; histEditId = null; historySel.clear(); render(); }
      else if (act === 'priceEdit') { histEditId = el.dataset.id; render(); }
      else if (act === 'priceEditCancel') { histEditId = null; render(); }
      else if (act === 'histAll') {
        const ids = pricesOf(route().parts[1]).sort(byDateDesc).slice(0, 100).map(p => p.id);
        if (ids.every(x => historySel.has(x))) historySel.clear(); else ids.forEach(x => historySel.add(x));
        render();
      }
      else if (act === 'histDel') {
        if (historySel.size && confirm('刪除所選的 ' + historySel.size + ' 筆價格紀錄？')) {
          for (const pid of Array.from(historySel)) await remove('prices', pid);
          historySel.clear(); historyEdit = false; toast('已刪除'); render();
        }
      }
      else if (act === 'promoView') { promoView = el.dataset.v; render(); }
      else if (act === 'delRule') {
        if (confirm('刪除這條特價規則？')) {
          const dr = S.promoRules.find(x => x.id === id);
          await remove('promoRules', id);
          if (dr && !S.promoRules.some(x => x.id !== id && x.campaignId === dr.campaignId)) await remove('promoCampaigns', dr.campaignId);
          for (const x of S.promoItems.filter(x => x.ruleId === id)) await remove('promoItems', x.id);
          toast('已刪除'); go('#/promos');
        }
      }
      else if (act === 'delCampaign') {
        if (confirm('刪除這個檔期與底下所有規則？')) {
          for (const r of S.promoRules.filter(r => r.campaignId === id)) {
            for (const x of S.promoItems.filter(x => x.ruleId === r.id)) await remove('promoItems', x.id);
            await remove('promoRules', r.id);
          }
          await remove('promoCampaigns', id);
          toast('已刪除'); go('#/promos');
        }
      }
      else if (act === 'export') await doExport(el.dataset.photos === '1');
      else if (act === 'delStore') {
        const used = S.prices.some(p => p.storeId === id) || S.records.some(r => r.storeId === id);
        if (confirm(used ? '這個賣場已有價格或購物紀錄，刪除後紀錄會顯示為「已刪除賣場」。確定刪除？' : '刪除這個賣場？')) { await remove('stores', id); render(); }
      }
    } catch (err) { console.error(err); toast('發生錯誤：' + err.message); }
  });

  document.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const kind = f.dataset.form, id = f.dataset.id, fd = new FormData(f);
    try {
      if (kind === 'barcode') { handleCode(fd.get('code')); }
      else if (kind === 'batch') {
        if (!batchSel.size) { toast('請先勾選要修改的商品'); return; }
        const cat = String(fd.get('category') || ''), sub = String(fd.get('subcategory') || '');
        if (!cat && !confirm('主類別是「未分類」，已選 ' + batchSel.size + ' 件會變成未分類，確定嗎？')) return;
        let n = 0;
        for (const id of Array.from(batchSel)) { const it = itemById(id); if (it) { await save('items', Object.assign({}, it, { category: cat, subcategory: cat ? sub : '' })); n++; } }
        batchMode = false; batchSel.clear(); toast('已更新 ' + n + ' 件商品的類別'); render();
      }
      else if (kind === 'price') {
        const dk = fd.get('dealKind');
        let deal = null;
        if (dk) {
          const params = readParams(dk, fd);
          const err = validateParams(dk, params);
          if (err) { toast(err); return; }
          deal = Object.assign({ kind: dk }, params);
        }
        const pf = readPriceFields(fd, deal);
        if (pf.err) { toast(pf.err); return; }
        const rec = Object.assign({ id: Core.uid(), itemId: id, storeId: fd.get('storeId'), date: fd.get('date'), onSale: !!fd.get('onSale') || !!deal || pf.out.special !== undefined, note: String(fd.get('note') || '').trim(), createdAt: Date.now() }, pf.out);
        if (deal) rec.deal = deal;
        const place = String(fd.get('place') || '').trim();
        if (rec.storeId === OTHER_ID && place) rec.place = place;
        await save('prices', rec);
        await setSetting('lastStore', fd.get('storeId'));
        const it = itemById(id); if (it) { it.updatedAt = Date.now(); await save('items', it); }
        let extra = '';
        if (deal && fd.get('syncRule') && it) {
          const made = await createDealRule(it, rec.storeId, deal, rec.date, fd.get('dealEnd') || '');
          extra = made ? '，並建立特價規則' : '（已有相同的特價規則）';
        }
        toast('已記錄價格' + extra); render();
      }
      else if (kind === 'ref') {
        const price = Number(fd.get('price'));
        if (!(price >= 0)) { toast('請輸入價格'); return; }
        await save('refPrices', { id: Core.uid(), itemId: id, source: 'BigGo', price, date: fd.get('date'), note: String(fd.get('note') || '').trim() });
        toast('已記下參考價'); render();
      }
      else if (kind === 'item') {
        const barcode = String(fd.get('barcode') || '').trim();
        const name = String(fd.get('name') || '').trim();
        if (!name) { toast('請輸入名稱'); return; }
        if (barcode && S.items.some(i => i.barcode === barcode && i.id !== id)) { toast('這個條碼已經有商品了'); return; }
        const old = id ? itemById(id) : null;
        const it = Object.assign({}, old || { id: Core.uid(), createdAt: Date.now() }, {
          barcode, name, brand: String(fd.get('brand') || '').trim(), catNote: String(fd.get('catNote') || '').trim(), category: fd.get('category') || '', subcategory: fd.get('category') ? (fd.get('subcategory') || '') : '',
          size: fd.get('size') === '' ? '' : Number(fd.get('size')), unit: fd.get('unit'),
          packQty: Math.max(1, Number(fd.get('packQty')) || 1), note: String(fd.get('note') || '').trim(), updatedAt: Date.now()
        });
        if (pendingPhoto) it.photo = pendingPhoto; else if (fd.get('rmPhoto')) delete it.photo;
        pendingPhoto = null;
        await save('items', it);
        toast('已儲存'); go('#/item/' + it.id);
      }
      else if (kind === 'cartprice') {
        const c = cart(), l = c.lines[Number(f.dataset.i)];
        if (l) {
          const pv = String(fd.get('price') || '').trim(), sv = String(fd.get('special') || '').trim();
          l.price = pv === '' ? null : Number(pv); l.special = sv === '' ? null : Number(sv); l.manual = true;
          await setSetting('cart', c);
        }
        cartEditIdx = null; render();
      }
      else if (kind === 'priceedit') {
        const old = S.prices.find(x => x.id === id); if (!old) return;
        const dk = fd.get('dealKind');
        let deal = null;
        if (dk) {
          const params = readParams(dk, fd); const err = validateParams(dk, params);
          if (err) { toast(err); return; }
          deal = Object.assign({ kind: dk }, params);
        }
        const pf = readPriceFields(fd, deal);
        if (pf.err) { toast(pf.err); return; }
        const rec = Object.assign({}, old, { storeId: fd.get('storeId'), date: fd.get('date'), note: String(fd.get('note') || '').trim(), onSale: !!deal || pf.out.special !== undefined || (!!old.onSale && !old.deal && old.special === undefined) });
        delete rec.special; delete rec.noOrig; delete rec.noSingle; Object.assign(rec, pf.out);
        if (deal) rec.deal = deal; else delete rec.deal;
        const place = String(fd.get('place') || '').trim();
        if (place && rec.storeId === OTHER_ID) rec.place = place; else delete rec.place;
        await save('prices', rec);
        histEditId = null; toast('已修改價格紀錄'); render();
      }
      else if (kind === 'store') {
        const name = String(fd.get('name') || '').trim();
        if (!name) { toast('請輸入賣場名稱'); return; }
        const tpl = String(fd.get('template') || '').trim();
        if (tpl && !Core.isHttpUrl(tpl.split('{q}').join('x'))) { toast('網址範本必須以 http 或 https 開頭'); return; }
        const old = id ? storeById(id) : null;
        await save('stores', Object.assign({}, old || { id: Core.uid() }, { name, kind: fd.get('kind'), rounding: fd.get('rounding'), template: tpl, points: { on: !!fd.get('pt_on'), earnPer: Number(fd.get('pt_earn')) || 0, redeemPer: Number(fd.get('pt_redeem')) || 0, round: fd.get('pt_round') || 'floor', balance: Math.max(0, Math.floor(Number(fd.get('pt_bal')) || 0)) } }));
        toast(id ? '已儲存' : '已新增賣場'); go('#/settings/stores');
      }
      else if (kind === 'rule') {
        const type = fd.get('type');
        const params = readParams(type, fd);
        const err = validateParams(type, params);
        if (err) { toast(err); return; }
        const itemIds = fd.getAll('item');
        if (!['threshold', 'brand'].includes(type) && !itemIds.length) { toast('請至少勾選一項適用商品'); return; }
        const start = fd.get('c_start') || '', end = fd.get('c_end') || '';
        if (start && end && end < start) { toast('結束日不能早於開始日'); return; }
        const oldRule = id ? S.promoRules.find(x => x.id === id) : null;
        const old = oldRule ? S.promoCampaigns.find(x => x.id === oldRule.campaignId) : null;
        const cname = String(fd.get('c_name') || '').trim() || Core.describePromo(type, params);
        const camp = Object.assign({}, old || { id: Core.uid(), note: '' }, { storeId: fd.get('c_store'), name: cname, start, end });
        await save('promoCampaigns', camp);
        await setSetting('lastStore', camp.storeId);
        const cid = camp.id;
        const lim = Number(fd.get('limit'));
        const rule = { id: id || Core.uid(), createdAt: (oldRule && oldRule.createdAt) || Date.now(), campaignId: cid, type, params, limit: ['unitoff', 'threshold'].includes(type) ? '' : (lim > 0 ? Math.floor(lim) : '') };
        await save('promoRules', rule);
        for (const x of S.promoItems.filter(x => x.ruleId === rule.id)) await remove('promoItems', x.id);
        if (!['threshold', 'brand'].includes(type)) for (const iid of itemIds) await save('promoItems', { id: rule.id + '|' + iid, ruleId: rule.id, itemId: iid });
        toast('已儲存特價規則');
        go(fd.get('ret') || '#/promos');
      }
      else if (kind === 'campaign') {
        const name = String(fd.get('name') || '').trim();
        if (!name) { toast('請輸入檔期名稱'); return; }
        const start = fd.get('start') || '', end = fd.get('end') || '';
        if (start && end && end < start) { toast('結束日不能早於開始日'); return; }
        const old = id ? S.promoCampaigns.find(x => x.id === id) : null;
        const camp = Object.assign({}, old || { id: Core.uid() }, { storeId: fd.get('storeId'), name, start, end, note: String(fd.get('note') || '').trim() });
        await save('promoCampaigns', camp);
        toast('已儲存檔期');
        go(old ? '#/promos' : '#/rule/new?campaign=' + camp.id);
      }
      else if (kind === 'recedit') await saveRecordEdit(f);
      else if (kind === 'units') {
        const units = Array.from(new Set(fd.getAll('unit').map(x => String(x).trim()).filter(Boolean)));
        await setSetting('units', units.length ? units : UNITS.slice()); toast('已儲存'); go('#/settings/cats');
      }
      else if (kind === 'bigGo') {
        const big = String(fd.get('bigGo') || '').trim();
        if (big && !Core.isHttpUrl(big.split('{q}').join('x'))) { toast('BigGo 網址範本必須以 http 或 https 開頭'); return; }
        await setSetting('bigGoTemplate', big || Core.BIGGO_TEMPLATE); toast('已儲存'); render();
      }
      else if (kind === 'catedit') {
        const tree = catTree();
        const name = String(fd.get('mainname') || '').trim(), old = String(fd.get('mainold') || '');
        if (!name) { toast('請輸入主類別名稱'); return; }
        if (tree.some((c, k) => c.name === name && String(k) !== id)) { toast('已有同名的主類別'); return; }
        const subs = fd.getAll('sub').map(x => String(x).trim()), olds = fd.getAll('subold').map(x => String(x));
        const map = {}, list = [];
        subs.forEach((x, k) => { if (x && !list.includes(x)) { list.push(x); if (olds[k] && olds[k] !== x) map[olds[k]] = x; } });
        const node = { name, subs: list };
        if (id === 'new') tree.push(node); else tree[Number(id)] = node;
        if (id !== 'new') {
          for (const it of S.items) {
            if (it.category !== old) continue;
            const ns = it.subcategory && map[it.subcategory] ? map[it.subcategory] : it.subcategory;
            if (name !== old || ns !== it.subcategory) await save('items', Object.assign({}, it, { category: name, subcategory: ns }));
          }
          // 次類別改名／主類別改名後，特價規則裡的分類條件一併更新
          for (const r of S.promoRules) {
            const cs = r.params && r.params.cats; if (!cs || !cs.length) continue;
            const nc = cs.map(x => { const [m, sb] = String(x).split('/'); if (m !== old) return x; return name + (sb ? '/' + (map[sb] || sb) : ''); });
            if (nc.join('|') !== cs.join('|')) await save('promoRules', Object.assign({}, r, { params: Object.assign({}, r.params, { cats: nc }) }));
          }
        }
        await setSetting('catTree', tree); await setSetting('categories', tree.map(c => c.name));
        toast('已儲存'); go('#/settings/cats');
      }
      else if (kind === 'misc') {
        const tree = parseCatTree(fd.get('cats'));
        const units = String(fd.get('units') || '').split('\n').map(s => s.trim()).filter(Boolean);
        await setSetting('units', units.length ? units : UNITS.slice());
        const big = String(fd.get('bigGo') || '').trim();
        if (big && !Core.isHttpUrl(big.split('{q}').join('x'))) { toast('BigGo 網址範本必須以 http 或 https 開頭'); return; }
        await setSetting('catTree', tree.length ? tree : Core.DEFAULT_CATEGORIES.map(n => ({ name: n, subs: [] })));
        await setSetting('categories', (tree.length ? tree.map(c => c.name) : Core.DEFAULT_CATEGORIES.slice()));
        await setSetting('bigGoTemplate', big || Core.BIGGO_TEMPLATE);
        toast('已儲存'); render();
      }
    } catch (err) { console.error(err); toast('發生錯誤：' + err.message); }
  });

  function onSearchInput(e) {
    if (e.target.id === 'homeSearch') {
      if (e.isComposing) return; // 注音輸入選字中先不重繪，避免打斷輸入
      homeQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = $('#homeSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }
  }
  document.addEventListener('input', onSearchInput);
  document.addEventListener('compositionend', onSearchInput);

  document.addEventListener('change', async e => {
    const t = e.target;
    try {
      if (t.id === 'cartStore') {
        const c = cart(); c.storeId = t.value;
        c.lines.forEach(l => { if (!l.manual) { const d = c.storeId ? cartDefaultPrice(l.itemId, c.storeId) : { price: null, special: null }; l.price = d.price; l.special = d.special; } });
        await setSetting('cart', c); render();
      }
      else if (t.dataset && t.dataset.hsel !== undefined) {
        if (t.checked) historySel.add(t.dataset.hsel); else historySel.delete(t.dataset.hsel);
        render();
      }
      else if (t.dataset && t.dataset.usepts !== undefined) {
        const c = cart(); c.usePoints = t.checked; await setSetting('cart', c); render();
      }
      else if (t.dataset && t.dataset.ruletoggle !== undefined) {
        const c = cart(), d = c.disabled || [], rid = t.dataset.ruletoggle;
        c.disabled = t.checked ? d.filter(x => x !== rid) : d.concat([rid]);
        await setSetting('cart', c); render();
      }
      else if (t.matches && t.matches('[data-dealsel]')) {
        const f = t.closest('form');
        f.querySelectorAll('[data-deal]').forEach(e => { e.hidden = e.dataset.deal !== t.value; });
        const ds = f.querySelector('[data-dealsync]'); if (ds) ds.hidden = !t.value;
      }
      else if (t.matches && t.matches('form[data-form=price] select[name=storeId], form[data-form=priceedit] select[name=storeId]')) {
        const w = t.closest('form').querySelector('[data-otherwrap]'); if (w) w.hidden = t.value !== OTHER_ID;
      }
      else if (t.matches && t.matches('select[data-catsel]')) {
        const sub = t.closest('form').querySelector('select[name=subcategory]');
        const n = catTree().find(x => x.name === t.value);
        sub.innerHTML = '<option value="">（無）</option>' + ((n && n.subs) || []).map(x => '<option>' + esc(x) + '</option>').join('');
      }
      else if (t.matches && t.matches('input[data-bsel]')) {
        if (t.checked) batchSel.add(t.value); else batchSel.delete(t.value);
        const n = $('#batchCount'); if (n) n.textContent = batchSel.size;
      }
      else if (t.id === 'wholeOff') { const c = cart(); c.wholeOff = Math.max(0, Number(t.value) || 0); await setSetting('cart', c); render(); }
      else if (t.id === 'cartDetailSet') { await setSetting('cartDetail', t.checked); }
      else if (t.id === 'cartDate') { const c = cart(); c.date = t.value || Core.todayStr(); await setSetting('cart', c); render(); }
      else if (t.id === 'cartPlace') { const c = cart(); c.place = t.value; await setSetting('cart', c); }
      else if (t.matches && t.matches('[data-campsel]')) {
        t.closest('form').querySelector('[data-newcamp]').hidden = t.value !== '__new';
      }
      else if (t.matches && t.matches('[data-brandmode]')) {
        t.closest('form').querySelectorAll('[data-bm]').forEach(e => { e.hidden = e.dataset.bm !== t.value; });
      }
      else if (t.matches && t.matches('[data-typesel]')) {
        const f = t.closest('form');
        f.querySelectorAll('[data-ptype]').forEach(e => { e.hidden = e.dataset.ptype !== t.value; });
        f.querySelector('[data-limitwrap]').hidden = ['unitoff', 'threshold'].includes(t.value);
        f.querySelector('[data-itempick]').hidden = ['threshold', 'brand'].includes(t.value);
      }
      else if (t.id === 'theme') { await setSetting('theme', t.value); applyTheme(); }
      else if (t.id === 'readOnly') { await setSetting('readOnly', t.checked); toast(t.checked ? '已啟用唯讀模式' : '已關閉唯讀模式'); render(); }
      else if (t.id === 'backupDays') { await setSetting('backupDays', Math.max(1, Number(t.value) || 14)); toast('已儲存'); }
      else if (t.id === 'importFile' && t.files[0]) { await doImport(t.files[0], $('#importMode').value); t.value = ''; }
      else if (t.id === 'photoFile' && t.files[0]) {
        try {
          pendingPhoto = await resizeImage(t.files[0]);
          const p = $('#photoPrev'); p.src = pendingPhoto; p.style.display = 'block';
        } catch (err) { toast(err.message); }
      }
    } catch (err) { console.error(err); toast('發生錯誤：' + err.message); }
  });

  // 商品篩選（特價規則表單、特價頁搜尋）
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.filter === 'itemPick') {
      const q = t.value.trim().toLowerCase();
      t.closest('[data-itempick]').querySelectorAll('label[data-name]').forEach(l => { l.hidden = !!q && !l.dataset.name.includes(q); });
    } else if (t.id === 'promoSearch') {
      if (e.isComposing) return;
      promoQuery = t.value;
      const pos = t.selectionStart;
      render();
      const el = $('#promoSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }
  });
  document.addEventListener('compositionend', e => {
    if (e.target.id === 'promoSearch') {
      promoQuery = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const el = $('#promoSearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    }
  });

  // 商品頁左右滑動切換上一筆／下一筆
  let sx = null, sy = null;
  document.addEventListener('touchstart', e => {
    const z = e.target.closest && e.target.closest('#swipeZone');
    if (!z || e.touches.length !== 1) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (sx === null) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && Math.abs(dx) > Math.abs(dy) * 1.5) stepItem(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ---------- 商品編輯頁：浮動查價鈕（點一下查預設賣場，長按選其他賣場） ---------- */
  function searchStores() { return S.stores.filter(s => s.id !== OTHER_ID && s.template); }
  function defaultSearchStore() {
    const l = searchStores();
    return l.find(s => s.name === '全聯') || l[0] || null;
  }
  function searchFabHtml() {
    const s = defaultSearchStore();
    if (!s) return '';
    return '<div class="hint">右下角的放大鏡會用上面輸入的名稱（沒填名稱就用條碼）到預設賣場查價；長按可換其他賣場。</div><div style="height:72px"></div>' +
      '<button type="button" class="fab fab-search" data-fabsearch aria-label="查價（預設' + esc(s.name) + '，長按換賣場）"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg></button>';
  }
  function openSearch(store) {
    if (!store) return;
    const nameEl = document.querySelector('form[data-form=item] [name=name]');
    const bcEl = document.querySelector('form[data-form=item] [name=barcode]');
    const kw = (nameEl && nameEl.value.trim()) || (bcEl && bcEl.value.trim()) || '';
    if (!kw) { toast('請先輸入商品名稱或條碼，再查價'); return; }
    const url = Core.searchUrl(store.template, kw);
    if (!Core.isHttpUrl(url)) { toast(store.name + ' 的搜尋網址範本有誤，請到設定修改'); return; }
    copyText(store.template.includes('pxgo.com.tw') ? kw : '');
    window.open(url, '_blank', 'noopener');
  }
  function copyText(t) {
    if (!t) return;
    try { navigator.clipboard.writeText(t).then(() => toast('已複製「' + t + '」，若搜尋框是空的就貼上'), () => {}); } catch (e) { /* 不支援就略過 */ }
  }
  function openGoogle() {
    const nameEl = document.querySelector('form[data-form=item] [name=name]');
    const bcEl = document.querySelector('form[data-form=item] [name=barcode]');
    const brEl = document.querySelector('form[data-form=item] [name=brand]');
    const name = (nameEl && nameEl.value.trim()) || '', br = (brEl && brEl.value.trim()) || '';
    const kw = name ? (br && !name.includes(br) ? br + ' ' : '') + name : (bcEl && bcEl.value.trim()) || '';
    if (!kw) { toast('請先輸入商品名稱或條碼，再查價'); return; }
    window.open('https://www.google.com/search?q=' + encodeURIComponent(kw), '_blank', 'noopener');
  }
  function showSearchSheet() {
    const sh = $('#sheet');
    sh.innerHTML = '<div class="sheet-card"><b>到哪個賣場查價？</b>' +
      searchStores().map(s => '<button type="button" data-act="openSearch" data-store="' + esc(s.id) + '">' + esc(s.name) + '</button>').join('') +
      '<button type="button" data-act="openGoogle">Google 搜尋</button>' +
      '<button type="button" data-act="closeSheet">取消</button></div>';
    sh.hidden = false;
  }
  function closeSheet() { const sh = $('#sheet'); if (sh) { sh.hidden = true; sh.innerHTML = ''; } }
  let fabTimer = null, fabLong = false;
  document.addEventListener('pointerdown', e => {
    fabLong = false;
    const b = e.target.closest && e.target.closest('[data-fabsearch]');
    if (!b) return;
    clearTimeout(fabTimer);
    fabTimer = setTimeout(() => { fabLong = true; showSearchSheet(); if (navigator.vibrate) navigator.vibrate(30); }, 550);
  });
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => clearTimeout(fabTimer)));
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-fabsearch]')) e.preventDefault(); });
  // 內容改變（換頁）時一併關閉選單
  window.addEventListener('hashchange', closeSheet);
  // 賣場連結收合區：記住展開狀態，重繪時不會自己收起來
  document.addEventListener('toggle', e => {
    if (e.target.dataset && e.target.dataset.det === 'links') linksOpen = e.target.open;
  }, true);

  $('#scanClose').addEventListener('click', stopScan);
  window.addEventListener('hashchange', () => { stopScan(); render(); });

  /* ---------- 啟動 ---------- */
  (async function init() {
    try {
      if (!window.indexedDB) throw new Error('此瀏覽器不支援本機資料庫');
      idb = await openDB();
      await loadAll();
      await seed();
      applyTheme();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      render();
    } catch (e) {
      $('#view').innerHTML = '<div class="card">啟動失敗：' + esc(e.message) + '<div class="hint">私密瀏覽模式下可能無法使用本機資料庫。</div></div>';
      console.error(e);
    }
  })();
})();
