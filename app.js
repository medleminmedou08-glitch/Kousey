var S = { works: [], machines: [], logs: [], fuel: [] };
var tab = "setup", work = "main", armed = null, editId = null, editFuelId = null, repDate = "";
var DEF = { id: "main", name: "المشروع الرئيسي", ended: "" };

function $(id) { return document.getElementById(id); }
function works() { return S.works.length ? S.works : [DEF]; }
function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/[&<>"']/g, function(c) { return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]; });
}
function pad(n) { return n < 10 ? "0" + n : "" + n; }
function day(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function clock(t) { var d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function netPause(l) { return (l.pause || 0) + (l.pausedAt ? Math.round((Date.now() - l.pausedAt) / 60000) : 0); }
function mins(l) { return Math.max(0, Math.round(((l.end || Date.now()) - l.start) / 60000) - netPause(l)); }
function hm(m) { return Math.floor(m / 60) + " س و " + pad(m % 60) + " د"; }
function hmShort(m) { return Math.floor(m / 60) + ":" + pad(m % 60); }
function num(n) { return (Math.round(n * 100) / 100).toString(); }

function findById(arr, id) {
  for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
  return null;
}
function mname(id) { var m = findById(S.machines, id); return m ? m.name : "آلية محذوفة"; }

function say(t) {
  var el = $("msg");
  el.textContent = t;
  el.style.display = "block";
  clearTimeout(say.t);
  say.t = setTimeout(function() { el.style.display = "none"; }, 3000);
}

function load() {
  try {
    var d = JSON.parse(localStorage.getItem("kousey_v2") || "{}");
    if (d.works) S.works = d.works;
    if (d.machines) S.machines = d.machines;
    if (d.logs) S.logs = d.logs;
    if (d.fuel) S.fuel = d.fuel;
  } catch (e) {}
  if (S.machines.length > 0) tab = "time";
}

function save() {
  try { localStorage.setItem("kousey_v2", JSON.stringify(S)); } catch (e) {}
}

function setTab(t) {
  tab = t; armed = null; editId = null; editFuelId = null;
  render();
}

function changeWork(w) {
  work = w; editId = null; editFuelId = null;
  render();
}

function addWork() {
  var n = $("wname").value.trim();
  if (!n) return say("اكتب اسم المشروع");
  var id = "w" + Date.now();
  S.works.push({ id: id, name: n, ended: "" });
  work = id;
  save(); render(); say("تم حفظ المشروع");
}

function addMachine() {
  var n = $("mn").value.trim();
  if (!n) return say("اكتب اسم الآلية");
  var d = $("md").value.trim();
  S.machines.push({ id: "m" + Date.now(), name: n, driver: d });
  tab = "time";
  save(); render(); say("تمت إضافة الآلية");
}

function delItem(k, id) {
  if (armed !== k + id) { armed = k + id; return render(); }
  armed = null;
  S[k] = S[k].filter(function(x) { return x.id !== id; });
  save(); render();
}

function startWork(mid) {
  if (!S.works.length) S.works.push(DEF);
  S.logs.push({ id: "l" + Date.now(), work: work, machine: mid, start: Date.now(), end: 0, pause: 0, pausedAt: 0, reason: "" });
  save(); render();
}

function pauseWork(lid) {
  var l = findById(S.logs, lid);
  if (!l) return;
  if (l.pausedAt) {
    l.pause = (l.pause || 0) + Math.round((Date.now() - l.pausedAt) / 60000);
    l.pausedAt = 0;
  } else {
    var r = prompt("سبب التوقف (اختياري):", l.reason || "");
    l.pausedAt = Date.now();
    if (r !== null) l.reason = r;
  }
  save(); render();
}

function stopWork(lid) {
  var l = findById(S.logs, lid);
  if (!l) return;
  l.pause = netPause(l);
  l.pausedAt = 0;
  l.end = Date.now();
  save(); render();
}

function saveManualLog() {
  var d = $("ld").value, f = $("lf").value, t = $("lt").value;
  var p = Math.max(0, Math.round(Number($("lp").value) || 0));
  if (!d || !f || !t) return say("أدخل التاريخ ووقت الابتداء والتوقف");
  var s = new Date(d + "T" + f).getTime();
  var e = new Date(d + "T" + t).getTime();
  if (e <= s) e += 86400000;
  if (p >= (e - s) / 60000) return say("التوقف أطول من العمل");
  if (!S.works.length) S.works.push(DEF);
  var rec = { id: editId || ("l" + Date.now()), work: work, machine: $("lm").value, start: s, end: e, pause: p, reason: $("lr").value.trim() };
  S.logs = S.logs.filter(function(x) { return x.id !== rec.id; }).concat([rec]);
  editId = null;
  save(); render(); say("تم حفظ السجل");
}

function saveFuel() {
  var d = $("fd").value, lit = Number($("fl").value);
  if (!d || !(lit > 0)) return say("أدخل كمية وقود صحيحة");
  if (!S.works.length) S.works.push(DEF);
  var rec = { id: editFuelId || ("f" + Date.now()), work: work, machine: $("fm").value, date: d, liters: lit, receipt: $("fr").value.trim() };
  S.fuel = S.fuel.filter(function(x) { return x.id !== rec.id; }).concat([rec]);
  editFuelId = null;
  save(); render(); say("تم تسجيل الوقود");
}

function toggleEndWork() {
  var W = findById(works(), work);
  if (W.ended) { W.ended = ""; save(); return render(); }
  if (S.logs.some(function(x) { return x.work === work && !x.end; })) return say("أوقف الآليات العاملة أولاً");
  if (armed !== "end") { armed = "end"; return render(); }
  armed = null;
  W.ended = day(Date.now());
  save(); render();
}

function shareReport() {
  var W = findById(works(), work);
  var T = getTotals();
  var txt = "تقرير مشروع: " + W.name + "\n" + T.map(function(t) {
    return "- " + t.name + ": " + hmShort(t.min) + " ساعة | " + num(t.lit) + " لتر";
  }).join("\n");
  if (navigator.share) navigator.share({ title: "تقرير قصي", text: txt });
  else say("تم تجهيز التقرير");
}

function getTotals() {
  var out = {};
  S.logs.forEach(function(l) {
    if (l.work === work && l.end && (!repDate || day(l.start) === repDate)) {
      if (!out[l.machine]) out[l.machine] = { id: l.machine, days: {}, min: 0, lit: 0 };
      out[l.machine].min += mins(l);
      out[l.machine].days[day(l.start)] = true;
    }
  });
  S.fuel.forEach(function(f) {
    if (f.work === work && (!repDate || f.date === repDate)) {
      if (!out[f.machine]) out[f.machine] = { id: f.machine, days: {}, min: 0, lit: 0 };
      out[f.machine].lit += f.liters;
    }
  });
  var res = [];
  for (var k in out) {
    var t = out[k];
    res.push({ name: mname(k), days: Object.keys(t.days).length, min: t.min, lit: t.lit, rate: t.min > 0 ? t.lit / (t.min / 60) : null });
  }
  return res;
}

function render() {
  var ws = works();
  var W = findById(ws, work) || ws[0];
  work = W.id;

  $("workbar").innerHTML = '<select onchange="changeWork(this.value)">' + ws.map(function(w) {
    return '<option value="' + esc(w.id) + '" ' + (w.id === work ? "selected" : "") + '>' + esc(w.name) + (w.ended ? " (منتهٍ)" : "") + '</option>';
  }).join("") + '</select>';

  ["time", "fuel", "report", "setup"].forEach(function(t) {
    var el = $("t-" + t);
    if (el) el.className = (t === tab) ? "active" : "";
  });

  var h = "";
  if (tab === "setup") {
    h = '<h2>1. إضافة مشروع جديد</h2><div class="card"><label>اسم المشروع<input id="wname" placeholder="مثال: مشروع كرمسين"></label><button class="p" onclick="addWork()">حفظ المشروع</button></div>' +
        '<h2>2. إدخال آلية للخدمة</h2><div class="card"><label>اسم الآلية<input id="mn" placeholder="مثال: حفارة 01"></label><label>اسم السائق (اختياري)<input id="md"></label><button class="p" onclick="addMachine()">إضافة الآلية</button></div>' +
        '<h2>الآليات المسجلة</h2>' + (S.machines.length ? S.machines.map(function(m) {
          var used = S.logs.concat(S.fuel).some(function(x) { return x.machine === m.id; });
          return '<div class="card"><div class="row"><b>' + esc(m.name) + '</b>' +
                 (used ? '' : '<button class="del" onclick="delItem(\'machines\',\'' + m.id + '\')">' + (armed === "machines" + m.id ? "تأكيد" : "حذف") + '</button>') +
                 '</div><div class="mut">' + esc(m.driver || "بدون سائق") + '</div></div>';
        }).join("") : '<p class="mut">لا توجد آليات مسجلة بعد.</p>');
  } else if (!S.machines.length) {
    h = '<div class="card"><b>مرحباً بك في تطبيق قصي</b><p class="mut">أضف الآليات التي دخلت الخدمة للبدء.</p><button class="p" onclick="setTab(\'setup\')">إضافة آلية الآن</button></div>';
  } else if (tab === "time") {
    if (!W.ended) {
      h = '<h2>العدّاد المباشر</h2>' + S.machines.map(function(m) {
        var r = S.logs.find(function(l) { return l.machine === m.id && !l.end; });
        var other = r && r.work !== work, paused = r && r.pausedAt;
        var st = r ? (other ? "تعمل في مشروع آخر" : paused ? '<span class="warn">متوقفة مؤقتاً (' + esc(r.reason || "استراحة") + ')</span>' : 'بدأت ' + clock(r.start) + ' · <span data-live="' + r.id + '">' + hm(mins(r)) + '</span>') : "متوقفة";
        var btns = other ? "" : '<div class="row">' +
          (r ? '<button onclick="pauseWork(\'' + r.id + '\')">' + (paused ? "استئناف" : "توقف مؤقت") + '</button>' : '') +
          '<button class="' + (r ? "" : "p") + '" onclick="' + (r ? 'stopWork(\'' + r.id + '\')' : 'startWork(\'' + m.id + '\')') + '">' + (r ? "إنهاء العمل" : "بدء العمل") + '</button></div>';
        return '<div class="card"><div class="row"><div><b>' + esc(m.name) + '</b><div class="' + (r && !paused ? "run" : "mut") + '">' + st + '</div></div>' + btns + '</div></div>';
      }).join("");

      var e = editId ? findById(S.logs, editId) : null;
      h += '<h2>' + (e ? "تعديل سجل" : "إدخال وقت يدوياً") + '</h2><div class="card">' +
           '<label>الآلية<select id="lm">' + S.machines.map(function(m) { return '<option value="' + m.id + '" ' + (e && e.machine === m.id ? "selected" : "") + '>' + esc(m.name) + '</option>'; }).join("") + '</select></label>' +
           '<div class="row"><label>التاريخ<input id="ld" type="date" value="' + (e ? day(e.start) : day(Date.now())) + '"></label>' +
           '<label>الابتداء<input id="lf" type="time" value="' + (e ? clock(e.start) : "") + '"></label>' +
