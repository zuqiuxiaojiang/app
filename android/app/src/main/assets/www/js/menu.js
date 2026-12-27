/* ============================================================
   统一下拉菜单（导出 / 导入共用）
   —— 所有菜单是 body 下的唯一节点，打开前先关掉其它菜单，
      避免“菜单套菜单”导致点不动、点了没反应。
   ============================================================ */
(function (w) {
  var OPEN_ID = null;
  function $(s, r) { return (r || document).querySelector(s); }

  function closeAll() {
    var list = document.querySelectorAll('body>div[data-menu]');
    for (var i = 0; i < list.length; i++) list[i].remove();
    OPEN_ID = null;
  }

  /* items: [{t:'文字', fn:function(){}}] */
  function open(btn, id, items) {
    if (OPEN_ID === id) { closeAll(); return; }
    closeAll();
    var r = btn.getBoundingClientRect();
    var m = document.createElement('div');
    m.setAttribute('data-menu', id);
    m.style.cssText = 'position:fixed;z-index:9999;background:#fff;border:1px solid #e3e8f0;'
      + 'border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.16);min-width:180px;overflow:hidden;'
      + 'left:' + Math.round(r.left) + 'px;top:' + Math.round(r.bottom + 4) + 'px';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.textContent = it.t;
      b.style.cssText = 'display:block;width:100%;text-align:left;padding:11px 14px;font-size:13px;'
        + 'background:#fff;border:0;border-bottom:1px solid #f0f2f6;color:#1f2a44;cursor:pointer';
      b.onmouseover = function () { b.style.background = '#f2f6ff'; };
      b.onmouseout = function () { b.style.background = '#fff'; };
      b.onclick = function (e) {
        e.stopPropagation();
        var mid = m.getAttribute('data-menu');
        closeAll();
        try { it.fn(); } catch (err) { w.alert((it.t || '操作') + '失败：' + (err && err.message ? err.message : err)); }
      };
      m.appendChild(b);
    });
    document.body.appendChild(m);
    OPEN_ID = id;
    /* 出屏保护：超出底部则向上弹 */
    var mr = m.getBoundingClientRect();
    if (mr.bottom > w.innerHeight - 8) m.style.top = Math.max(8, Math.round(r.top - mr.height - 4)) + 'px';
    if (mr.right > w.innerWidth - 8) m.style.left = Math.max(8, w.innerWidth - mr.width - 8) + 'px';
    return m;
  }

  /* 全局：点菜单外关闭；点任何按钮都先关菜单（防止菜单残留挡屏） */
  document.addEventListener('click', function (e) {
    var m = e.target.closest ? e.target.closest('body>div[data-menu]') : null;
    if (m) return;                       // 点菜单内部，交给条目自己处理
    var host = e.target.closest ? e.target.closest('[data-menu-btn]') : null;
    if (host) return;                    // 点的是菜单触发按钮，交给它自己 toggle
    closeAll();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  w.addEventListener('resize', closeAll);
  w.scroll = function () { closeAll(); };

  w.UI = w.UI || {};
  w.UI.menu = { open: open, closeAll: closeAll };
})(window);
