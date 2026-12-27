// Small progressive enhancements that keep bulk attendance actions in-place.
document.addEventListener('click', (event) => {
  const button = event.target.closest('#mark-all');
  if (!button) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!state.attendance) return;
  state.attendance.students.forEach((student) => { student.status = 'present'; });
  document.querySelectorAll('.attendance-row').forEach((row) => {
    row.querySelectorAll('.status-button').forEach((statusButton) => {
      statusButton.classList.toggle('selected', statusButton.dataset.status === 'present');
    });
  });
  const summary = document.querySelector('.submit-summary');
  if (summary) summary.innerHTML = `<b>${state.attendance.students.length}/${state.attendance.students.length}</b><span>চিহ্নিত</span>`;
}, true);

// Student options in monthly reports are fetched lazily when that filter is shown.
const reportOptionObserver = new MutationObserver(() => {
  const select = document.getElementById('report-student');
  if (!select || select.dataset.loaded) return;
  select.dataset.loaded = 'loading';
  api('/api/students').then((students) => {
    const selected = select.value;
    select.innerHTML = '<option value="">সব শিক্ষার্থী</option>' + students.map((student) =>
      `<option value="${student.id}">${esc(student.name)} · ${esc(student.className)}</option>`
    ).join('');
    select.value = selected;
    select.dataset.loaded = 'true';
  }).catch(() => { select.dataset.loaded = ''; });
});
reportOptionObserver.observe(document.body, { childList: true, subtree: true });
(function(){
const esc2=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function j(url,opt={}){const r=await fetch(url,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...opt});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'সমস্যা হইছে');return d;}
let classes=[],subjects=[],curClass=null,curExam='first',curMonth=new Date().toISOString().slice(0,7);
const grade=m=>m>=80?'A+':m>=70?'A':m>=60?'A-':m>=50?'B':m>=40?'C':m>=33?'D':'F';
function panel(){
 let p=document.getElementById('extra-panel');
 if(p){p.style.display='block';return;}
 p=document.createElement('div');p.id='extra-panel';
 p.style.cssText='position:fixed;inset:0;background:#f6f7fb;z-index:9999;overflow:auto;padding:16px;font-family:sans-serif;color:#111';
 p.innerHTML=`<button id="xp-close" style="float:right;padding:8px 14px">✕ বন্ধ</button>
 <h2>বেতন / রেজাল্ট / পরিচালনা</h2>
 <label>ক্লাস <select id="xp-class" style="padding:10px;max-width:90%"></select></label>
 <div style="margin:14px 0;display:flex;gap:8px;flex-wrap:wrap">
 <button data-tab="fees" style="padding:10px 16px">💰 বেতন</button>
 <button data-tab="results" style="padding:10px 16px">📝 রেজাল্ট</button>
 <button data-tab="subjects" style="padding:10px 16px">📚 বিষয়ের নাম</button>
 <button data-tab="manage" style="padding:10px 16px">⚙️ ক্লাস / ছাত্র</button></div>
 <div id="xp-body"></div>`;
 document.body.appendChild(p);
 document.getElementById('xp-close').onclick=()=>p.style.display='none';
 p.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab));
 document.getElementById('xp-class').onchange=e=>{curClass=Number(e.target.value);show('fees');};
 loadBase();
}
async function loadBase(){
 try{
  classes=await j('/api/classes');subjects=await j('/api/subjects');
  const sel=document.getElementById('xp-class');
  sel.innerHTML=classes.map(c=>`<option value="${c.id}">${esc2(c.name)}</option>`).join('');
  curClass=classes[0]?.id;sel.value=curClass;show('fees');
 }catch(e){document.getElementById('xp-body').textContent=e.message;}
}
async function show(tab){
 const body=document.getElementById('xp-body');if(!curClass){body.textContent='আগে ক্লাস যোগ করো';return;}
 body.innerHTML='লোড হইতেছে...';
 try{
  if(tab==='fees'){
   const d=await j(`/api/fees?classId=${curClass}&month=${curMonth}`);
   const paid=d.students.filter(s=>s.paid).length;
   body.innerHTML=`<h3>বেতন</h3>
   <label>মাস <input type="month" id="xp-month" value="${curMonth}" style="padding:9px"></label>
   <p>এই ক্লাসের মাসিক বেতন: <input type="number" id="xp-amount" value="${d.amount}" style="width:100px;padding:9px"> টাকা
   <button id="xp-save-amount" style="padding:9px 14px">সেভ</button></p>
   <p><b>দিছে: ${paid} জন · দেয় নাই: ${d.students.length-paid} জন</b></p>`+
   d.students.map(s=>`<div style="background:#fff;padding:12px;margin:8px 0;border-radius:10px;display:flex;justify-content:space-between;gap:8px">
   <span>${s.roll}. ${esc2(s.name)}</span>
   <button data-fee="${s.id}" style="padding:8px 12px;background:${s.paid?'#d9f5df':'#ffe1e1'}">${s.paid?'✅ দিছে':'❌ দেয় নাই'}</button></div>`).join('');
   document.getElementById('xp-month').onchange=e=>{curMonth=e.target.value;show('fees');};
   document.getElementById('xp-save-amount').onclick=async()=>{await j('/api/fees/amount',{method:'PUT',body:JSON.stringify({classId:curClass,amount:Number(document.getElementById('xp-amount').value)})});alert('বেতন সেভ হইছে');show('fees');};
   body.querySelectorAll('[data-fee]').forEach(b=>b.onclick=async()=>{await j('/api/fees/toggle',{method:'POST',body:JSON.stringify({studentId:Number(b.dataset.fee),month:curMonth})});show('fees');});
  }
  if(tab==='subjects'){
   body.innerHTML='<h3>১০টা বিষয়ের নাম</h3>'+subjects.map((s,i)=>`<p>${i+1}. <input class="xp-sub" value="${esc2(s.name)}" style="padding:10px;width:70%"></p>`).join('')+'<button id="xp-save-sub" style="padding:12px 20px">সেভ করো</button>';
   document.getElementById('xp-save-sub').onclick=async()=>{await j('/api/subjects',{method:'PUT',body:JSON.stringify({names:[...body.querySelectorAll('.xp-sub')].map(x=>x.value)})});subjects=await j('/api/subjects');alert('বিষয় সেভ হইছে');};
  }
  if(tab==='manage'){
   const c=classes.find(x=>x.id===curClass);
   const d=await j(`/api/fees?classId=${curClass}&month=${curMonth}`);
   body.innerHTML=`<h3>ক্লাসের নাম বদলাও</h3>
   <input id="xp-class-name" value="${esc2(c.name)}" style="padding:11px;width:65%">
   <button id="xp-rename" style="padding:11px 16px">বদলাও</button>
   <h3 style="margin-top:28px">ছাত্র ডিলেট</h3>`+
   d.students.map(s=>`<div style="background:#fff;padding:12px;margin:8px 0;border-radius:10px;display:flex;justify-content:space-between">
   <span>${s.roll}. ${esc2(s.name)}</span><button data-del="${s.id}" data-name="${esc2(s.name)}" style="padding:8px 12px;background:#ffe1e1">🗑 ডিলেট</button></div>`).join('');
   document.getElementById('xp-rename').onclick=async()=>{await j('/api/classes/'+curClass,{method:'PUT',body:JSON.stringify({name:document.getElementById('xp-class-name').value})});alert('নাম বদলাইছে, পেজ রিফ্রেশ করো');loadBase();};
   body.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirm(b.dataset.name+' কে পুরাপুরি ডিলেট করবা? হাজিরা, বেতন, রেজাল্ট সব মুছবো।'))return;await j('/api/students/'+b.dataset.del,{method:'DELETE'});alert('ডিলেট হইছে');show('manage');});
  }
  if(tab==='results'){
   const d=await j(`/api/results?classId=${curClass}&exam=${curExam}`);
   const mark={};d.marks.forEach(m=>mark[m.studentId+'_'+m.subjectId]=m.marks);
   body.innerHTML=`<h3>রেজাল্ট</h3>
   <select id="xp-exam" style="padding:10px">
   <option value="first" ${curExam==='first'?'selected':''}>১ম পরীক্ষা</option>
   <option value="second" ${curExam==='second'?'selected':''}>২য় পরীক্ষা</option>
   <option value="annual" ${curExam==='annual'?'selected':''}>বার্ষিক পরীক্ষা</option></select>
   <button id="xp-save-result" style="padding:10px 18px">💾 রেজাল্ট সেভ</button>
   <p>প্রতি বিষয়ে ১০০ নম্বর। ফাঁকা রাখলে ঐ বিষয় হিসাবে আসবো না।</p>
   <div style="overflow:auto"><table border="1" cellspacing="0" cellpadding="6" style="background:#fff;white-space:nowrap">
   <tr><th>রোল</th><th>নাম</th>${subjects.map(s=>`<th>${esc2(s.name)}</th>`).join('')}<th>মোট</th><th>গড়</th><th>গ্রেড</th><th>মেধাস্থান</th></tr>
   ${d.students.map(s=>`<tr data-row="${s.id}"><td>${s.roll}</td><td>${esc2(s.name)}</td>${subjects.map(sub=>`<td><input class="xp-mark" data-student="${s.id}" data-subject="${sub.id}" type="number" min="0" max="100" value="${mark[s.id+'_'+sub.id]??''}" style="width:58px;padding:7px"></td>`).join('')}<td class="xp-total"></td><td class="xp-avg"></td><td class="xp-grade"></td><td class="xp-rank"></td></tr>`).join('')}
   </table></div>`;
   const calc=()=>{
    const rows=[...body.querySelectorAll('[data-row]')].map(tr=>{
     const vals=[...tr.querySelectorAll('.xp-mark')].map(x=>x.value).filter(v=>v!=='').map(Number);
     const total=vals.reduce((a,b)=>a+b,0),avg=vals.length?total/vals.length:0;
     tr.querySelector('.xp-total').textContent=vals.length?total:'';
     tr.querySelector('.xp-avg').textContent=vals.length?avg.toFixed(2):'';
     tr.querySelector('.xp-grade').textContent=vals.length?grade(avg):'';
     return{tr,total,has:vals.length>0};
    });
    const sorted=rows.filter(r=>r.has).sort((a,b)=>b.total-a.total);
    sorted.forEach((r,i)=>{r.tr.querySelector('.xp-rank').textContent=(i>0&&sorted[i-1].total===r.total)?sorted[i-1].tr.querySelector('.xp-rank').textContent:i+1;});
   };
   body.querySelectorAll('.xp-mark').forEach(x=>x.oninput=calc);calc();
   document.getElementById('xp-exam').onchange=e=>{curExam=e.target.value;show('results');};
   document.getElementById('xp-save-result').onclick=async()=>{
    const records=[...body.querySelectorAll('.xp-mark')].map(x=>({studentId:Number(x.dataset.student),subjectId:Number(x.dataset.subject),marks:x.value}));
    await j('/api/results',{method:'POST',body:JSON.stringify({classId:curClass,exam:curExam,records})});alert('রেজাল্ট সেভ হইছে');};
  }
 }catch(e){body.textContent=e.message;}
}
setInterval(()=>{
 if(document.getElementById('extra-btn'))return;
 if(typeof state==='undefined'||!state.user)return;
 const b=document.createElement('button');b.id='extra-btn';b.textContent='💰 বেতন / রেজাল্ট';
 b.style.cssText='position:fixed;right:14px;bottom:14px;z-index:9998;padding:14px 18px;border-radius:999px;background:#111;color:#fff;font-weight:bold;box-shadow:0 4px 16px #0005';
 b.onclick=panel;document.body.appendChild(b);
},1000);
})();
