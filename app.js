var S = { works: [], machines: [], logs: [], fuel: [] };
var tab = "time", work = null, armed = null, editId = null, editFuelId = null, repDate = "";
var DEF = { id: "main", name: "المشروع الرئيسي", ended: "" };

function works() { return S.works.length ? S.works : [DEF]; }
function $(id) { return document.getElementById(id); }
function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/[&<>"']/g, function(c) {
    return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
  });
}
function pad(n) { var s = String(n); return s.length < 2 ? "0" + s : s; }
function day(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function clock(t) { var d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }

function netPause(l) {
  return (l.pause || 0) + (l.pausedAt ? Math.round((Date.now() - l.pausedAt) / 60000) : 0);
}
function mins(l) {
  var end = l.end || Date.now();
  return Math.max(0, Math.round((end - l.start) / 60000) - netPause(l));
}
function hm(m) { return Math.floor(m / 60) + " س و " + pad(m % 60) + " د"; }
function hmShort(m) { return Math.floor(m / 60) + ":" + pad(m % 60); }
function num(n) { return (Math.round(n * 100) / 100).toLocaleString("en-US"); }
function mname(id) {
  var m = S.machines.find(function(x) { return x.id === id; });
  return m ? m.name : "آلية محذوفة";
}

function say(t) {
  $("msg").textContent = t;
  $("msg").hidden = false;
  clearTimeout(say.t);
  say.t = setTimeout(function() { $("msg").hidden = true; }, 3000);
}

function span(date, from, to) {
  var s = new Date(date + "T" + from).getTime();
  var e = new Date(date + "T" + to).getTime();
  if (e <= s) { var d = new Date(e); d.setDate(d.getDate() + 1); e = d.getTime(); }
  return [s, e];
}

function load() {
  try {
    var d = JSON.parse(localStorage.getItem("kousey_db") || "{}");
    if (d.works) S.works = d.works;
    if (d.machines) S.machines = d.machines;
    if (d.logs) S.logs = d.logs;
    if (d.fuel) S.fuel = d.fuel;
  } catch (e) {}
}

function save() {
  try { localStorage.setItem("kousey_db", JSON.stringify(S)); } catch (e) {}
}

function put(k, rec) {
  var id = rec.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
  rec.id = id;
  S[k] = S[k].filter(function(x) { return x.id !== id; }).concat([rec]);
  save();
  render();
  return id;
}

function drop(k, id) {
  S[k] = S[k].filter(function(x) { return x.id !== id; });
  save();
  render();
}

function totals(wid, fd) {
  var out = {};
  function get(id) {
    if (!out[id]) out[id] = { id: id, days: {}, min: 0, lit: 0 };
    return out[id];
  }
  S.logs.forEach(function(l) {
    if (l.work === wid && l.end && (!fd || day(l.start) === fd)) {
      var t = get(l.machine);
      t.min += mins(l);
      t.days[day(l.start)] = true;
    }
  });
  S.fuel.forEach(function(f) {
    if (f.work === wid && (!fd || f.date === fd)) {
      get(f.machine).lit += f.liters;
    }
  });
  return Object.keys(out).map(function(id) {
    var t = out[id];
    return {
      id: id,
      name: mname(id),
      days: Object.keys(t.days).length,
      min: t.min,
      lit: t.lit,
      rate: t.min > 0 ? t.lit / (t.min / 60) : null
    };
  });
}

function render() {
  var ws = works();
  if (!ws.some(function(w) { return w.id === work; })) {
    var active = ws.find(function(w) { return !w.ended; });
    work = (active || ws[0]).id;
  }
  var W = ws.find(function(w) { return w.id === work; });

  $("workbar").innerHTML = '<select id="work">' + ws.map(function(w) {
    return '<option value="' + esc(w.id) + '" ' + (w.id === work ? "selected" : "") + '>' + esc(w.name) + (w.ended ? " (منتهٍ)" : "") + '</option>';
  }).join("") + '</select>';

  var btns = $("nav").querySelectorAll("button");
  for (var i = 0; i < btns.length; i++) {
    btns[i].setAttribute("aria-current", btns[i].getAttribute("data-id") === tab ? "true" : "false");
  }

  var h = "";
  if (tab === "setup") {
    h = '<h2>1. إضافة مشروع</h2><div class="card"><label>اسم المشروع<input id="wname" placeholder="مثال: مشروع كرمسين"></label><button class="p" data-act="addwork">حفظ المشروع</button></div>' +
        '<h2>2. إدخال آلية للخدمة</h2><div class="card"><label>اسم الآلية<input id="mn" placeholder="مثال: حفارة 01"></label><label>السائق<input id="md"></label><button class="p" data-act="addmachine">إضافة الآلية</button></div>' +
        '<h2>الآليات المسجلة</h2>';
    if (S.machines.length) {
      h += S.machines.map(function(m) {
        var used = S.logs.concat(S.fuel).some(function(x) { return x.machine === m.id; });
        return '<div class="card"><div class="row"><b>' + esc(m.name) + '</b>' +
               (used ? '' : '<button class="del" data-act="del" data-kind="machines" data-id="' + esc(m.id) + '">' + (armed === "machines" + m.id ? "تأكيد" : "حذف") + '</button>') +
               '</div><div class="mut">' + esc(m.driver || "بدون سائق") + '</div></div>';
      }).join("");
    } else {
      h += '<p class="mut">لا توجد آليات بعد.</p>';
    }
  } else if (!S.machines.length) {
    h = '<div class="card"><b>مرحباً بك في تطبيق قصي</b><p class="mut">أضف الآليات التي دخلت الخدمة للبدء.</p><button class="p" data-act="tab" data-id="setup">إضافة آلية الآن</button></div>';
  } else if (tab === "time") {
    if (!W.ended) {
      h = '<h2>العدّاد المباشر</h2>' + S.machines.map(function(m) {
        var r = S.logs.find(function(l) { return l.machine === m.id && !l.end; });
        var other = r && r.work !== work;
        var paused = r && r.pausedAt;
        var st = "متوقفة";
        if (r) {
          if (other) st = "تعمل في مشروع آخر";
          else if (paused) st = '<span class="warn">متوقفة مؤقتاً (' + esc(r.reason || "استراحة") + ')</span>';
          else st = 'بدأت ' + clock(r.start) + ' · <span data-live="' + r.id + '">' + hm(mins(r)) + '</span>';
        }
        var actions = "";
        if (!other) {
          actions = '<div class="row">' +
            (r ? '<button data-act="pause" data-id="' + esc(r.id) + '">' + (paused ? "استئناف" : "توقف مؤقت") + '</button>' : '') +
            '<button class="' + (r ? "" : "p") + '" data-act="' + (r ? "stop" : "start") + '" data-id="' + esc(r ? r.id : m.id) + '">' + (r ? "إنهاء العمل" : "بدء العمل") + '</button></div>';
        }
        return '<div class="card"><div class="row"><div><b>' + esc(m.name) + '</b><div class="' + (r && !paused ? "run" : "mut") + '">' + st + '</div></div>' + actions + '</div></div>';
      }).join("");

      var e = editId ? S.logs.find(function(x) { return x.id === editId; }) : null;
      h += '<h2>' + (e ? "تعديل سجل" : "إدخال يدوي") + '</h2><div class="card">' +
           '<label>الآلية<select id="lm">' + S.machines.map(function(m) {
             return '<option value="' + esc(m.id) + '" ' + (e && e.machine === m.id ? "selected" : "") + '>' + esc(m.name) + '</option>';
           }).join("") + '</select></label>' +
           '<div class="row"><label>التاريخ<input id="ld" type="date" value="' + (e ? day(e.start) : day(Date.now())) + '"></label>' +
           '<label>الابتداء<input id="lf" type="time" value="' + (e ? clock(e.start) : "") + '"></label>' +
           '<label>التوقف<input id="lt" type="time" value="' + (e ? clock(e.end) : "") + '"></label>' +
           '<label>دقائق التوقف<input id="lp" type="number" min="0" value="' + (e ? (e.pause || 0) : "") + '"></label></div>' +
           '<label>ملاحظة<input id="lr" value="' + esc(e ? e.reason : "") + '"></label>' +
           '<div class="row"><button class="p" data-act="addlog">' + (e ? "حفظ التعديل" : "تسجيل الوقت") + '</button>' +
           (e ? '<button data-act="canceledit">إلغاء</button>' : '') + '</div></div>';
    }

    var doneLogs = S.logs.filter(function(l) { return l.work === work && l.end; }).sort(function(a, b) { return b.start - a.start; });
    h += '<h2>سجل ساعات العمل</h2>' + (doneLogs.length ? doneLogs.map(function(l) {
      return '<div class="card"><div class="row"><b>' + esc(mname(l.machine)) + '</b><b>' + hm(mins(l)) + '</b></div>' +
             '<div class="row mut"><span>' + day(l.start) + ' · ' + clock(l.start) + ' - ' + clock(l.end) + (l.pause ? " (توقف " + l.pause + " د)" : "") + '</span>' +
             (W.ended ? '' : '<div class="row"><button class="edit" data-act="edit" data-id="' + esc(l.id) + '">تعديل</button><button class="del" data-act="del" data-kind="logs" data-id="' + esc(l.id) + '">' + (armed === "logs" + l.id ? "تأكيد" : "حذف") + '</button></div>') +
             '</div></div>';
    }).join("") : '<p class="mut">لا توجد سجلات بعد.</p>');
  } else if (tab === "fuel") {
    if (!W.ended) {
      var ef = editFuelId ? S.fuel.find(function(x) { return x.id === editFuelId; }) : null;
      h = '<h2>' + (ef ? "تعديل الوقود" : "تسجيل الوقود") + '</h2><div class="card">' +
          '<label>الآلية<select id="fm">' + S.machines.map(function(m) {
            return '<option value="' + esc(m.id) + '" ' + (ef && ef.machine === m.id ? "selected" : "") + '>' + esc(m.name) + '</option>';
          }).join("") + '</select></label>' +
          '<div class="row"><label>التاريخ<input id="fd" type="date" value="' + (ef ? ef.date : day(Date.now())) + '"></label>' +
          '<label>الكمية (لتر)<input id="fl" type="number" min="0" step="any" value="' + (ef ? ef.liters : "") + '"></label>' +
          '<label>الوصل<input id="fr" value="' + esc(ef ? ef.receipt : "") + '"></label></div>' +
          '<div class="row"><button class="p" data-act="addfuel">' + (ef ? "حفظ التعديل" : "تسجيل الوقود") + '</button>' +
          (ef ? '<button data-act="canceledit">إلغاء</button>' : '') + '</div></div>';
    }
    var fList = S.fuel.filter(function(f) { return f.work === work; }).sort(function(a, b) { return b.date.localeCompare(a.date); });
    h += '<h2>سجل المحروقات</h2>' + (fList.length ? fList.map(function(f) {
