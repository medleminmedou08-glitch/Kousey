const S = { works: [], machines: [], logs: [], fuel: [] };
let tab = "time", work = null, ready = false, armed = null, pending = false;
let editLogId = null, editFuelId = null, repDate = "";
const DEF = { id: "main", name: "المشروع الرئيسي", ended: "" };
const works = () => S.works.length ? S.works : [DEF];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const day = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) };
const clock = t => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()) };

const netPause = l => (l.pause || 0) + (l.pausedAt ? Math.round((Date.now() - l.pausedAt) / 60000) : 0);
const mins = l => {
  const end = l.end || Date.now();
  return Math.max(0, Math.round((end - l.start) / 60000) - netPause(l));
};

const hm = m => Math.floor(m / 60) + ":" + pad(m % 60);
const num = n => (Math.round(n * 100) / 100).toLocaleString("en-US");
const mname = id => S.machines.find(m => m.id === id)?.name || "آلية محذوفة";

function say(t) { $("msg").textContent = t; $("msg").hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $("msg").hidden = true, 4000) }
function span(date, from, to) { const s = new Date(date + "T" + from).getTime(); let e = new Date(date + "T" + to).getTime(); if (e <= s) { const d = new Date(e); d.setDate(d.getDate() + 1); e = d.getTime() } return [s, e] }

function totals(wid, filterDate = "") {
  const out = {}; const get = id => out[id] || (out[id] = { id, days: new Set(), min: 0, lit: 0, fcost: 0, running: 0 });
  S.logs.filter(l => l.work === wid && (!filterDate || day(l.start) === filterDate)).forEach(l => {
    const t = get(l.machine);
    if (l.end) { t.min += mins(l); t.days.add(day(l.start)) } else t.running++;
  });
  S.fuel.filter(f => f.work === wid && (!filterDate || f.date === filterDate)).forEach(f => {
    const t = get(f.machine);
    t.lit += f.liters; t.fcost += f.liters * (f.price || 0);
  });
  return Object.values(out).map(t => {
    const m = S.machines.find(x => x.id === t.id);
    return { ...t, name: mname(t.id), days: t.days.size, rent: t.min / 60 * (m?.rate || 0), per: t.min ? t.lit / (t.min / 60) : null };
  });
}

/* التخزين */
function local() { try { Object.assign(S, JSON.parse(localStorage.getItem("fleet") || "{}")) } catch (e) { } }
function saveLocal() { try { localStorage.setItem("fleet", JSON.stringify(S)); return true } catch (e) { return false } }
async function put(kind, rec) {
  const { id, ...body } = rec; const key = id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  S[kind] = S[kind].filter(x => x.id !== key).concat({ ...body, id: key });
  if (!saveLocal()) say("تنبيه: لن تبقى البيانات بعد إغلاق الصفحة");
  render(); return key;
}
async function drop(kind, id) { S[kind] = S[kind].filter(x => x.id !== id); saveLocal(); render() }

/* العرض */
const field = (label, id, attrs = "") => `<label>${label}<input id="${id}" ${attrs}></label>`;
const picker = (id, sel = "") => `<label>الآلية<select id="${id}">${S.machines.map(m => `<option value="${esc(m.id)}" ${m.id === sel ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select></label>`;
const delBtn = (kind, id) => `<button class="del" data-act="del" data-kind="${kind}" data-id="${esc(id)}">${armed === kind + id ? "تأكيد الحذف" : "حذف"}</button>`;
const editBtn = (kind, id) => `<button class="edit" data-act="edit" data-kind="${kind}" data-id="${esc(id)}">تعديل</button>`;

function render() {
  if (!ready) return;
  const a = document.activeElement;
  if (a && $("view").contains(a) && /INPUT|SELECT/.test(a.tagName)) { pending = true; return }
  pending = false;
  const keep = {}; $("view").querySelectorAll("input,select").forEach(e => { if (e.type !== "file") keep[e.id] = e.value });
  if (!works().some(w => w.id === work)) work = (works().find(w => !w.ended) || works()[0]).id;
  const W = works().find(w => w.id === work);

  $("workbar").innerHTML = `<label>المشروع<select id="work">${works().map(w => `<option value="${esc(w.id)}" ${w.id === work ? "selected" : ""}>${esc(w.name)}${w.ended ? " (منتهٍ)" : ""}</option>`).join("")}</select></label>`;
  $("nav").innerHTML = [["time", "الوقت"], ["fuel", "المحروقات"], ["report", "التقرير"], ["setup", "الإعداد"]].map(([k, n]) => `<button data-act="tab" data-id="${k}" aria-current="${tab === k}">${n}</button>`).join("");

  let h = "";
  if (tab === "setup") {
    h = `<h2>مشروع أشغال جديد</h2><div class="card">${field("اسم المشروع أو الموقع", "wname")}<button class="p" data-act="addwork">إضافة المشروع</button></div>
    <h2>آلية جديدة</h2><div class="card">${field("اسم الآلية ورقمها", "mn", 'placeholder="حفارة 01"')}${field("السائق", "md")}${field("سعر ساعة الإيجار بالأوقية (اختياري)", "mr", 'type="number" min="0" inputmode="decimal"')}<button class="p" data-act="addmachine">إضافة الآلية</button></div>
    <h2>الآليات</h2>` + (S.machines.map(m => `<div class="card"><div class="row"><b>${esc(m.name)}</b>${S.logs.concat(S.fuel).some(x => x.machine === m.id) ? "" : delBtn("machines", m.id)}</div><div class="mut">${esc(m.driver || "بدون سائق")}${m.rate ? " · " + num(m.rate) + " أوقية/ساعة" : ""}</div></div>`).join("") || '<p class="mut">لا توجد آليات بعد.</p>')
    + `<h2>النسخ الاحتياطي والبيانات</h2><div class="card">
      <div class="mut">احفظ نسخة احتياطية من جميع المشاريع والسجلات على هاتفك لتجنب فقدانها.</div>
      <div class="row">
        <button class="p" data-act="backup">تصدير نسخة (JSON)</button>
        <label class="btn-file">استيراد نسخة<input type="file" id="restoreFile" accept=".json" hidden></label>
      </div>
    </div>`;
  } else if (!S.machines.length) {
    h = `<div class="card"><b>ابدأ من هنا</b><div class="mut">أضف آلية واحدة على الأقل، ثم سجّل الوقت والمحروقات.</div><button class="p" data-act="tab" data-id="setup">فتح الإعداد</button></div>`;
  } else if (tab === "time") {
    if (!W.ended) {
      h = "<h2>عدّاد الوقت المباشر</h2>" + S.machines.map(m => {
        const r = S.logs.find(l => l.machine === m.id && !l.end);
        const other = r && r.work !== work;
        const isPaused = r && r.pausedAt;
        let status = "متوقفة";
        if (r) {
          if (other) status = "تعمل في مشروع آخر";
          else if (isPaused) status = `<span class="warn">متوقفة مؤقتاً (${r.reason ? esc(r.reason) : "بدون سبب"})</span>`;
          else status = `تعمل منذ ${clock(r.start)} · <span data-live="${r.id}">${hm(mins(r))}</span>`;
        }
        return `<div class="card"><div class="row">
          <div><b>${esc(m.name)}</b><div class="${r && !isPaused ? "run" : "mut"}">${status}</div></div>
          ${other ? "" : `<div class="row">
            ${r ? `<button data-act="pause" data-id="${esc(r.id)}">${isPaused ? "استئناف" : "توقف مؤقت"}</button>` : ""}
            <button class="${r ? "" : "p"}" data-act="${r ? "stop" : "start"}" data-id="${esc(r ? r.id : m.id)}">${r ? "إنهاء" : "بدء العمل"}</button>
          </div>`}
        </div></div>`;
      }).join("");

      const eLog = editLogId ? S.logs.find(x => x.id === editLogId) : null;
      h += `<h2>${eLog ? "تعديل سجل الوقت" : "إدخال يدوي"}</h2><div class="card">
        ${picker("lm", eLog?.machine)}
        <div class="row">
          ${field("التاريخ", "ld", `type="date" value="${eLog ? day(eLog.start) : day(Date.now())}"`)}
          ${field("البداية", "lf", `type="time" value="${eLog ? clock(eLog.start) : ""}"`)}
          ${field("النهاية", "lt", `type="time" value="${eLog ? clock(eLog.end) : ""}"`)}
          ${field("التوقف (دقيقة)", "lp", `type="number" min="0" inputmode="numeric" value="${eLog ? (eLog.pause || 0) : ""}"`)}
        </div>
        ${field("ملاحظة / سبب التوقف (اختياري)", "lr", `value="${esc(eLog?.reason || "")}"`)}
        <div class="row">
          <button class="p" data-act="addlog">${eLog ? "تحديث السجل" : "حفظ الوقت"}</button>
          ${eLog ? `<button data-act="canceledit">إلغاء</button>` : ""}
        </div>
      </div>`;
    }
    h += "<h2>سجل الوقت</h2>" + (S.logs.filter(l => l.work === work && l.end).sort((a, b) => b.start - a.start).map(l =>
      `<div class="card">
        <div class="row"><b>${esc(mname(l.machine))}</b><b>${hm(mins(l))} س</b></div>
        <div class="row mut">
          <span>${day(l.start)} · من ${clock(l.start)} إلى ${clock(l.end)}${l.pause ? " · توقف " + Number(l.pause) + " د" : ""}${l.reason ? " (" + esc(l.reason) + ")" : ""}</span>
          ${W.ended ? "" : `<div class="row">${editBtn("logs", l.id)}${delBtn("logs", l.id)}</div>`}
        </div>
      </div>`).join("") || '<p class="mut">لا يوجد وقت مسجل بعد.</p>');
  } else if (tab === "fuel") {
    if (!W.ended) {
      const eFuel = editFuelId ? S.fuel.find(x => x.id === editFuelId) : null;
      h = `<h2>${eFuel ? "تعديل تزويد الوقود" : "تزويد بالوقود"}</h2><div class="card">
        ${picker("fm", eFuel?.machine)}
        <div class="row">
          ${field("التاريخ", "fd", `type="date" value="${eFuel ? eFuel.date : day(Date.now())}"`)}
          ${field("الكمية (لتر)", "fl", `type="number" min="0" step="any" inputmode="decimal" value="${eFuel ? eFuel.liters : ""}"`)}
          ${field("سعر اللتر (أوقية)", "fp", `type="number" min="0" step="any" inputmode="decimal" value="${eFuel ? (eFuel.price || "") : ""}"`)}
          ${field("رقم الوصل", "fr", `value="${esc(eFuel?.receipt || "")}"`)}
          ${field("قراءة العداد", "fh", `type="number" min="0" step="any" inputmode="decimal" value="${eFuel ? (eFuel.meter || "") : ""}"`)}
        </div>
        <div class="row">
          <button class="p" data-act="addfuel">${eFuel ? "تحديث التزويد" : "حفظ التزويد"}</button>
          ${eFuel ? `<button data-act="canceledit">إلغاء</button>` : ""}
        </div>
      </div>`;
    }
