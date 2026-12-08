/* hf-plus: 구매 전환 기능 (레이어드랩 공통). 상품 상세에 할인 마감 시계, 남은 수량, 옵션별 가격표를 붙인다.
   숫자는 카페24 상품 페이지에 있는 실제 값(재고, 옵션 가격)과 판매자가 정한 마감 시각만 쓴다.
   설정 파일: /layout/basic/js/hf-plus-config.js (window.HF_PLUS = {...}) */
(function () {
  var DEF = {
    deal: { on: false, mode: 'daily', time: '23:59', date: '', only: 'sale', label: '할인 마감까지' },
    stock: { on: false, max: 10 },
    optTable: { on: false }
  };
  function merge(a, b) { var o = {}; for (var k in a) o[k] = (b && b[k] && typeof a[k] === 'object') ? merge(a[k], b[k]) : (b && b[k] != null ? b[k] : a[k]); return o; }
  function cfg() { return merge(DEF, window.HF_PLUS || {}); }
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(t) { return Number(String(t || '').replace(/[^0-9.]/g, '')) || 0; }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }
  var EDITING = function () { return !!window.PAWLO_EDITING; };

  function css() {
    if (document.getElementById('hfp-css')) return;
    var s = document.createElement('style'); s.id = 'hfp-css';
    s.textContent = '.hfp{--hfp:var(--point,var(--c-point,var(--accent,#111)));margin:14px 0;font-size:14px;line-height:1.5;word-break:keep-all}' +
      '.hfp-deal{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid var(--hfp);color:var(--hfp)}' +
      '.hfp-deal b{font-weight:600}.hfp-deal em{font-style:normal;font-variant-numeric:tabular-nums;font-weight:700;margin-left:auto;letter-spacing:.02em}' +
      '.hfp-stock p{margin:0 0 6px;color:#222}.hfp-stock p b{color:var(--hfp)}.hfp-stock span{display:block;height:4px;background:#eee}.hfp-stock i{display:block;height:100%;background:var(--hfp)}' +
      '.hfp-opt{border-top:1px solid #222}.hfp-opt caption{text-align:left;font-weight:600;padding:0 0 8px;color:#222}.hfp-opt table{width:100%;border-collapse:collapse}' +
      '.hfp-opt td{padding:8px 0;border-bottom:1px solid #eee;color:#333}.hfp-opt td:last-child{text-align:right;font-variant-numeric:tabular-nums}.hfp-opt tr.out td{color:#aaa;text-decoration:line-through}' +
      '.hfp-ex{display:inline-block;margin-left:6px;padding:0 6px;font-size:11px;color:#fff;background:#888;vertical-align:1px}';
    document.head.appendChild(s);
  }
  function box() { return $('.pw-detail .infoArea') || $('.xans-product-detail .infoArea') || $('.infoArea'); }
  function stockData() {
    try { var d = window.option_stock_data; if (typeof d === 'string') d = JSON.parse(d); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
  }
  function hasDiscount() {
    var c = $('#span_product_price_custom'), p = num(window.product_price);
    if ($('#span_product_price_sale') && num($('#span_product_price_sale').textContent)) return true;
    return !!(c && p && num(c.textContent) > p);
  }
  function rm(id) { var o = document.getElementById(id); if (o) o.parentNode.removeChild(o); }

  /* 1. 할인 마감 시계 */
  function deal(c, b) {
    rm('hfp-deal'); clearInterval(window.__hfpT);
    var o = c.deal; if (!o.on) return;
    if (o.only === 'sale' && !hasDiscount() && !EDITING()) return;
    function target() {
      var now = new Date();
      if (o.mode === 'date') { var d = new Date(o.date); return isNaN(d) ? null : d; }
      var p = String(o.time || '23:59').split(':'), t = new Date(now); t.setHours(Number(p[0]) || 0, Number(p[1]) || 0, 59, 999);
      if (t < now) t.setDate(t.getDate() + 1); return t;
    }
    var el = document.createElement('div'); el.id = 'hfp-deal'; el.className = 'hfp hfp-deal';
    var price = $('.xans-product-detaildesign', b); b.insertBefore(el, price ? price.nextSibling : b.firstChild);
    function f(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var end = target(), s = end ? Math.floor((end - new Date()) / 1000) : -1;
      if (s < 0) { el.style.display = 'none'; clearInterval(window.__hfpT); return; }
      var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
      el.innerHTML = '<b>' + esc(o.label || '할인 마감까지') + '</b><em>' + (d ? d + '일 ' : '') + f(h) + ':' + f(Math.floor(s % 3600 / 60)) + ':' + f(s % 60) + '</em>';
    }
    tick(); window.__hfpT = setInterval(tick, 1000);
  }
  /* 2. 남은 수량 (카페24 재고 관리를 켠 상품만) */
  function stock(c, b, d) {
    rm('hfp-stock'); var o = c.stock; if (!o.on) return;
    var left = null, ex = false;
    if (d) {
      var used = false, sum = 0;
      for (var k in d) { var v = d[k]; if (v.use_stock && v.is_selling !== 'F') { used = true; sum += Math.max(0, Number(v.stock_number) || 0); } }
      if (used) left = sum;
    }
    if (left == null && EDITING()) { left = Math.max(1, Math.round((o.max || 10) * 0.3)); ex = true; }
    if (left == null || left <= 0 || left > (o.max || 10)) return;
    var el = document.createElement('div'); el.id = 'hfp-stock'; el.className = 'hfp hfp-stock';
    el.innerHTML = '<p>남은 수량 <b>' + left + '개</b>' + (ex ? '<span class="hfp-ex" style="display:inline-block;height:auto;background:#888">예시</span>' : '') + '</p><span><i style="width:' + Math.max(6, Math.round(left / (o.max || 10) * 100)) + '%"></i></span>';
    var anchor = $('#totalProducts', b) || $('.xans-product-option', b);
    b.insertBefore(el, anchor || null);
  }
  /* 3. 옵션별 가격표 (옵션마다 가격이 다를 때만) */
  function optTable(c, b, d) {
    rm('hfp-opt'); if (!c.optTable.on || !d) return;
    var rows = [], prices = {};
    for (var k in d) { var v = d[k]; if (v.is_display === 'F') continue; var name = (v.option_value_orginal || [v.option_value]).join(' / '); var pr = Number(v.option_price) || 0; prices[pr] = 1; rows.push({ n: name, p: pr, out: v.is_selling === 'F' || (v.use_stock && Number(v.stock_number) <= 0 && v.use_soldout === 'T') }); }
    if (rows.length < 2 || Object.keys(prices).length < 2) return;
    var el = document.createElement('div'); el.id = 'hfp-opt'; el.className = 'hfp hfp-opt';
    el.innerHTML = '<table><caption>옵션별 가격</caption>' + rows.map(function (r) { return '<tr' + (r.out ? ' class="out"' : '') + '><td>' + esc(r.n) + (r.out ? ' (품절)' : '') + '</td><td>' + won(r.p) + '</td></tr>'; }).join('') + '</table>';
    var anchor = $('#totalProducts', b) || $('.xans-product-option', b);
    b.insertBefore(el, anchor || null);
  }
  function apply(next) {
    if (next) window.HF_PLUS = next;
    var b = box(); if (!b) return; css();
    var c = cfg(), d = stockData();
    deal(c, b); stock(c, b, d); optTable(c, b, d);
  }
  window.HFPLUS = { apply: apply, cfg: cfg };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { apply(); }); else apply();

  /* ---------- 편집툴 (관리자 편집 화면의 [매출 기능] 탭에 카드 추가) ---------- */
  function editor() {
    var pwe = document.getElementById('pwe'); if (!pwe) return;
    var work = cfg(), dirty = false;
    var DEMO = !!window.PAWLO_DEMO, tries2 = 0;
    function frame() { var f = document.querySelector('iframe[src*="=frame"]'); return f && f.contentWindow; }
    function push() { var w = frame(); if (w && w.HFPLUS) w.HFPLUS.apply(JSON.parse(JSON.stringify(work))); }
    function get(p) { return p.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, work); }
    function set(p, v) { var ks = p.split('.'), o = work; for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; }
    function sw(p) { return '<label class="sw"><input type="checkbox" data-hfp="' + p + '"' + (get(p) ? ' checked' : '') + '><i></i></label>'; }
    function inp(label, p, type, extra) { return '<label class="f"><span>' + label + '</span><input type="' + (type || 'text') + '" data-hfp="' + p + '" value="' + esc(get(p)) + '"' + (extra || '') + '></label>'; }
    function seg(p, opts) { return '<div class="seg" style="margin-top:6px">' + opts.map(function (o) { return '<button type="button" data-hfps="' + p + '" data-v="' + o[0] + '"' + (get(p) === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
    function html() {
      var d = work.deal;
      return '<div class="card"><div class="row" style="border:0;padding-top:0"><span><b>할인 마감 시계</b><br><small style="color:#888">상품 상세 가격 아래</small></span>' + sw('deal.on') + '</div>' +
        seg('deal.mode', [['daily', '매일 같은 시각에 마감'], ['date', '날짜를 정해 마감']]) +
        (d.mode === 'date' ? inp('마감 날짜·시각', 'deal.date', 'datetime-local') : inp('매일 마감 시각', 'deal.time', 'time')) +
        seg('deal.only', [['sale', '할인 중인 상품만'], ['all', '모든 상품']]) + inp('앞에 붙는 글', 'deal.label') +
        '<p class="note">"할인 마감까지 05:12:30"처럼 남은 시간이 보여요. 마감이 지나면 저절로 사라져요. 실제 할인 기간과 같게 정해 주세요.</p></div>' +
        '<div class="card"><div class="row" style="border:0;padding-top:0"><span><b>남은 수량 표시</b><br><small style="color:#888">카페24 재고 관리를 켠 상품만</small></span>' + sw('stock.on') + '</div>' +
        inp('이 개수 이하로 남으면 보여 주기', 'stock.max', 'number', ' min="1"') +
        '<p class="note">카페24 상품 관리에 적은 실제 재고로 "남은 수량 3개"를 보여 줘요. 재고 관리를 안 쓰는 상품에는 보이지 않아요. 편집 화면에서만 예시로 보여 드려요.</p></div>' +
        '<div class="card"><div class="row" style="border:0;padding:0"><span><b>옵션별 가격표</b><br><small style="color:#888">옵션마다 가격이 다른 상품만</small></span>' + sw('optTable.on') + '</div>' +
        '<p class="note">용량·구성처럼 옵션마다 가격이 다르면 옵션 고르는 칸 위에 가격표가 보여요. 품절 옵션은 줄을 그어 보여 줘요.</p></div>';
    }
    function mount() {
      if (!document.querySelector('#pwe nav button[data-tab="sales"].on')) return;
      var body = pwe.querySelector('.pbody') || document.querySelector('#pwe [data-body]') || null;
      var host = document.getElementById('hfp-cards');
      if (host && document.contains(host)) return;
      var first = pwe.querySelector('.card'); if (!first) return;
      host = document.createElement('div'); host.id = 'hfp-cards';
      host.innerHTML = '<p style="margin:0 0 8px;font-weight:600">구매를 돕는 표시</p>' + html();
      first.parentNode.insertBefore(host, first);
    }
    function redraw() { var h = document.getElementById('hfp-cards'); if (h) h.innerHTML = '<p style="margin:0 0 8px;font-weight:600">구매를 돕는 표시</p>' + html(); }
    document.addEventListener('input', function (e) { var p = e.target.getAttribute && e.target.getAttribute('data-hfp'); if (!p) return; set(p, e.target.type === 'checkbox' ? e.target.checked : (e.target.type === 'number' ? Number(e.target.value) : e.target.value)); dirty = true; push(); }, true);
    document.addEventListener('change', function (e) { var p = e.target.getAttribute && e.target.getAttribute('data-hfp'); if (!p || e.target.type !== 'checkbox') return; set(p, e.target.checked); dirty = true; push(); }, true);
    document.addEventListener('click', function (e) {
      var s = e.target.closest && e.target.closest('[data-hfps]');
      if (s) { set(s.getAttribute('data-hfps'), s.getAttribute('data-v')); dirty = true; redraw(); push(); return; }
      var b = e.target.closest && e.target.closest('button');
      if (b && /^저장하기$/.test(b.textContent.trim()) && dirty && !DEMO) { tries2 = 0; setTimeout(save, 1500); }
    }, true);
    function save() {
      var no = null, seg = '_skin_' + location.pathname.split('/')[1];
      try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.slice(-seg.length) === seg) no = localStorage.getItem(k); } } catch (e) {}
      if (!no) { if (tries2++ < 20) setTimeout(save, 1000); return; }
      var f = '/layout/basic/js/hf-plus-config.js';
      var content = '/* 편집툴 [매출 기능]에서 저장돼요 */\nwindow.HF_PLUS = ' + JSON.stringify(work) + ';\n';
      fetch('/exec/admin/editor/fileOpen?skin_no=' + no + '&file=' + encodeURIComponent(f), { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (base) {
        var p = new URLSearchParams();
        Object.keys(base).forEach(function (k) { if (k === 'content' || k === 'bComplete') return; var v = base[k]; p.append(k, v === null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v))); });
        p.set('file', f); if (base.bComplete === false) { p.set('new_file', '1'); p.set('original', ''); p.set('first_cont', ''); p.delete('hash'); }
        p.set('content', content); p.set('editing', 'true');
        return fetch('/exec/admin/editor/fileSave?skin_no=' + no, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: p.toString() });
      }).then(function () { dirty = false; });
    }
    new MutationObserver(mount).observe(pwe, { childList: true, subtree: true });
    mount();
  }
  var tries = 0; (function wait() { if (document.getElementById('pwe')) editor(); else if (tries++ < 40) setTimeout(wait, 500); })();
})();
