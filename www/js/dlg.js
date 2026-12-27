/* ============================================================
   新增/编辑记录弹窗 —— 独立渲染模块
   为什么单独拆出来：
   前几轮“水分框消失/取消点不动”反复修不好，根因是弹窗内容由
   openEditor 用 JS 拼 DOM，一旦中途抛错就“半截渲染”（字段少一两个、
   按钮没绑上），而且错误被吞掉看不到。这里做成：
     1) 字段表驱动，逐字段 try/catch，单个字段炸不影响其他字段
     2) 渲染完做“高度探针”自检，发现某字段被压成 0 高度就强制展开
     3) 按钮绑定用 capture 兜底，onclick 绑不上也能关
     4) 全程错误写进页面顶部红条，不再静默失败
   ============================================================ */
(function (global) {
  'use strict';

  var TEAMS = ['甲', '乙', '丙', '丁'];
  var RANGES = ['正常', '检维修'];

  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = String(txt);
    return e;
  }

  /* ---------- 错误外显：不再静默 ---------- */
  function showErr(msg) {
    var b = $('#dlgErr');
    if (!b) {
      b = el('div', 'dlg-err');
      b.id = 'dlgErr';
      var dlg = $('.dlg');
      if (dlg) dlg.insertBefore(b, dlg.firstChild);
    }
    b.textContent = '⚠ ' + msg;
    b.style.display = 'block';
    if (global.dlgToast) global.dlgToast(msg);
  }
  function clearErr() { var b = $('#dlgErr'); if (b) b.style.display = 'none'; }

  /* ---------- 字段定义（顺序即界面顺序） ---------- */
  function fields(rec, team) {
    return [
      { k: 'date',  label: '日期',     t: 'date',  v: rec.date || today() },
      { k: 'team',  label: '班组',     t: 'team',  v: rec.team || team || '甲' },
      { k: 'range', label: '类型',     t: 'range', v: rec.range || '正常' },
      { k: 'steam', label: '蒸汽消耗', t: 'num',   ph: '如 250',  v: rec.steam },
      { k: 'syrup', label: '糖浆加量', t: 'num',   ph: '如 94',   v: rec.syrup },
      { k: 'water', label: '水消耗',   t: 'num',   ph: '如 44.4', v: rec.water },
      { k: 'elec',  label: '电消耗',   t: 'num',   ph: '如 9474', v: rec.elec },
      { k: 'moist', label: '水分',     t: 'text',  ph: '留空=不判定',
        v: (rec.moistValue !== undefined && rec.moistValue !== '') ? rec.moistValue : (rec.moist || '') }
    ];
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function shiftDate(n) {
    var d = new Date(); d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /* ---------- 建一个输入控件 ---------- */
  function buildInput(f) {
    var i;
    if (f.t === 'team' || f.t === 'range') {
      i = document.createElement('select');
      var opts = f.t === 'team'
        ? TEAMS.map(function (t) { return { v: t, s: t + '班' }; })
        : RANGES.map(function (t) { return { v: t, s: t }; });
      opts.forEach(function (o) {
        var op = el('option', null, o.s); op.value = o.v;
        if (String(f.v) === o.v) op.selected = true;
        i.appendChild(op);
      });
    } else {
      i = document.createElement('input');
      i.type = (f.t === 'num') ? 'number' : (f.t === 'date' ? 'date' : 'text');
      if (f.t === 'num' || f.t === 'text') i.inputmode = 'decimal';
      if (f.t === 'num') i.step = 'any';
      i.placeholder = f.ph || '';
      i.value = (f.v === null || f.v === undefined) ? '' : f.v;
    }
    i.dataset.k = f.k;
    return i;
  }

  /* ---------- 渲染表单 ----------
     @param host  容器（#dlgForm）
     @param rec   记录对象
     @param team  默认班组
     @return      { get():取值, inputs:控件map }
  */
  function renderForm(host, rec, team) {
    host.innerHTML = '';
    var grid = el('div', 'frm-grid');
    var inputs = {};
    var okCount = 0;

    fields(rec, team).forEach(function (f) {
      try {
        var box = el('div', 'frm-f');
        box.dataset.k = f.k;
        box.appendChild(el('label', null, f.label));
        var inp = buildInput(f);
        box.appendChild(inp);
        grid.appendChild(box);
        inputs[f.k] = inp;
        okCount++;
      } catch (e) {
        showErr('字段「' + f.label + '」渲染失败：' + e.message);
      }
    });

    host.appendChild(grid);

    /* 今天/昨天/明天 */
    try {
      var q = el('div', 'quick-date');
      [['今天', 0], ['昨天', -1], ['明天', 1]].forEach(function (p) {
        var b = el('button', 'mini', p[0]);
        b.type = 'button';
        b.onclick = function (ev) {
          ev.preventDefault();
          if (inputs.date) { inputs.date.value = shiftDate(p[1]); if (global.dlgPreview) global.dlgPreview(); }
        };
        q.appendChild(b);
      });
      host.appendChild(q);
    } catch (e) { showErr('快捷日期渲染失败：' + e.message); }

    /* 水分说明 */
    try {
      var h = el('div', 'hint');
      h.style.cssText = 'margin:6px 0 0;font-size:12px;color:#888';
      h.textContent = '水分（0=无料样；123标准2合格 / 考核标准10.8~11.8合格）';
      host.appendChild(h);
    } catch (e) {}

    /* 实时预览条 */
    try {
      var pv = el('div', 'preview'); pv.id = 'dlgPreview';
      host.appendChild(pv);
    } catch (e) {}

    /* ===== 高度探针：揪出被 WebView 压成 0 高度的字段 =====
       之前“水分框看不见”就是这个：DOM 里有，但渲染高度为 0。 */
    probe(grid);

    return {
      inputs: inputs,
      count: okCount,
      get: function () {
        var o = {};
        Object.keys(inputs).forEach(function (k) { o[k] = inputs[k].value; });
        return o;
      }
    };
  }

  /* 自检：每个 .frm-f 和里面的 input 必须真的有高度。
     为 0 就强制内联样式展开，并把原因显示出来，不再“看不见也不知道为啥” */
  function probe(grid) {
    var bad = [];
    Array.prototype.forEach.call(grid.querySelectorAll('.frm-f'), function (box) {
      var inp = box.querySelector('input,select');
      if (!inp) return;
      try {
        var bh = box.offsetHeight, ih = inp.offsetHeight;
        if (bh < 8 || ih < 8) {
          box.style.cssText += ';display:block!important;min-height:52px;visibility:visible';
          inp.style.cssText += ';display:block!important;min-height:38px;height:38px;visibility:visible;width:100%';
          bad.push(box.dataset.k + '(h' + bh + '/' + ih + ')');
        }
      } catch (e) { /* 测量不可用时跳过 */ }
    });
    if (bad.length) showErr('已强制展开被压缩的字段：' + bad.join('、'));
    return bad;
  }

  /* ---------- 关闭：多重兜底 ----------
     之前“取消点不动”真因：#dlgMask 的 CSS 是 .mask{display:none}
     + .mask.show{display:flex}，而 closeEditor 里写的是
     style.display=''  → 内联空值被 .mask 的 display:none 接管 → 关不掉。
     这里统一用 style.display='none' 硬关，并绑 capture 兜底。 */
  function close() {
    var done = false;
    try {
      var a = document.activeElement;
      if (a && typeof a.blur === 'function') a.blur();
    } catch (e) {}
    try {
      var mk = document.getElementById('dlgMask');
      if (mk) {
        mk.classList.remove('show');
        mk.style.display = 'none';     /* 关键：必须显式 none，不能置空 */
        done = true;
      }
    } catch (e) {}
    try {
      var f = document.getElementById('dlgForm');
      if (f) f.innerHTML = '';
    } catch (e) {}
    clearErr();
    if (!done) showErr('关闭失败，请点右上角「关闭」重试');
    return done;
  }

  function open() {
    try {
      var mk = document.getElementById('dlgMask');
      if (mk) { mk.style.display = 'flex'; mk.classList.add('show'); (function(){try{var pp=document.querySelector('#dlg .pop,#dlg .dlg-c,.dlg-card');var mk=document.getElementById('dlgMask')||document.querySelector('.mask.show');if(pp&&mk){var h=Math.max(Math.round(innerHeight*0.62),Math.min(pp.scrollHeight+40,Math.round(innerHeight*0.94)));mk.style.setProperty('--sheet-h',h+'px');}}catch(_e){}})(); }
    } catch (e) { showErr('弹窗打开异常：' + e.message); }
  }

  /* 绑定关闭按钮：onclick + capture 双保险 */
  function bindClose() {
    ['dlgCancel', 'dlgCancel2'].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      var h = function (ev) { ev.preventDefault(); ev.stopPropagation(); close(); return false; };
      b.onclick = h;
      b.addEventListener('click', h, true);
      b.setAttribute('type', 'button');
    });
    /* 点遮罩空白关闭 */
    var mk = document.getElementById('dlgMask');
    if (mk && !mk._dlgBound) {
      mk._dlgBound = true;
      mk.addEventListener('click', function (e) { if (e.target === this) close(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && mk.style.display !== 'none') close();
      });
    }
  }

  global.Dlg = {
    renderForm: renderForm,
    close: close,
    open: open,
    bindClose: bindClose,
    probe: probe,
    showErr: showErr,
    fields: fields
  };
})(window);
