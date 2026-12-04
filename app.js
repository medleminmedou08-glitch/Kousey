const S = { works: [], machines: [], logs: [], fuel: [] };
let tab = "time", work = null, armed = null, editId = null, editFuelId = null, repDate = "";
const DEF = { id: "main", name: "المشروع الرئيسي", ended: "" };
const works = () => S.works.length ? S.works : [DEF];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const day = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const clock = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };

const netPause = l => (l.pause || 0) + (l.pausedAt ? Math.round((Date.now() - l.pausedAt) / 60000) : 0);
const mins = l => Math.max(0, Math.round(((l.end || Date.now()) - l.start) / 60000) - netPause(l));
const hm = m => Math.floor(m / 60) + " س و " + pad(m % 60) + " د";
const hmShort = m => Math.floor(m / 60) + ":" + pad(m % 60);
const num = n => (Math.round(n * 100) / 100).toLocaleString("en-US");
const mname = id => S.machines.find(m => m.id === id)?.name || "آلية محذوفة";

function say(t) { $("msg").textContent = t; $("msg").hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $("msg").hidden = true, 3500); }
function span(date, from, to) {
  const s = new Date(date + "T" + from).getTime();
  let e = new Date(date + "T" + to).getTime();
  if (e <= s) { const d = new Date(e); d.setDate(d.getDate() + 1); e = d.getTime(); }
  return [s, e];
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem("kousey_db") || "{}");
    Object.assign(S, data);
    if (!Array.isArray(S.fuel)) S.fuel = [];
  } catch (e) {}
}
function save() { localStorage.setItem("kousey_db", JSON.stringify(S)); }
function put(kind, rec) {
  const key = rec.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  S[kind] = S[kind].filter(x => x.id !== key).concat({ ...rec, id: key });
  save(); render(); return key;
}
function drop(kind, id) { S[kind] = S[kind].filter(x => x.id !== id); save(); render(); }

function totals(wid, filterDate = "") {
  const out = {};
  const get = id => out[id] || (out[id] = { id, days: new Set(), min: 0, lit: 0 });
  S.logs.filter(l => l.work === wid && l.end && (!filterDate || day(l.start) === filterDate)).forEach(l => {
    const t = get(l.machine);
    t.min += mins(l);
    t.days.add(day(l.start));
  });
  S.fuel.filter(f => f.work === wid && (!filterDate || f.date === filterDate)).forEach(f => {
    const t = get(f.machine);
    t.lit += f.liters;
  });
  return Object.values(out).map(t => {
    const hours = t.min / 60;
    return {
      ...t,
      name: mname(t.id),
      days: t.days.size,
      ratePerHour: hours > 0 ? t.lit / hours : null
    };
  });
}

function render() {
  if (!works().some(w => w.id === work)) work = (works().find(w => !w.ended) || works()[0]).id;
  const W = works().find(w => w.id === work);

  $("workbar").innerHTML = `<select id="work">${works().map(w => `<option value="${esc(w.id)}" ${w.id === work ? "selected" : ""}>${esc(w.name)}${w.ended ? " (منتهٍ)" : ""}</option>`).join("")}</select>`;
  $("nav").innerHTML = [
    ["time", "المواقيت"],
    ["fuel", "الوقود"],
    ["report", "التقارير"],
    ["setup", "الآليات"]
  ].map(([k, n]) => `<button data-act="tab" data-id="${k}" aria-current="${tab === k}">${n}</button>`).join("");

  let h = "";
  if (tab === "setup") {
    h = `<h2>1. إضافة مشروع جديد</h2>
    <div class="card">
      <label>اسم المشروع / الورشة<input id="wname" placeholder="مثال: مشروع كرمسين"></label>
      <button class="p" data-act="addwork">حفظ المشروع</button>
    </div>
    <h2>2. إدخال آلية للخدمة</h2>
    <div class="card">
      <label>اسم الآلية ورقمها<input id="mn" placeholder="مثال: حفارة 01"></label>
      <label>اسم السائق (اختياري)<input id="md"></label>
      <button class="p" data-act="addmachine">إضافة الآلية</button>
    </div>
    <h2>الآليات المسجلة</h2>` + (S.machines.map(m => `
    <div class="card">
      <div class="row"><b>${esc(m.name)}</b>${S.logs.concat(S.fuel).some(x => x.machine === m.id) ? "" : `<button class="del" data-act="del" data-kind="machines" data-id="${esc(m.id)}">${armed === "machines" + m.id ? "تأكيد" : "حذف"}</button>`}</div>
      <div class="mut">${esc(m.driver || "بدون سائق")}</div>
    </div>`).join("") || '<p class="mut">لا توجد آليات مسجلة بعد.</p>') +
    `<h2>النسخ الاحتياطي للبيانات</h2>
    <div class="card">
      <div class="row">
        <button data-act="backup">حفظ نسخة احتياطية</button>
        <label class="btn-file">استرجاع نسخة<input type="file" id="restoreFile" accept=".json" hidden></label>
      </div>
    </div>`;
  } else if (!S.machines.length) {
    h = `<div class="card"><b>مرحباً بك في تطبيق قصي</b><p class="mut">للبدء، أضف الآليات التي دخلت الخدمة من تبويب الآليات.</p><button class="p" data-act="tab" data-id="setup">إضافة آلية الآن</button></div>`;
  } else if (tab === "time") {
    if (!W.ended) {
      h = `<h2>العدّاد المباشر للآليات</h2>` + S.machines.map(m => {
        const r = S.logs.find(l => l.machine === m.id && !l.end);
        const other = r && r.work !== work;
        const paused = r && r.pausedAt;
        let st = "متوقفة عن العمل";
        if (r) {
          if (other) st = "تعمل في مشروع آخر";
          else if (paused) st = `<span class="warn">متوقفة مؤقتاً (${esc(r.reason || "استراحة")})</span>`;
          else st = `بدأت ${clock(r.start)} · <span data-live="${r.id}">${hm(mins(r))}</span>`;
        }
        return `<div class="card"><div class="row">
          <div><b>${esc(m.name)}</b><div class="${r && !paused ? "run" : "mut"}">${st}</div></div>
          ${other ? "" : `<div class="row">
            ${r ? `<button data-act="pause" data-id="${esc(r.id)}">${paused ? "استئناف" : "توقف مؤقت"}</button>` : ""}
            <button class="${r ? "" : "p"}" data-act="${r ? "stop" : "start"}" data-id="${esc(r ? r.id : m.id)}">${r ? "إنهاء العمل" : "بدء العمل"}</button>
          </div>`}
        </div></div>`;
      }).join("");

      const e = editId ? S.logs.find(x => x.id === editId) : null;
      h += `<h2>${e ? "تعديل سجل عمل" : "إدخال وقت يدوياً"}</h2>
      <div class="card">
        <label>الآلية<select id="lm">${S.machines.map(m => `<option value="${esc(m.id)}" ${e?.machine === m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
        <div class="row">
          <label>التاريخ<input id="ld" type="date" value="${e ? day(e.start) : day(Date.now())}"></label>
          <label>وقت الابتداء<input id="lf" type="time" value="${e ? clock(e.start) : ""}"></label>
          <label>وقت التوقف<input id="lt" type="time" value="${e ? clock(e.end) : ""}"></label>
          <label>دقائق التوقف<input id="lp" type="number" min="0" value="${e ? (e.pause || 0) : ""}"></label>
        </div>
        <label>ملاحظة<input id="lr" value="${esc(e?.reason || "")}"></label>
        <div class="row">
          <button class="p" data-act="addlog">${e ? "حفظ التعديل" : "تسجيل الوقت"}</button>
          ${e ? `<button data-act="canceledit">إلغاء</button>` : ""}
        </div>
      </div>`;
    }

    h += `<h2>سجل ساعات العمل</h2>` + (S.logs.filter(l => l.work === work && l.end).sort((a, b) => b.start - a.start).map(l => `
    <div class="card">
      <div class="row"><b>${esc(mname(l.machine))}</b><b>${hm(mins(l))}</b></div>
      <div class="row mut">
        <span>${day(l.start)} · من ${clock(l.start)} إلى ${clock(l.end)}${l.pause ? " (توقف " + l.pause + " د)" : ""}</span>
        ${W.ended ? "" : `<div class="row">
          <button class="edit" data-act="edit" data-id="${esc(l.id)}">تعديل</button>
          <button class="del" data-act="del" data-kind="logs" data-id="${esc(l.id)}">${armed === "logs" + l.id ? "تأكيد" : "حذف"}</button>
        </div>`}
      </div>
    </div>`).join("") || '<p class="mut">لا توجد سجلات عمل مكتملة بعد.</p>');
  } else if (tab === "fuel") {
    if (!W.ended) {
      const ef = editFuelId ? S.fuel.find(x => x.id === editFuelId) : null;
      h = `<h2>${ef ? "تعديل تزويد الوقود" : "تسجيل تزويد بالوقود"}</h2>
      <div class="card">
        <label>الآلية<select id="fm">${S.machines.map(m => `<option value="${esc(m.id)}" ${ef?.machine === m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>
        <div class="row">
          <label>التاريخ<input id="fd" type="date" value="${ef ? ef.date : day(Date.now())}"></label>
          <label>الكمية (لتر)<input id="fl" type="number" min="0" step="any" inputmode="decimal" placeholder="0" value="${ef ? ef.liters : ""}"></label>
          <label>رقم الوصل<input id="fr" placeholder="اختياري" value="${esc(ef?.receipt || "")}"></label>
        </div>
        <div class="row">
          <button class="p" data-act="addfuel">${ef ? "حفظ التعديل" : "تسجيل الوقود"}</button>
          ${ef ? `<button data-act="canceledit">إلغاء</button>` : ""}
        </div>
      </div>`;
    }

    h += `<h2>سجل المحروقات</h2>` + (S.fuel.filter(f => f.work === work).sort((a, b) => b.date.localeCompare(a.date)).map(f => `
    <div class="card">
      <div class="row"><b>${esc(mname(f.machine))}</b><b>${num(f.liters)} لتر</b></div>
      <div class="row mut">
        <span>${esc(f.date)}${f.receipt ? " · وصل " + esc(f.receipt) : ""}</span>
        ${W.ended ? "" : `<div class="row">
          <button class="edit" data-act="editfuel" data-id="${esc(f.id)}">تعديل</button>
          <button class="del" data-act="del" data-kind="fuel" data-id="${esc(f.id)}">${armed === "fuel" + f.id ? "تأكيد" : "حذف"}</button>
        </div>`}
      </div>
    </div>`).join("") || '<p class="mut">لا يوجد وقود مسجل بعد.</p>');
  } else {
    const T = totals(work, repDate);
    const totalMin = T.reduce((a, b) => a + b.min, 0);
    const totalLit = T.reduce((a, b) => a + b.lit, 0);

    h = `<div class="card">
