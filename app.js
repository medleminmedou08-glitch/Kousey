const S={works:[],machines:[],logs:[],fuel:[]};
let tab="time",work=null,ready=false,armed=null,pending=false;
const DEF={id:"main",name:"المشروع الرئيسي",ended:""};
const works=()=>S.works.length?S.works:[DEF];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const day=t=>{const d=new Date(t);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const clock=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
const mins=l=>l.end?Math.max(0,Math.round((l.end-l.start)/60000)-(l.pause||0)):0;
const hm=m=>Math.floor(m/60)+":"+pad(m%60);
const num=n=>(Math.round(n*100)/100).toLocaleString("en-US");
const mname=id=>S.machines.find(m=>m.id===id)?.name||"آلية محذوفة";
function say(t){$("msg").textContent=t;$("msg").hidden=false;clearTimeout(say.t);say.t=setTimeout(()=>$("msg").hidden=true,4000)}
function span(date,from,to){const s=new Date(date+"T"+from).getTime();let e=new Date(date+"T"+to).getTime();if(e<=s){const d=new Date(e);d.setDate(d.getDate()+1);e=d.getTime()}return[s,e]}
function totals(wid){
  const out={};const get=id=>out[id]||(out[id]={id,days:new Set(),min:0,lit:0,fcost:0,running:0});
  S.logs.filter(l=>l.work===wid).forEach(l=>{const t=get(l.machine);if(l.end){t.min+=mins(l);t.days.add(day(l.start))}else t.running++});
  S.fuel.filter(f=>f.work===wid).forEach(f=>{const t=get(f.machine);t.lit+=f.liters;t.fcost+=f.liters*(f.price||0)});
  return Object.values(out).map(t=>{const m=S.machines.find(x=>x.id===t.id);return{...t,name:mname(t.id),days:t.days.size,rent:t.min/60*(m?.rate||0),per:t.min?t.lit/(t.min/60):null}});
}

/* التخزين */
function local(){try{Object.assign(S,JSON.parse(localStorage.getItem("fleet")||"{}"))}catch(e){}}
function saveLocal(){try{localStorage.setItem("fleet",JSON.stringify(S));return true}catch(e){return false}}
async function put(kind,rec){
  const {id,...body}=rec;const key=id||Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  S[kind]=S[kind].filter(x=>x.id!==key).concat({...body,id:key});
  if(!saveLocal())say("تنبيه: لن تبقى البيانات بعد إغلاق الصفحة");
  render();return key;
}
async function drop(kind,id){S[kind]=S[kind].filter(x=>x.id!==id);saveLocal();render()}

/* العرض */
const field=(label,id,attrs="")=>`<label>${label}<input id="${id}" ${attrs}></label>`;
const picker=id=>`<label>الآلية<select id="${id}">${S.machines.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></label>`;
const delBtn=(kind,id)=>`<button class="del" data-act="del" data-kind="${kind}" data-id="${esc(id)}">${armed===kind+id?"اضغط مرة ثانية للحذف":"حذف"}</button>`;
function render(){
  if(!ready)return;
  const a=document.activeElement;
  if(a&&$("view").contains(a)&&/INPUT|SELECT/.test(a.tagName)){pending=true;return}
  pending=false;
  const keep={};$("view").querySelectorAll("input,select").forEach(e=>keep[e.id]=e.value);
  if(!works().some(w=>w.id===work))work=(works().find(w=>!w.ended)||works()[0]).id;
  const W=works().find(w=>w.id===work);
  $("workbar").innerHTML=`<label>المشروع<select id="work">${works().map(w=>`<option value="${esc(w.id)}" ${w.id===work?"selected":""}>${esc(w.name)}${w.ended?" (منتهٍ)":""}</option>`).join("")}</select></label>`;
  $("nav").innerHTML=[["time","الوقت"],["fuel","المحروقات"],["report","التقرير"],["setup","الإعداد"]].map(([k,n])=>`<button data-act="tab" data-id="${k}" aria-current="${tab===k}">${n}</button>`).join("");
  let h="";
  if(tab==="setup"){
    h=`<h2>مشروع أشغال جديد</h2><div class="card">${field("اسم المشروع أو الموقع","wname")}<button class="p" data-act="addwork">إضافة المشروع</button></div>
    <h2>آلية جديدة</h2><div class="card">${field("اسم الآلية ورقمها","mn",'placeholder="حفارة 01"')}${field("السائق","md")}${field("سعر ساعة الإيجار بالأوقية (اختياري)","mr",'type="number" min="0" inputmode="decimal"')}<button class="p" data-act="addmachine">إضافة الآلية</button></div>
    <h2>الآليات</h2>`+(S.machines.map(m=>`<div class="card"><div class="row"><b>${esc(m.name)}</b>${S.logs.concat(S.fuel).some(x=>x.machine===m.id)?"":delBtn("machines",m.id)}</div><div class="mut">${esc(m.driver||"بدون سائق")}${m.rate?" · "+num(m.rate)+" أوقية/ساعة":""}</div></div>`).join("")||'<p class="mut">لا توجد آليات بعد.</p>');
  }else if(!S.machines.length){
    h=`<div class="card"><b>ابدأ من هنا</b><div class="mut">أضف آلية واحدة على الأقل، ثم سجّل الوقت والمحروقات.</div><button class="p" data-act="tab" data-id="setup">فتح الإعداد</button></div>`;
  }else if(tab==="time"){
    if(!W.ended){
      h="<h2>عدّاد الوقت المباشر</h2>"+S.machines.map(m=>{const r=S.logs.find(l=>l.machine===m.id&&!l.end);const other=r&&r.work!==work;
        return`<div class="card"><div class="row"><div><b>${esc(m.name)}</b><div class="${r?"run":"mut"}">${r?(other?"تعمل في مشروع آخر":"تعمل منذ "+clock(r.start)+' · <span data-since="'+Number(r.start)+'">'+hm(Math.floor((Date.now()-r.start)/60000))+"</span>"):"متوقفة"}</div></div>${other?"":`<button class="${r?"":"p"}" data-act="${r?"stop":"start"}" data-id="${esc(r?r.id:m.id)}">${r?"إيقاف":"بدء العمل"}</button>`}</div></div>`}).join("")
      +`<h2>إدخال يدوي</h2><div class="card">${picker("lm")}<div class="row">${field("التاريخ","ld",`type="date" value="${day(Date.now())}"`)}${field("البداية","lf",'type="time"')}${field("النهاية","lt",'type="time"')}${field("التوقف (دقيقة)","lp",'type="number" min="0" inputmode="numeric"')}</div><button class="p" data-act="addlog">حفظ الوقت</button></div>`;
    }
    h+="<h2>سجل الوقت</h2>"+(S.logs.filter(l=>l.work===work&&l.end).sort((a,b)=>b.start-a.start).map(l=>`<div class="card"><div class="row"><b>${esc(mname(l.machine))}</b><b>${hm(mins(l))} س</b></div><div class="row mut"><span>${day(l.start)} · من ${clock(l.start)} إلى ${clock(l.end)}${l.pause?" · توقف "+Number(l.pause)+" د":""}</span>${W.ended?"":delBtn("logs",l.id)}</div></div>`).join("")||'<p class="mut">لا يوجد وقت مسجل بعد.</p>');
  }else if(tab==="fuel"){
    if(!W.ended)h=`<h2>تزويد بالوقود</h2><div class="card">${picker("fm")}<div class="row">${field("التاريخ","fd",`type="date" value="${day(Date.now())}"`)}${field("الكمية (لتر)","fl",'type="number" min="0" step="any" inputmode="decimal"')}${field("سعر اللتر (أوقية)","fp",'type="number" min="0" step="any" inputmode="decimal"')}${field("رقم الوصل","fr")}${field("قراءة العداد","fh",'type="number" min="0" step="any" inputmode="decimal"')}</div><button class="p" data-act="addfuel">حفظ التزويد</button></div>`;
    h+="<h2>سجل المحروقات</h2>"+(S.fuel.filter(f=>f.work===work).sort((a,b)=>b.date.localeCompare(a.date)).map(f=>`<div class="card"><div class="row"><b>${esc(mname(f.machine))}</b><b>${num(f.liters)} لتر</b></div><div class="row mut"><span>${esc(f.date)}${f.price?" · "+num(f.liters*f.price)+" أوقية":""}${f.receipt?" · وصل "+esc(f.receipt):""}${f.meter?" · عداد "+num(f.meter):""}</span>${W.ended?"":delBtn("fuel",f.id)}</div></div>`).join("")||'<p class="mut">لا يوجد تزويد مسجل بعد.</p>');
  }else{
    const T=totals(work),sum=k=>T.reduce((a,t)=>a+t[k],0);
    h=`<div class="card"><div class="mut">${W.ended?"انتهت الأشغال في "+esc(W.ended):"الأشغال جارية"}</div><div class="row"><div><div class="big">${hm(sum("min"))}</div><div class="mut">مجموع ساعات العمل</div></div><div><div class="big">${num(sum("lit"))}</div><div class="mut">لتر وقود</div></div></div><div>تكلفة الوقود: <b>${num(sum("fcost"))}</b> أوقية<br>مستحقات الإيجار: <b>${num(sum("rent"))}</b> أوقية</div></div>
    <div class="card scroll"><table><tr><th>الآلية</th><th>الأيام</th><th>الساعات</th><th>اللترات</th><th>لتر/ساعة</th><th>الوقود</th><th>الإيجار</th></tr>${T.map(t=>`<tr><td>${esc(t.name)}</td><td>${t.days}</td><td>${hm(t.min)}</td><td>${num(t.lit)}</td><td>${t.per===null?"–":num(t.per)}</td><td>${num(t.fcost)}</td><td>${num(t.rent)}</td></tr>`).join("")}</table></div>
    <div class="row"><button data-act="csv">تنزيل التقرير (Excel)</button><button class="p" data-act="end">${W.ended?"إعادة فتح الأشغال":armed==="end"?"اضغط للتأكيد":"إنهاء الأشغال"}</button></div>`;
  }
  $("view").innerHTML=h;
  Object.entries(keep).forEach(([k,v])=>{const e=$(k);if(e&&v)e.value=v});
}
const val=id=>$(id)?.value.trim()||"";
const clear=(...ids)=>ids.forEach(i=>{if($(i))$(i).value=""});
async function act(a,id,kind){
  const W=works().find(w=>w.id===work);
  if(["start","addlog","addfuel"].includes(a)&&!S.works.length){const{id:key,...body}=DEF;if(!await put("works",{...body,id:key}))return}
  if(a==="tab"){tab=id;armed=null;$("view").innerHTML="";return render()}
  if(a==="del"){if(armed!==kind+id){armed=kind+id;return render()}armed=null;return drop(kind,id)}
  if(a==="addwork"){const name=val("wname");if(!name)return say("اكتب اسم المشروع");const k=await put("works",{name,ended:""});if(k){work=k;clear("wname");say("تمت إضافة المشروع");render()}return}
  if(a==="addmachine"){const name=val("mn");if(!name)return say("اكتب اسم الآلية");if(await put("machines",{name,driver:val("md"),rate:Math.max(0,+val("mr")||0)})){clear("mn","md","mr");say("تمت إضافة الآلية");render()}return}
  if(a==="start"){if(S.logs.some(l=>l.machine===id&&!l.end))return;return put("logs",{work,machine:id,start:Date.now(),end:0,pause:0})}
  if(a==="stop"){const l=S.logs.find(x=>x.id===id);if(l)return put("logs",{...l,end:Date.now()});return}
  if(a==="addlog"){
    const d=val("ld"),f=val("lf"),t=val("lt"),pause=Math.max(0,Math.round(+val("lp")||0));
    if(!d||!f||!t)return say("أدخل التاريخ ووقت البداية والنهاية");
    if(f===t)return say("وقت النهاية يساوي وقت البداية");
    const[start,end]=span(d,f,t);if(pause>=(end-start)/60000)return say("مدة التوقف أطول من مدة العمل");
    const machine=val("lm");
    if(S.logs.some(l=>l.machine===machine&&start<(l.end||Date.now())&&end>l.start))return say("هذا الوقت يتداخل مع تسجيل آخر لنفس الآلية");
    if(await put("logs",{work,machine,start,end,pause})){clear("lf","lt","lp");say("تم حفظ الوقت");render()}return;
  }
  if(a==="addfuel"){
    const liters=+val("fl"),date=val("fd");if(!date||!(liters>0))return say("أدخل التاريخ وكمية أكبر من صفر");
    if(await put("fuel",{work,machine:val("fm"),date,liters,price:Math.max(0,+val("fp")||0),receipt:val("fr"),meter:+val("fh")||0})){clear("fl","fr","fh");say("تم حفظ التزويد");render()}return;
  }
  if(a==="end"){
    if(W.ended)return put("works",{...W,ended:""});
    if(S.logs.some(l=>l.work===work&&!l.end))return say("أوقف الآليات العاملة قبل إنهاء الأشغال");
    if(armed!=="end"){armed="end";return render()}armed=null;return put("works",{...W,ended:day(Date.now())});
  }
  if(a==="csv"){
    const cell=v=>{let s=String(v);if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
    const rows=[["المشروع",W.name],["الآلية","الأيام","الساعات (عشري)","اللترات","لتر/ساعة","تكلفة الوقود","الإيجار"]].concat(totals(work).map(t=>[t.name,t.days,(t.min/60).toFixed(2),t.lit,t.per===null?"":t.per.toFixed(2),t.fcost.toFixed(2),t.rent.toFixed(2)]));
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(cell).join(",")).join("\r\n")],{type:"text/csv"}));
    link.download="fleet-report.csv";link.click();
  }
}
let busy=false;
document.addEventListener("click",async e=>{const b=e.target.closest("button[data-act]");if(!b||busy)return;busy=true;if(document.activeElement?.blur)document.activeElement.blur();try{await act(b.dataset.act,b.dataset.id,b.dataset.kind);render()}finally{busy=false}});
document.addEventListener("change",e=>{if(e.target.id==="work"){work=e.target.value;armed=null;render()}});
document.addEventListener("focusout",()=>setTimeout(()=>{if(pending)render()},200));
setInterval(()=>document.querySelectorAll("[data-since]").forEach(s=>s.textContent=hm(Math.max(0,Math.floor((Date.now()-s.dataset.since)/60000)))),15000);

local();ready=true;
$("note").textContent="البيانات محفوظة على هذا الجهاز فقط.";
render();
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js");
