/* ============================================================
 * 生产消耗报表Pro · 核心算法
 * 完全复刻 Excel《消耗.xlsx》“标准”表公式
 * ------------------------------------------------------------
 * 统计!B15 =SUM(甲!B3:B33)            蒸汽合计
 * 统计!C15 =SUM(甲!C3:C33)            糖浆合计
 * 统计!D15 =SUM(甲!D3:D33)            水量合计
 * 统计!E15 =SUM(甲!E3:E33)            电量合计
 * 统计!F15 =IF(COUNTA(F3:F33)=0,0,SUMPRODUCT(COUNTIF(F3:F33,B2:B3)*C2:C3))
 * 平均分!B22 =B15/C15                 蒸汽÷糖浆
 * 平均分!D22 =D15/COUNT(D3:D33)       水量÷正常班次数
 * 平均分!E22 =E15/COUNT(E3:E33)       电量÷正常班次数
 * 平均分!F22 =A11*(1-COUNTIF(F,B2)/COUNTA(F)-COUNTIF(F,B3)/COUNTA(F))  工艺分
 * 积分!B29 =SUMPRODUCT((B22:B25<=B22)/COUNTIF(B22:B25,B22:B25))        中式排名(升序)
 * 积分!F29 =SUM(B,D,E)                各班积分
 * 积分!G29 =SUMPRODUCT((F29:F32<=F29)/COUNTIF(F29:F32,F29:F32))        最低消耗排名
 * ============================================================ */
(function (global) {
  'use strict';

  var TEAMS = ['甲', '乙', '丙', '丁'];
  var RANGES = ['正常', '检维修'];   // 类型：正常 / 检维修

  // 标准表 水分：代码(1低于/2正常/3高于) 或 实测值(10.8~11.8)，两套标准填哪个都行
  // 代码口径（用户现场口径）：1=扣5  2=正常  3=扣10  0=无料样  空=正常
  var MOIST_CODE_RULE = [
    { key: '1', label: '代码1（低于，扣5）', score: -5 },
    { key: '3', label: '代码3（高于，扣10）', score: -10 }
  ];
  var MOIST_NONE_KEYS = ['0', '0.0', '无', '无料样'];
  var MOIST_IC = { ok: '✅', low: '↓', high: '↑', none: '🈚', blank: '✅' };
  // 标准表 考核标准 10.8≤水分≤11.8
  var MOIST_LIMIT = { min: 10.8, max: 11.8, low: -5, high: -10 };
  // 各类分值
  var SCORE_ITEMS = [
    { key: 'craft', name: '工艺', max: 40 },
    { key: 'hygiene', name: '卫生', max: 20 },
    { key: 'discipline', name: '纪律', max: 15 },
    { key: 'safety', name: '安全', max: 15 },
    { key: 'other', name: '其他', max: 10 }
  ];
  var CRAFT_MAX = 40;

  var DEFAULT_STANDARD = {
    craftMax: 40,
    moistCodeRule: MOIST_CODE_RULE,
    moistLimit: MOIST_LIMIT,
    scoreItems: SCORE_ITEMS
  };

  function blankRecord(date) {
  return {
      id: 'r' + Date.now() + Math.random().toString(36).slice(2, 7),
      date: date || '',
      range: '早班',
      steam: '',   // 蒸汽消耗
      syrup: '',   // 糖浆加量
      water: '',   // 水消耗
      elec: '',    // 电消耗
      moist: '',   // 水分：手动输入，支持 1/2/3 代码，也支持实测值 10.8~11.8
    moistValue: '',
      note: ''
    };
  }

  function teamBlank() {
    var r = {};
    TEAMS.forEach(function (t) { r[t] = []; });
    return r;
  }

  function blankMonth(year, month) {
    return {
      id: 'm' + Date.now() + Math.random().toString(36).slice(2, 7),
      year: year, month: month,
      name: year + '年' + month + '月',
      teams: teamBlank(),
      extra: { hygiene: {}, discipline: {}, safety: {}, other: {} },
      updatedAt: Date.now()
    };
  }

  // 数值化：空串/非数字 → null（等价于 Excel 空单元格）
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = parseFloat(v);
    return isNaN(n) ? null : n;
  }
  function isNormal(rec) {
    return normType(rec.range) === '正常';
  }
  // 旧数据兼容：历史“停产/其他”等归为检维修，早/中/晚/夜班归为正常
  function normType(v) {
    var t = String(v === null || v === undefined ? '' : v).trim();
    if (t === '正常') return '正常';
    if (t === '检维修') return '检维修';
    if (t === '停产' || t === '其他' || t === '检修') return '检维修';
    return '正常';
  }

  /* ---------- 水分扣分（标准表 B2:B3 / C2:C3） ---------- */
  function isMoistNone(m) {
    return MOIST_NONE_KEYS.indexOf(String(m === null || m === undefined ? '' : m).trim()) >= 0;
  }
  /* 代码口径：1=扣5  2=正常  3=扣10  0=无料样(不参与)  空=正常
     实测值：绝对值>5 视为实测水分，按 10.8~11.8 区间判定 */
  function moistDeduct(rec, std) {
    var m0 = rec && (rec.moistValue !== undefined && rec.moistValue !== '' ? rec.moistValue : rec.moist);
    var m = String(m0 === null || m0 === undefined ? '' : m0).trim();
    if (m === '' || m === '2' || isMoistNone(m)) return 0;   // 空/2=正常，0=无料样
    var n = parseFloat(m);
    if (!isNaN(n) && Math.abs(n) > 5) return moistValueDeduct(n, std);  // 实测值
    var rule = (std && std.moistCodeRule) || MOIST_CODE_RULE;
    var hit = rule.filter(function (r) { return r.key === m; })[0];
    return hit ? hit.score : 0;
  }
  // 水分状态：ok 正常 / low 偏低 / high 偏高 / none 无料样
  function moistStatus(rec) {
    var m0 = rec && (rec.moistValue !== undefined && rec.moistValue !== '' ? rec.moistValue : rec.moist);
    var m = String(m0 === null || m0 === undefined ? '' : m0).trim();
    if (m === '') return 'blank';
    if (isMoistNone(m)) return 'none';
    var n = parseFloat(m);
    if (!isNaN(n) && Math.abs(n) > 5) {
      var lim = (rec && rec.moistLimit) || MOIST_LIMIT;
      if (n < lim.min) return 'low';
      if (n > lim.max) return 'high';
      return 'ok';
    }
    if (m === '1') return 'low';
    if (m === '3') return 'high';
    return 'ok';
  }
  function moistIcon(rec) {
    var st = moistStatus(rec);
    // 留空按“正常”显示图例；无料样 🈚
    if (st === 'blank') return MOIST_IC.blank;
    return MOIST_IC[st] || '';
  }
  // 水分显示：图标 + 原值（代码与实测值都可读）
  function moistText(rec) {
    var m0 = rec && (rec.moistValue !== undefined && rec.moistValue !== '' ? rec.moistValue : rec.moist);
    var m = String(m0 === null || m0 === undefined ? '' : m0).trim();
    if (m === '') return MOIST_IC.blank;   // 留空也显示正常图例
    var ic = moistIcon(rec);
    var n = parseFloat(m);
    var body;
    if (isNaN(n)) body = m;
    else if (Math.abs(n) <= 5) body = m;
    else body = n.toFixed(1).replace(/\.0$/, '');
    return ic ? ic + ' ' + body : body;
  }
  // 按实际水分值判定（10.8≤水分≤11.8）
  function moistValueDeduct(v, std) {
    var lim = (std && std.moistLimit) || MOIST_LIMIT;
    var n = num(v);
    if (n === null) return 0;
    if (n < lim.min) return lim.low;
    if (n > lim.max) return lim.high;
    return 0;
  }

  /* ---------- 汇总（统计 + 平均分） ---------- */
  function summarize(list, std) {
    var s = {
      steam: 0, syrup: 0, water: 0, elec: 0,
      cntSteam: 0, cntSyrup: 0, cntWater: 0, cntElec: 0,
      deduct: 0, cntMoist: 0, cntMoistLow: 0, cntMoistHigh: 0,
      rows: list.length
    };
    list.forEach(function (r) {
      var v;
      v = num(r.steam); if (v !== null) { s.steam += v; s.cntSteam++; }
      v = num(r.syrup); if (v !== null) { s.syrup += v; s.cntSyrup++; }
      v = num(r.water); if (v !== null) { s.water += v; s.cntWater++; }
      v = num(r.elec);  if (v !== null) { s.elec += v;  s.cntElec++; }
      if (String(r.moist || '') !== '' && !isMoistNone(r.moist)) {
        s.cntMoist++;
        var d = moistDeduct(r, std);
        s.deduct += d;
        if (d < 0) { if (d === -5) s.cntMoistLow++; else s.cntMoistHigh++; }
      }
    });
    var craftMax = (std && std.craftMax) || CRAFT_MAX;
    s.ratio = s.cntSyrup ? s.steam / s.syrup : null;          // 蒸汽÷糖浆
    s.avgWater = s.cntWater ? s.water / s.cntWater : null;   // 水量÷正常班（计非空）
    s.avgElec = s.cntElec ? s.elec / s.cntElec : null;       // 电量÷正常班
    s.craft = s.cntMoist ? craftMax * (1 - s.cntMoistLow / s.cntMoist - s.cntMoistHigh / s.cntMoist) : craftMax;
    return s;
  }

  /* ---------- 中式并列排名（Excel SUMPRODUCT 写法） ---------- */
  function rankOf(arr, val, asc) {
    if (val === null || val === undefined) return arr.length + 1;
    var valid = arr.filter(function (v) { return v !== null && v !== undefined; });
    if (!valid.length) return 1;
    var c = 0;
    valid.forEach(function (v) { if (asc ? v <= val : v >= val) c++; });
    return c;
  }

  /* ---------- 积分排名（积分表） ---------- */
  /* 修坏月份：导入/备份里常有 id缺失、teams是数组、name缺失 的月份，会被页面判空 */
  function fixMonths(ms) {
    var out = {}, k;
    if (Object.prototype.toString.call(ms) === '[object Array]') {
      ms.forEach(function (m) { if (m && m.year) out[m.year + '-' + ('0' + m.month).slice(-2)] = m; });
    } else { out = ms || {}; }
    Object.keys(out).forEach(function (k2) {
      var m = out[k2] || {};
      if (!m.year || !m.month) {
        var pp = String(k2).split('-');
        m.year = parseInt(pp[0], 10) || new Date().getFullYear();
        m.month = parseInt(pp[1], 10) || 1;
      }
      if (!m.name) m.name = m.year + '年' + m.month + '月';
      if (!m.id) m.id = 'm' + m.year + ('0' + m.month).slice(-2);
      if (Object.prototype.toString.call(m.teams) === '[object Array]' || !m.teams) {
        var arr = Object.prototype.toString.call(m.teams) === '[object Array]' ? m.teams : [];
        m.teams = teamBlank();
        arr.forEach(function (r) { if (r && r.team && m.teams[r.team]) m.teams[r.team].push(r); });
      }
      TEAMS.forEach(function (t) { if (!m.teams[t]) m.teams[t] = []; });
      if (!m.extra) m.extra = { hygiene: {}, discipline: {}, safety: {}, other: {} };
      out[k2] = m;
    });
    return out;
  }
  function computeRanks(month, std) {
    var sum = {};
    TEAMS.forEach(function (t) { sum[t] = summarize((month.teams || {})[t] || [], std); });

    var arrRatio = TEAMS.map(function (t) { return sum[t].ratio; });
    var arrWater = TEAMS.map(function (t) { return sum[t].avgWater; });
    var arrElec = TEAMS.map(function (t) { return sum[t].avgElec; });

    var out = {};
    TEAMS.forEach(function (t) {
      var rSteam = rankOf(arrRatio, sum[t].ratio, true);   // 蒸汽÷糖浆 越低越好
      var rWater = rankOf(arrWater, sum[t].avgWater, true);
      var rElec = rankOf(arrElec, sum[t].avgElec, true);
      var score = rSteam + rWater + rElec;                 // 各班积分（越低越省）
      out[t] = {
        sum: sum[t],
        rankSteam: rSteam, rankWater: rWater, rankElec: rElec,
        score: score,
        rankTotal: rankOf(TEAMS.map(function (x) { return out[x] ? out[x].score : null; }), score, true)
      };
    });
    // 最低消耗排名需基于全部四班积分完成
    var arrScore = TEAMS.map(function (t) { return out[t].score; });
    TEAMS.forEach(function (t) { out[t].rankTotal = rankOf(arrScore, out[t].score, true); });
    return out;
  }

  /* ---------- 校验：返回“请返回重新统计”类提示 ---------- */
  function validate(list) {
    var bad = [];
    list.forEach(function (r, i) {
      if (String(r.moist || '') !== '' && ['1', '2', '3', '0'].indexOf(String(r.moist)) < 0 &&
          !(num(r.moist) !== null && Math.abs(num(r.moist)) > 5)) {
        bad.push('第' + (i + 1) + '行 水分状态非法');
      }
      if (String(r.date || '').trim() === '') bad.push('第' + (i + 1) + '行 缺日期');
    });
    return bad;
  }

  global.Core = {
    TEAMS: TEAMS, RANGES: RANGES,
    MOIST_CODE_RULE: MOIST_CODE_RULE, MOIST_LIMIT: MOIST_LIMIT,
    SCORE_ITEMS: SCORE_ITEMS, CRAFT_MAX: CRAFT_MAX,
    DEFAULT_STANDARD: DEFAULT_STANDARD,
    blankRecord: blankRecord, blankMonth: blankMonth, teamBlank: teamBlank,
    fixMonths: fixMonths,
    num: num, isNormal: isNormal, normType: normType,
    moistDeduct: moistDeduct, moistValueDeduct: moistValueDeduct,
    moistStatus: moistStatus, moistIcon: moistIcon, isMoistNone: isMoistNone, MOIST_IC: MOIST_IC,
    summarize: summarize, computeRanks: computeRanks,
    rankOf: rankOf, validate: validate
  };
})(typeof window!=="undefined"?window:globalThis);
