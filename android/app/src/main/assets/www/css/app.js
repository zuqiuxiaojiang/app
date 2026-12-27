/* ============================================================
 * 生产消耗报表Pro · 主逻辑
 * ============================================================ */
(function () {
  'use strict';

  var LS_MONTHS = 'xm_months_v1';
  var LS_CUR = 'xm_current_v1';
  var LS_STD = 'xm_standard_v1';

  var S = {
    months: {},
    currentId: null,
    std: JSON.parse(JSON.stringify(Core.DEFAULT_STANDARD)),
    edit: { team: '甲', id: null },
    tab: 'entry'
  };

  /* ---------------- 存储 ---------------- */
  function save() {
    try {
      localStorage.setItem(LS_MONTHS, JSON.stringify(S.months));
      localStorage.setItem(LS_CUR, S.currentId || '');
      localStorage.setItem(LS_STD, JSON.stringify(S.std));
    } catch (e) { toast('保存失败：存储空间不足'); }
  }
  function load() {
    try {
      S.months = JSON.parse(localStorage.getItem(LS_MONTHS) || '{}');
      S.currentId = localStorage.getItem(LS_CUR) || '';
      var st = JSON.parse(localStorage.getItem(LS_STD) || 'null');
      if (st) S.std = Object.assign(JSON.parse(JSON.stringify(Core.DEFAULT_STANDARD)), st);
    } catch (e) { S.months = {}; }
  }
  function curMonth() {
    var d = new Date();
    if (!S.currentId || !S.months[S.currentId]) {
      var m = Core.blankMonth(d.getFullYear(), d.getMonth() + 1);
      S.months[m.id] = m; S.currentId = m.id; save();
    }
    return S.months[S.currentId];
  }
  function monthList() {
    return Object.keys(S.months).map(function (k) { return S.months[k]; })
      .sort(function (a, b) { return (b.year * 100 + b.month) - (a.year * 100 + a.month); });
  }

  /* ---------------- 工具 ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = String(txt);
    return e;
  }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function f1(n) { return n === null || n === undefined || isNaN(n) ? '—' : (Math.round(n * 10) / 10).toFixed(1); }
  function f2(n) { return n === null || n === undefined || isNaN(n) ? '—' : (Math.round(n * 100) / 100).toFixed(2); }
  function f3(n) { return n === null || n === undefined || isNaN(n) ? '—' : (Math.round(n * 1000) / 1000).toFixed(3); }
  function fi(n) { return n === null || n === undefined || isNaN(n) ? '—' : String(Math.round(n)); }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }
  function confirmBox(msg) { return window.confirm(msg); }
  function todayStr() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function vibrate() { try { navigator.vibrate && navigator.vibrate(15); } catch (e) {} }

  /* ---------------- 录入页 ---------------- */
  function renderEntry() {
    /* 月份切换器（原月份页功能，已并入录入页） */
    var d0 = new Date();
    var ml = monthList().length ? monthList() : [{ id: S.currentId, name: (curMonth().name || (d0.getFullYear() + '年' + (d0.getMonth() + 1) + '月')) }];
    var ms = el('select', 'month-sel');
    ml.forEach(function (x) {
      var o = el('option', null, x.name + (Core.TEAMS.reduce(function (a, t) { return a + ((x.teams || {})[t] || []).length; }, 0) + '条'));
      o.value = x.id; if (x.id === S.currentId) o.selected = true; ms.appendChild(o);
    });
    ms.onchange = function () {
      S.currentId = ms.value; save(); renderAll();
      toast('已切换到 ' + (S.months[ms.value] || {}).name);
    };
    var bNm = el('button', 'btn', '新建月');
    bNm.onclick = function () {
      var n = Core.blankMonth(d0.getFullYear(), d0.getMonth() + 1);
      if (monthList().filter(function (x) { return x.name === n.name; })[0]) { toast('该月份已存在'); return; }
      S.months[n.id] = n; S.currentId = n.id; save(); renderAll(); toast('已创建 ' + n.name);
    };
    var bBk = el('button', 'btn', '备份');
    bBk.onclick = function () { backupAll(); };
    var bRs = el('button', 'btn danger', '清空本月');
    bRs.onclick = function () {
      if (confirmBox('确定清空 ' + curMonth().name + ' 的全部记录？')) {
        var c = curMonth(); c.teams = Core.teamBlank();
        c.extra = { hygiene: {}, discipline: {}, safety: {}, other: {} };
        c.updatedAt = Date.now(); save(); renderAll(); toast('已清空');
      }
    };
    var mbar = el('div', 'toolbar month-bar');
    mbar.appendChild(ms); mbar.appendChild(bNm); mbar.appendChild(bBk); mbar.appendChild(bRs);
    box.appendChild(mbar);

    var m = curMonth();
    var ebox = $('#entryBox'); ebox.innerHTML = '';
    var ranks = Core.computeRanks(m, S.std);

    // 工具条
    var bar = el('div', 'toolbar');
    var bAdd = el('button', 'btn primary', '＋ 新增记录');
    bAdd.onclick = function () { openEditor(S.edit.team, null); };
    var bCsv = el('button', 'btn', '导出CSV');
    bCsv.onclick = exportCSV;
    var bXls = el('button', 'btn', '导出Excel');
    bXls.onclick = exportExcel;
    var bImp = el('button', 'btn', '导入');
    bImp.onclick = function () { $('#impFile').click(); };
    var bMore = el('button', 'btn', '导出JS/JSON ▾');
    bMore.onclick = function (ev) {
      ev.stopPropagation();
      var old = $('#moreMenu'); if (old) { old.remove(); return; }
      var menu = el('div', 'more-menu');
      menu.id = 'moreMenu';
      var i1 = el('button', null, '导出 JS（data.js）'); i1.onclick = function () { exportJS(); menu.remove(); };
      var i2 = el('button', null, '导出 JSON（data.json）'); i2.onclick = function () { exportJSON(); menu.remove(); };
      menu.appendChild(i1); menu.appendChild(i2);
      bMore.appendChild(menu);
      setTimeout(function () {
        var off = function () { var x = $('#moreMenu'); if (x) x.remove(); document.removeEventListener('click', off); };
        document.addEventListener('click', off);
      }, 0);
    };
    bar.appendChild(bAdd); bar.appendChild(bCsv); bar.appendChild(bXls); bar.appendChild(bMore); bar.appendChild(bImp);
    box.appendChild(bar);

    var tip = el('div', 'hint');
    tip.innerHTML = '水分手输：<b>2</b>或留空=正常，<b>1</b>=扣5分，<b>3</b>=扣10分，<b>0</b>=无料样；也可填实测值 <b>10.8~11.8</b>　｜　“检维修”类型不计入水电班次数';
    box.appendChild(tip);

    // 各班卡片
    Core.TEAMS.forEach(function (t) {
      var list = (m.teams || {})[t] || [];
      var rk = ranks[t], sm = rk.sum;
      var card = el('div', 'card');

      var h = el('div', 'card-h');
      var tt = el('div', 'team-name'); tt.textContent = t + '班';
      var badge = el('span', 'badge' + (rk.rankTotal <= 2 ? ' good' : ''), '消耗排名 ' + rk.rankTotal);
      h.appendChild(tt);
      var hs = el('div', 'card-h-state');
      hs.appendChild(badge);
      h.appendChild(hs);
      card.appendChild(h);

      // 汇总条
      var kv = el('div', 'kv');
      kv.innerHTML =
        cell('蒸汽合计', fi(sm.steam)) + cell('糖浆合计', fi(sm.syrup)) +
        cell('汽÷糖浆', f3(sm.ratio)) + cell('水/班', f1(sm.avgWater)) +
        cell('电/班', fi(sm.avgElec)) + cell('工艺分', f2(sm.craft));
      card.appendChild(kv);

      // 记录表
      var tb = el('div', 'table-wrap');
      var tbl = el('table', 'grid');
      tbl.innerHTML = '<thead><tr><th>日期</th><th>类型</th><th>蒸汽</th><th>糖浆</th><th>水</th><th>电</th><th>水分</th><th>操作</th></tr></thead>';
      /* 水分列：纯图例显示（与参考报表一致），不重复显示扣分数 */
      var body = el('tbody');
      if (!list.length) {
        var tr0 = el('tr'); var td0 = el('td', 'empty', '暂无记录，点 ＋ 新增'); td0.colSpan = 8; tr0.appendChild(td0); body.appendChild(tr0);
      }
      list.forEach(function (rec) {
        var tr = el('tr');
        if (!Core.isNormal(rec)) tr.className = 'row-off';
        tr.appendChild(el('td', null, rec.date || ''));
        tr.appendChild(el('td', null, rec.range || ''));
        tr.appendChild(el('td', 'num', fi(Core.num(rec.steam))));
        tr.appendChild(el('td', 'num', fi(Core.num(rec.syrup))));
        tr.appendChild(el('td', 'num', f1(Core.num(rec.water))));
        tr.appendChild(el('td', 'num', fi(Core.num(rec.elec))));
        var d = Core.moistDeduct(rec, S.std);
        tr.appendChild(el('td', 'num moist-ic', moistIcon(rec, d)));
        var op = el('td', 'op');
        var be = el('button', 'mini', '改'); be.onclick = function () { openEditor(t, rec.id); };
        var bd = el('button', 'mini danger', '删'); bd.onclick = function () { delRecord(t, rec.id); };
        op.appendChild(be); op.appendChild(bd);
        tr.appendChild(op);
        body.appendChild(tr);
      });
      tbl.appendChild(body); tb.appendChild(tbl);
      /* 表格+新增按钮统一包进横向滚动容器，按钮置于表格下方（不再悬浮遮挡记录） */
      var tableWrap = el('div', 'tbl-wrap');
      tableWrap.appendChild(tb);
      var addBtn = el('button', 'fab', '＋ 新增记录');
      addBtn.title = '给' + t + '班加记录';
      addBtn.onclick = function () { openEditor(t, null); };
      tableWrap.appendChild(addBtn);
      card.appendChild(tableWrap);
      box.appendChild(card);
    });

    function cell(k, v) { return '<div class="kv-i"><span>' + k + '</span><b>' + v + '</b></div>'; }
  }

  function delRecord(team, id) {
    if (!confirmBox('删除这条记录？')) return;
    var m = curMonth();
    m.teams[team] = (m.teams[team] || []).filter(function (r) { return r.id !== id; });
    m.updatedAt = Date.now(); save(); renderEntry(); toast('已删除');
  }

  /* ---------------- 编辑弹窗 ---------------- */
  function openEditor(team, id) {
    var m = curMonth();
    var list = m.teams[team] || [];
    var rec = id ? list.filter(function (r) { return r.id === id; })[0] : Core.blankRecord(todayStr());
    if (!rec) return;
    S.edit = { team: team, id: id };

    $('#dlgTitle').textContent = (id ? '编辑' : '新增') + team + '班记录';
    var f = $('#dlgForm'); f.innerHTML = '';

    function row(label, node) {
      var d = el('div', 'frm-r'); d.appendChild(el('label', null, label)); d.appendChild(node); return d;
    }
    var iDate = el('input'); iDate.type = 'date'; iDate.value = rec.date || todayStr();
    var iRange = el('select');
    Core.RANGES.forEach(function (r) { var o = el('option', null, r); o.value = r; if (rec.range === r) o.selected = true; iRange.appendChild(o); });
    var iSteam = numInput(rec.steam, '如 231');
    var iSyrup = numInput(rec.syrup, '如 93');
    var iWater = numInput(rec.water, '如 88.7');
    var iElec = numInput(rec.elec, '如 8010');
    var iMoist = el('input'); iMoist.type = 'text'; iMoist.inputmode = 'decimal'; iMoist.placeholder = '1 / 2 / 3  或  10.8~11.8';
    iMoist.value = (rec.moistValue !== undefined && rec.moistValue !== '') ? rec.moistValue : (rec.moist || '');
    var moistHint = el('div', 'hint'); moistHint.style.margin = '4px 0 0'; moistHint.style.fontSize = '12px'; moistHint.style.color = '#888';
    moistHint.textContent = '手动填写：2/留空=正常，1=扣5分，3=扣10分，0=无料样；也可直接填实测水分（10.8~11.8，超出扣5/扣10）';

    f.appendChild(row('日期', iDate));
    f.appendChild(row('类型', iRange));
    f.appendChild(row('蒸汽消耗', iSteam));
    f.appendChild(row('糖浆加量', iSyrup));
    f.appendChild(row('水消耗', iWater));
    f.appendChild(row('电消耗', iElec));
    f.appendChild(row('水分', iMoist));
    f.appendChild(moistHint);

    var pv = el('div', 'preview'); pv.id = 'dlgPreview';
    f.appendChild(pv);

    function numInput(v, ph) {
      var i = el('input'); i.type = 'number'; i.inputmode = 'decimal'; i.step = 'any';
      i.placeholder = ph || ''; i.value = (v === null || v === undefined) ? '' : v; return i;
    }
    function collect() {
      rec.date = iDate.value; rec.range = iRange.value;
      rec.steam = iSteam.value; rec.syrup = iSyrup.value;
      rec.water = iWater.value; rec.elec = iElec.value;
      rec.moist = String(iMoist.value).trim(); rec.moistValue = rec.moist; delete rec.note;
    }
    function preview() {
      collect();
      var d = Core.moistDeduct(rec, S.std);
      var s = Core.summarize((m.teams[team] || []).filter(function (x) { return x.id !== rec.id; }).concat([rec]), S.std);
      $('#dlgPreview').innerHTML = '水分扣分：<b class="' + (d < 0 ? 'warn' : 'ok') + '">' + (d ? d : '0') + '</b>　｜　本班累计 汽÷糖浆 <b>' + f3(s.ratio) +
        '</b>　水/班 <b>' + f1(s.avgWater) + '</b>　电/班 <b>' + fi(s.avgElec) + '</b>　工艺分 <b>' + f2(s.craft) + '</b>';
    }
    $$('#dlgForm input, #dlgForm select').forEach(function (n) { n.oninput = preview; n.onchange = preview; });
    preview();

    $('#dlgMask').classList.add('show');
    $('#dlgCancel').onclick = closeEditor;
    $('#dlgSave').onclick = function () {
      collect();
      if (!rec.date) { toast('请选择日期'); return; }
      if (!id) { m.teams[team] = list.concat([rec]); }
      m.updatedAt = Date.now(); save(); closeEditor(); renderEntry(); vibrate(); toast('已保存');
    };
  }
  function closeEditor() { $('#dlgMask').classList.remove('show'); }

  /* ---------------- 汇总排名页 ---------------- */
  function exportJS() {
  var m = curMonth(), all = [];
  Core.TEAMS.forEach(function (t) { (m.teams[t] || []).forEach(function (r) { all.push(rec2obj(t, r)); }); });
  var txt = '/* 生产消耗报表Pro 导出 · 可直接用于 NOTE 网页版 */\nvar PRODUCTION_DATA = ' + JSON.stringify(all, null, 2) + ';\n';
  if (typeof PRODUCTION_DATA !== 'undefined') {}
  dlFile(txt, 'data.js', 'application/javascript');
  toast('已导出 data.js（' + all.length + ' 条）');
}
function exportJSON() {
  var m = curMonth(), all = [];
  Core.TEAMS.forEach(function (t) { (m.teams[t] || []).forEach(function (r) { all.push(rec2obj(t, r)); }); });
  dlFile(JSON.stringify(all, null, 2), 'data.json', 'application/json');
  toast('已导出 data.json（' + all.length + ' 条）');
}
function rec2obj(team, r) {
  return { 日期: r.date || '', 班组: team, 类型: r.type || '正常', 蒸汽消耗: num(r.steam), 糖浆加量: num(r.syrup), 水消耗: num(r.water), 电消耗: num(r.elec), 水分: (r.moistValue === undefined || r.moistValue === null ? (r.moist === undefined ? '' : r.moist) : r.moistValue) };
  function num(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
}
function dlFile(txt, name, mime) {
  try {
    var b = new Blob(['\ufeff' + txt], { type: mime + ';charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  } catch (e) { toast('导出失败：' + e.message); }
}
function moistIcon(rec, d) {
  var raw = (rec.moistValue !== undefined && rec.moistValue !== '') ? rec.moistValue : (rec.moist || '');
  var t = String(raw).trim();
  if (t === '0' || t === '0.0' || t === '00') return '\uD83D\uDE9A';        // 无料样
  if (t === '') return '\uD83D\uDC4C';                                      // 留空=正常
  if (t === '2') return '\uD83D\uDC4C';                                     // 正常
  if (t === '1') return '\uD83D\uDC27';                                     // 偏低
  if (t === '3') return '\uD83D\uDCA7';                                     // 偏高
  if (d < 0) return (d <= -10 ? '\uD83D\uDCA7' : '\uD83D\uDC27');          // 实测值超区间
  return '\uD83D\uDC4C';
}
function renderRank() {
    var m = curMonth();
    var ranks = Core.computeRanks(m, S.std);
    var box = $('#rankBox'); box.innerHTML = '';

    var hd = el('div', 'page-h');
    hd.innerHTML = '<b>' + esc(m.name) + '</b><span>积分越低＝消耗越省（复刻Excel积分表）</span>';
    box.appendChild(hd);

    // 排名卡（按积分升序）
    var order = Core.TEAMS.slice().sort(function (a, b) { return ranks[a].score - ranks[b].score; });
    var med = ['🥇', '🥈', '🥉', '4'];
    order.forEach(function (t, i) {
      var r = ranks[t], s = r.sum;
      var c = el('div', 'rank-card r' + (i + 1));
      var top = el('div', 'rank-top');
      top.innerHTML = '<span class="medal">' + med[i] + '</span><span class="rn">' + t + '班</span>' +
        '<span class="score">积分 ' + r.score + '</span>';
      c.appendChild(top);
      var g = el('div', 'rank-grid');
      g.innerHTML =
        item('汽÷糖浆', f3(s.ratio), '第' + r.rankSteam) +
        item('水/班', f1(s.avgWater), '第' + r.rankWater) +
        item('电/班', fi(s.avgElec), '第' + r.rankElec) +
        item('蒸汽合计', fi(s.steam), '') +
        item('糖浆合计', fi(s.syrup), '') +
        item('水分扣分', s.deduct + '', s.cntMoist ? '已填' + s.cntMoist + '次' : (Core.moistIcon ? '无料样/未填' : ''));
      c.appendChild(g);
      box.appendChild(c);
      function item(k, v, sub) {
        return '<div class="rk-i"><span>' + k + '</span><b>' + v + '</b><em>' + sub + '</em></div>';
      }
    });

    // 明细表
    var t2 = el('div', 'table-wrap');
    var tbl = el('table', 'grid ranks');
    var th = '<thead><tr><th>班</th><th>蒸汽</th><th>糖浆</th><th>汽÷糖浆</th><th>水/班</th><th>电/班</th><th>工艺分</th><th>汽排名</th><th>水排名</th><th>电排名</th><th>积分</th><th>总排名</th></tr></thead>';
    tbl.innerHTML = th;
    var b = el('tbody');
    Core.TEAMS.forEach(function (t) {
      var r = ranks[t], s = r.sum;
      var tr = el('tr');
      [t, fi(s.steam), fi(s.syrup), f3(s.ratio), f1(s.avgWater), fi(s.avgElec), f2(s.craft),
        r.rankSteam, r.rankWater, r.rankElec, r.score, r.rankTotal].forEach(function (v, i) {
        tr.appendChild(el('td', i === 0 ? null : 'num', v));
      });
      b.appendChild(tr);
    });
    tbl.appendChild(b); t2.appendChild(tbl); box.appendChild(t2);

    var note = el('div', 'hint');
    note.innerHTML = '排名规则：蒸汽÷糖浆、水/班、电/班 三项各自<b>升序</b>取中式并列排名（数值最小=第1），三项相加为“各班积分”，积分最小者为本月最低消耗班。';
    box.appendChild(note);
  }

  /* ---------------- 考核分页 ---------------- */
  function renderScoreBlock() {
    var m = curMonth();
    var ranks = Core.computeRanks(m, S.std);
    var box = $('#scoreBox')
    if (!box) box = document.querySelector('#page-std .score-host')
    if (!box) { box = document.createElement('div'); box.className = 'score-host';
      var _sb = $('#stdBox'); if (_sb) { _sb.insertBefore(box, _sb.firstChild) } }
    box.innerHTML = '';
    var extra = m.extra || {};

    var hd = el('div', 'page-h');
    hd.innerHTML = '<b>' + esc(m.name) + ' · 考核打分</b><span>工艺分按水分自动算，其余四项手动打分</span>';
    box.appendChild(hd);

    var wrap = el('div', 'table-wrap');
    var tbl = el('table', 'grid');
    tbl.innerHTML = '<thead><tr><th>班</th><th>工艺40</th><th>卫生20</th><th>纪律15</th><th>安全15</th><th>其他10</th><th>合计</th></tr></thead>';
    var b = el('tbody');
    Core.TEAMS.forEach(function (t) {
      var tr = el('tr');
      tr.appendChild(el('td', null, t));
      tr.appendChild(el('td', 'num', f2(ranks[t].sum.craft)));
      ['hygiene', 'discipline', 'safety', 'other'].forEach(function (k) {
        var td = el('td', 'num');
        var inp = el('input', 'cell-in');
        inp.type = 'number'; inp.inputmode = 'numeric'; inp.step = 'any';
        var max = (S.std.scoreItems.filter(function (x) { return x.key === k; })[0] || {}).max || 0;
        inp.placeholder = '0-' + max;
        inp.value = (extra[k] && extra[k][t] !== undefined) ? extra[k][t] : '';
        inp.onchange = function () {
          m.extra = m.extra || {}; m.extra[k] = m.extra[k] || {};
          var v = parseFloat(inp.value);
          m.extra[k][t] = isNaN(v) ? '' : v;
          m.updatedAt = Date.now(); save(); renderAll(); toast('已保存');
        };
        td.appendChild(inp); tr.appendChild(td);
      });
      var tot = ranks[t].sum.craft;
      ['hygiene', 'discipline', 'safety', 'other'].forEach(function (k) {
        var v = parseFloat((extra[k] || {})[t]); if (!isNaN(v)) tot += v;
      });
      tr.appendChild(el('td', 'num total', f2(tot)));
      b.appendChild(tr);
    });
    tbl.appendChild(b); wrap.appendChild(tbl); box.appendChild(wrap);

    var tip = el('div', 'hint');
    tip.innerHTML = '工艺分公式：<b>40×(1−低于次数÷已填水分次数−高于次数÷已填水分次数)</b>，全部正常即 40 分。';
    box.appendChild(tip);
  }

  /* ---------------- 标准页 ---------------- */
  function renderStd() {
    renderScoreBlock();
    var box = $('#stdBox'); box.innerHTML = '';
    var c1 = el('div', 'card');
    c1.appendChild(el('div', 'card-h')).textContent = '水分（代码：1=扣5 / 3=扣10，2与留空为正常；或直接填实测值10.8~11.8）';
    var t1 = el('table', 'grid');
    t1.innerHTML = '<thead><tr><th>代码</th><th>含义</th><th>扣分</th></tr></thead>';
    var b1 = el('tbody');
    S.std.moistCodeRule.forEach(function (r, i) {
      var tr = el('tr');
      tr.appendChild(el('td', null, r.key));
      tr.appendChild(el('td', null, r.label));
      var td = el('td', 'num');
      var inp = el('input', 'cell-in'); inp.type = 'number'; inp.value = r.score;
      inp.onchange = function () { S.std.moistCodeRule[i].score = parseFloat(inp.value) || 0; save(); renderAll(); toast('已更新'); };
      td.appendChild(inp); tr.appendChild(td); b1.appendChild(tr);
    });
    t1.appendChild(b1);
    var w1 = el('div', 'table-wrap'); w1.appendChild(t1); c1.appendChild(w1);
    box.appendChild(c1);

    var c2 = el('div', 'card');
    var h2 = el('div', 'card-h'); h2.textContent = '考核标准区间（10.8≤水分≤11.8）'; c2.appendChild(h2);
    var kv = el('div', 'kv');
    kv.innerHTML = '<div class="kv-i"><span>下限</span><b>' + S.std.moistLimit.min + '</b></div>' +
      '<div class="kv-i"><span>上限</span><b>' + S.std.moistLimit.max + '</b></div>' +
      '<div class="kv-i"><span>低于扣分</span><b>' + S.std.moistLimit.low + '</b></div>' +
      '<div class="kv-i"><span>高于扣分</span><b>' + S.std.moistLimit.high + '</b></div>';
    c2.appendChild(kv);
    var tip = el('div', 'hint');
    tip.innerHTML = '说明：APP 录入用“123代码”（与Excel一致）；若你手上是实测水分值（如11.2），可直接填实测水分值（如11.2），<10.8 扣5，>11.8 扣10：&lt;10.8 扣5，&gt;11.8 扣10。';
    c2.appendChild(tip); box.appendChild(c2);

    var c3 = el('div', 'card');
    var h3 = el('div', 'card-h'); h3.textContent = '各类分值'; c3.appendChild(h3);
    var t3 = el('table', 'grid');
    t3.innerHTML = '<thead><tr><th>项目</th><th>满分</th></tr></thead>';
    var b3 = el('tbody');
    S.std.scoreItems.forEach(function (it, i) {
      var tr = el('tr');
      tr.appendChild(el('td', null, it.name));
      var td = el('td', 'num');
      var inp = el('input', 'cell-in'); inp.type = 'number'; inp.value = it.max;
      inp.onchange = function () { S.std.scoreItems[i].max = parseFloat(inp.value) || 0; if (it.key === 'craft') S.std.craftMax = S.std.scoreItems[i].max; save(); renderAll(); toast('已更新'); };
      td.appendChild(inp); tr.appendChild(td); b3.appendChild(tr);
    });
    t3.appendChild(b3);
    var w3 = el('div', 'table-wrap'); w3.appendChild(t3); c3.appendChild(w3);
    box.appendChild(c3);

    var bar = el('div', 'toolbar');
    var bR = el('button', 'btn', '恢复默认标准');
    bR.onclick = function () { S.std = JSON.parse(JSON.stringify(Core.DEFAULT_STANDARD)); save(); renderAll(); toast('已恢复默认'); };
    bar.appendChild(bR); box.appendChild(bar);
  }

  /* ---------------- 导入导出 ---------------- */
  function csvText() {
    var m = curMonth();
    var rows = [['日期', '班组', '类型', '蒸汽消耗', '糖浆加量', '水消耗', '电消耗', '水分']];
    Core.TEAMS.forEach(function (t) {
      ((m.teams || {})[t] || []).forEach(function (r) {
        rows.push([r.date, t + '班', r.range,
          Core.num(r.steam) === null ? '' : Core.num(r.steam),
          Core.num(r.syrup) === null ? '' : Core.num(r.syrup),
          Core.num(r.water) === null ? '' : Core.num(r.water),
          Core.num(r.elec) === null ? '' : Core.num(r.elec),
          Core.moistText ? Core.moistText(r) : r.moist, Core.moistDeduct(r, S.std)]);
      });
    });
    var ranks = Core.computeRanks(m, S.std);
    rows.push([]); rows.push(['汇总']);
    rows.push(['班', '蒸汽合计', '糖浆合计', '汽÷糖浆', '水/班', '电/班', '工艺分', '汽排名', '水排名', '电排名', '积分', '总排名']);
    Core.TEAMS.forEach(function (t) {
      var r = ranks[t], s = r.sum;
      rows.push([t, s.steam, s.syrup, s.ratio, s.avgWater, s.avgElec, s.craft, r.rankSteam, r.rankWater, r.rankElec, r.score, r.rankTotal]);
    });
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { var s = String(c === null || c === undefined ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\r\n');
  }
  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a'); a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast('已导出：' + name);
    } catch (e) { toast('导出失败'); }
  }
  function exportCSV() { download('生产消耗报表Pro_' + curMonth().name + '.csv', csvText(), 'text/csv;charset=utf-8'); }
  function exportExcel() {
    var m = curMonth(), ranks = Core.computeRanks(m, S.std);
    var x = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<?mso-application progid="Excel.Sheet"?>',
      '<Workbook xmlns="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'];
    function sheet(name, rows) {
      x.push('<Worksheet ss:Name="' + name + '"><Table>');
      rows.forEach(function (r) {
        x.push('<Row>');
        r.forEach(function (c) {
          var isNum = typeof c === 'number' && isFinite(c);
          x.push('<Cell><Data ss:Type="' + (isNum ? 'Number' : 'String') + '">' +
            String(c === null || c === undefined ? '' : c).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</Data></Cell>');
        });
        x.push('</Row>');
      });
      x.push('</Table></Worksheet>');
    }
    Core.TEAMS.forEach(function (t) {
      var rows = [[t + '班'], ['日期', '班组', '类型', '蒸汽消耗', '糖浆加量', '水消耗', '电消耗', '水分']];
      ((m.teams || {})[t] || []).forEach(function (r) {
        rows.push([r.date, t + '班', r.range, Core.num(r.steam), Core.num(r.syrup), Core.num(r.water), Core.num(r.elec), Core.num(r.moist)]);
      });
      sheet(t, rows);
    });
    var st = [['统计', '蒸汽用量', '糖浆加量', '水量', '电量', '水分扣分合计']];
    Core.TEAMS.forEach(function (t) { var s = ranks[t].sum; st.push([t, s.steam, s.syrup, s.water, s.elec, s.deduct]); });
    st.push([]); st.push(['平均分', '汽÷糖浆', '', '水/班', '电/班', '工艺分']);
    Core.TEAMS.forEach(function (t) { var s = ranks[t].sum; st.push([t, s.ratio, '', s.avgWater, s.avgElec, s.craft]); });
    st.push([]); st.push(['积分', '汽排名', '', '水排名', '电排名', '积分', '总排名']);
    Core.TEAMS.forEach(function (t) { var r = ranks[t]; st.push([t, r.rankSteam, '', r.rankWater, r.rankElec, r.score, r.rankTotal]); });
    sheet('统计', st);
    x.push('</Workbook>');
    download('生产消耗报表Pro_' + m.name + '.xls', x.join(''), 'application/vnd.ms-excel');
  }
  function backupAll() { download('生产消耗报表Pro_全量备份.json', JSON.stringify({ months: S.months, std: S.std }, null, 2), 'application/json'); }
  /* 统一字段（与 data.js / data.json 列数一致）：
     日期 | 班组 | 类型 | 蒸汽消耗 | 糖浆加量 | 水消耗 | 电消耗 | 水分   */
  function normKey(k) {
    var m = {'日期':'date','班组':'team','班别':'team','班次':'team','类型':'type','正常检维修':'type',
      '蒸汽消耗':'steam','蒸汽':'steam','糖浆加量':'syrup','糖浆':'syrup','水消耗':'water','水':'water',
      '电消耗':'elec','电':'elec','水分':'moist','水分代码':'moist','备注':'note','月份':'month'};
    return m[String(k || '').replace(/^\s+|\s+$/g, '')] || null;
  }
  function pick(row, key) {
    for (var k in row) if (row.hasOwnProperty(k) && normKey(k) === key) return row[k];
    return undefined;
  }
  function CSVtoRows(text) {
    var t = String(text || '').replace(/^\ufeff/, ''), rows = [], cur = [], f = '', q = false, i;
    for (i = 0; i < t.length; i++) {
      var c = t.charAt(i);
      if (q) {
        if (c === '"') { if (t.charAt(i + 1) === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { cur.push(f); f = ''; }
      else if (c === '\r') { /* skip */ }
      else if (c === '\n') { cur.push(f); rows.push(cur); cur = []; f = ''; }
      else f += c;
    }
    if (f !== '' || cur.length) { cur.push(f); rows.push(cur); }
    return rows;
  }
  function rowsToObjs(rows) {
    if (!rows.length) return [];
    var head = rows[0].map(normKey), out = [], i, j;
    for (i = 1; i < rows.length; i++) {
      var o = {};
      for (j = 0; j < head.length; j++) if (head[j]) o[head[j]] = rows[i][j];
      out.push(o);
    }
    return out;
  }
  function addRec(team, obj) {
    var date = String(pick(obj, 'date') || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    var mm = curMonth(), t = String(team || pick(obj, 'team') || '').replace(/班.*$/, '').replace(/^\s+|\s+$/g, '');
    if (Core.TEAMS.indexOf(t) < 0) return false;
    var r = Core.blankRecord(date);
    r.range = String(pick(obj, 'type') || '正常').trim() || '正常';
    if (['正常', '检维修'].indexOf(r.range) < 0) r.range = (r.range === '检维修' ? '检维修' : '正常');
    r.steam = pick(obj, 'steam'); r.syrup = pick(obj, 'syrup');
    r.water = pick(obj, 'water'); r.elec = pick(obj, 'elec');
    r.moist = String(pick(obj, 'moist') === undefined || pick(obj, 'moist') === null ? '' : pick(obj, 'moist')).trim();
    r.moistValue = r.moist;
    mm.teams[t] = (mm.teams[t] || []).concat([r]);
    return true;
  }
  function importRows(objs) {
    var n = 0;
    objs.forEach(function (o) { if (addRec(null, o)) n++; });
    save(); renderAll();
    toast(n ? ('导入 ' + n + ' 条') : '没有可导入的记录（检查日期/班组列）');
    return n;
  }
  function parseDataModule(t) {
    var i = t.indexOf('['), j = t.lastIndexOf(']');
    if (i < 0 || j <= i) throw new Error('no array');
    return JSON.parse(t.slice(i, j + 1).replace(/([{,])\s*([A-Za-z_\u4e00-\u9fa5][\w\u4e00-\u9fa5]*)\s*:/g, '$1"$2":')
      .replace(/'([^']*)'/g, '"$1"').replace(/,\s*([\]}])/g, '$1'));
  }
  function importFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var t = String(fr.result || ''), name = String(file.name || '');
        /* 1) 全量备份 */
        if (/\.json$/i.test(name) && t.charAt(0) === '{' && /"months"/.test(t)) {
          var o = JSON.parse(t);
          if (!confirmBox('导入将合并月份数据，继续？')) return;
          S.months = Object.assign(S.months, o.months || {});
          if (o.std) S.std = Object.assign(S.std, o.std);
          save(); renderAll(); toast('已导入备份');
          return;
        }
        /* 2) data.json / data.js（纯数组，列数与本App一致） */
        if (/\.js$/i.test(name) || (/\.json$/i.test(name) && t.replace(/^\s*/, '').charAt(0) === '[')) {
          var arr = /\.js$/i.test(name) ? parseDataModule(t) : JSON.parse(t);
          if (Object.prototype.toString.call(arr) === '[object Array]') { importRows(arr); return; }
        }
        /* 3) CSV（含本App导出格式与同结构表） */
        importRows(rowsToObjs(CSVtoRows(t)));
      } catch (e) { toast('导入失败：' + (e && e.message ? e.message : '格式不对')); }
    };
    fr.readAsText(file, 'utf-8');
  }

  /* ---------------- 路由 ---------------- */
  var RENDER = { entry: renderEntry, rank: renderRank, std: renderStd };
  function renderAll() {
    if (S.tab === 'score') S.tab = 'std';
    // 单页渲染出错时不再整页白屏：显示该页错误详情，其它页仍可切换
    try {
      (RENDER[S.tab] || renderEntry)();
    } catch (err) {
      var box = document.getElementById('page-' + S.tab);
      if (box) {
        box.classList.add('on');
        box.innerHTML = '<div style="padding:16px;color:#c00;line-height:1.7;'
          + 'font-size:14px;word-break:break-all;background:#fff5f5;border-radius:8px;margin:10px">'
          + '<b>⚠ 本页渲染出错</b><br><br>'
          + '<b>错误：</b>' + String(err && err.name || '') + ': ' + String(err && err.message || err) + '<br><br>'
          + '<b>位置：</b>' + String(err && err.stack || '').split('\\n').slice(0, 4).join('<br>')
          + '<br><br><span style="color:#666">可切到其它页继续使用；把此截图发给开发者即可定位。</span></div>';
      }
      try { toast('本页出错，详见页面提示'); } catch (e2) {}
    }
    $$('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.t === S.tab); });
    $$('.page').forEach(function (p) { p.classList.toggle('on', p.id === 'page-' + S.tab); });
    $('#curName').textContent = (S.months[S.currentId] || {}).name || '';
  }

  /* ===== 全局错误捕获：任何未处理异常都显示出来，不再默默白屏 ===== */
  var ERRLOG = [];
  function showErrorBox(title, detail) {
    var old = document.getElementById('errBox');
    if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'errBox';
    d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;max-height:60vh;overflow:auto;'
      + 'background:#fff5f5;border:1px solid #e88;border-radius:10px;padding:10px 12px;'
      + 'color:#b00;font-size:12px;line-height:1.6;word-break:break-all;z-index:99999;'
      + 'box-shadow:0 2px 10px rgba(0,0,0,.2)';
    d.innerHTML = '<b>⚠ ' + title + '</b><br><br>' + detail
      + '<br><br><button id="errCopy" style="padding:6px 14px;border:0;border-radius:6px;'
      + 'background:#1a73e8;color:#fff;font-size:12px">复制错误信息</button> '
      + '<button id="errClose" style="padding:6px 14px;border:0;border-radius:6px;'
      + 'background:#888;color:#fff;font-size:12px">关闭</button>';
    document.body.appendChild(d);
    $('#errClose').onclick = function () { d.remove(); };
    $('#errCopy').onclick = function () {
      var t = title + '\n' + detail;
      try {
        if (navigator.clipboard) { navigator.clipboard.writeText(t); toast('已复制'); }
        else {
          var ta = document.createElement('textarea'); ta.value = t;
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
          toast('已复制');
        }
      } catch (e) { toast('复制失败，请直接截图'); }
    };
  }
  window.addEventListener('error', function (e) {
    ERRLOG.push(e.message);
    showErrorBox('脚本错误',
      '<b>信息：</b>' + String(e.message || '') + '<br>'
      + '<b>位置：</b>' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '?')
      + ':' + (e.colno || '?') + '<br>'
      + '<b>堆栈：</b><br>' + String(e.error && e.error.stack || '(无)').split('\n').slice(0, 6).join('<br>'));
  });
  window.addEventListener('unhandledrejection', function (e) {
    ERRLOG.push('Promise: ' + e.reason);
    showErrorBox('异步错误', String(e.reason && e.reason.stack || e.reason));
  });

  /* ===== 连点标题 5 下：调出诊断面板 ===== */
  function showDiag() {
    var pages = $$('.page').map(function (p) { return p.id; }).join(',');
    var d = document.createElement('div');
    d.id = 'diagBox';
    d.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;max-height:70vh;overflow:auto;'
      + 'background:#0d2b45;color:#9fe;border:1px solid #37a;border-radius:10px;padding:10px 12px;'
      + 'font-size:11px;line-height:1.6;word-break:break-all;z-index:99999;'
      + 'font-family:monospace';
    d.innerHTML = '<b>诊断信息</b><br><br>'
      + 'UA: ' + String(navigator.userAgent) + '<br>'
      + '当前页签: ' + S.tab + '<br>'
      + '页面容器: ' + pages + '<br>'
      + '月份数: ' + Object.keys(S.months || {}).length + '<br>'
      + '当前月: ' + String(S.currentId || '') + '<br>'
      + '渲染函数: ' + Object.keys(RENDER).join(',') + '<br>'
      + 'std函数: ' + typeof renderStd + '<br>'
      + 'recordCount: ' + ((S.months[S.currentId] || {}).records || []).length + '<br>'
      + '错误历史: ' + (ERRLOG.length ? ERRLOG.join(' | ') : '无') + '<br>'
      + 'localStorage: ' + (function () { try { return (localStorage.getItem(APP_KEY) || '').length + ' 字节'; } catch (e) { return '不可用'; } })()
      + '<br><br><button id="diagCopy" style="padding:6px 14px;border:0;border-radius:6px;background:#1a73e8;color:#fff;font-size:12px">复制</button> '
      + '<button id="diagClose" style="padding:6px 14px;border:0;border-radius:6px;background:#456;color:#fff;font-size:12px">关闭</button>';
    document.body.appendChild(d);
    $('#diagClose').onclick = function () { d.remove(); };
    $('#diagCopy').onclick = function () {
      try {
        var t = 'UA:' + navigator.userAgent + '\ntab:' + S.tab + '\nrender:' + Object.keys(RENDER).join(',')
          + '\nstd:' + typeof renderStd + '\nerr:' + ERRLOG.join(' | ');
        if (navigator.clipboard) navigator.clipboard.writeText(t);
        toast('已复制');
      } catch (e) { toast('复制失败，请截图'); }
    };
  }
  var tapCnt = 0, tapTimer = null;
  function bindDiag() {
    var t = document.querySelector('.topbar') || document.querySelector('header') || document.body;
    t.addEventListener('click', function () {
      tapCnt++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(function () { tapCnt = 0; }, 1500);
      if (tapCnt >= 5) { tapCnt = 0; showDiag(); }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    try {
      load(); curMonth();
      $$('.tab').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.t; renderAll(); }; });
      $('#impFile').onchange = function () { if (this.files[0]) { importFile(this.files[0]); this.value = ''; } };
      $('#dlgMask').addEventListener('click', function (e) { if (e.target === this) closeEditor(); });
      document.addEventListener('backbutton', function (e) {
        if ($('#dlgMask').classList.contains('show')) { e.preventDefault(); closeEditor(); }
      }, false);
      bindDiag();
      renderAll();
    } catch (err) {
      showErrorBox('初始化失败',
        String(err && err.name || '') + ': ' + String(err && err.message || '') + '<br><br>'
        + String(err && err.stack || '').split('\n').slice(0, 8).join('<br>'));
    }
  });
})();
