const $=id=>document.getElementById(id);
/* الصفحات المنشورة لا تعرض alert، لذا نستبدلها برسالة مرئية */
window.alert=function(m){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';t.style.cssText='position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:99;background:var(--pr);color:var(--prt);padding:12px 14px;border-radius:12px;font-weight:700;text-align:center;box-shadow:0 4px 18px #0004';t.onclick=()=>{t.style.display='none'};document.body.appendChild(t)}t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>{t.style.display='none'},5000)};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,pend=null,DB=null,docs=[];

/* ---------- تخزين المستخدمين ---------- */
let UC=null;
function users(){if(UC)return UC;try{UC=JSON.parse(localStorage.getItem('dv_users')||'{}')}catch(e){UC={}}return UC}
function saveUsers(u){
  UC=u;let ok=false;
  try{localStorage.setItem('dv_users',JSON.stringify(u));ok=true}catch(e){}
  try{if(DB){tx('readwrite').put({id:'__users__',owner:'__sys__',data:u});ok=true}}catch(e){}
  if(!ok)alert('تعذّر حفظ الحساب على هذا الجهاز');
}
async function hash(p,salt){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+p));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const rnd=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%900000+100000);
const normPh=p=>{p=String(p).replace(/[^\d]/g,'').replace(/^00/,'');return p};
const arDigits=s=>String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

function show(id){['vLogin','vReg','vRec'].forEach(v=>$(v).classList.toggle('hide',v!==id));pend=null;$('regV').classList.add('hide');$('recV').classList.add('hide')}

/* ---------- واتساب: رمز التحقق ---------- */
function sendCode(phone,kind,extra){
  const code=rnd();pend={code,phone,kind,exp:Date.now()+5*60000,...extra};
  const txt=(kind==='reg'?'رمز تأكيد حسابك في خزنة المستندات: ':'رمز استرداد حسابك في خزنة المستندات: ')+code;
  pend.url='https://wa.me/'+phone+'?text='+encodeURIComponent(txt);
  window.open(pend.url,'_blank');
}
function reopenWa(){if(pend)window.open(pend.url,'_blank')}
function codeOk(c){return pend&&Date.now()<pend.exp&&arDigits(c).trim()===pend.code}

async function regStart(){
  const u=$('ru').value.trim(),ph=normPh(arDigits($('rph').value)),p=$('rp').value;
  if(u.length<3)return alert('اسم المستخدم 3 أحرف على الأقل');
  if(users()[u])return alert('اسم المستخدم مستخدم مسبقاً');
  if(ph.length<9)return alert('أدخل رقم الجوال مع رمز الدولة');
  if(p.length<6)return alert('كلمة المرور قصيرة');
  if(p!==$('rp2').value)return alert('كلمتا المرور غير متطابقتين');
  sendCode(ph,'reg',{u,p});$('regV').classList.remove('hide');
}
async function regFinish(){
  if(!pend||pend.kind!=='reg')return;
  if(!codeOk($('rc').value))return alert('الرمز غير صحيح أو منتهي');
  const salt=rnd()+rnd(),us=users(),nu=pend.u;
  us[nu]={salt,h:await hash(pend.p,salt),phone:pend.phone};saveUsers(us);
  alert('تم إنشاء الحساب ✅');pend=null;enter(nu);
}
async function login(){
  const u=$('lu').value.trim(),us=users();
  if(!us[u]||await hash($('lp').value,us[u].salt)!==us[u].h)return alert('اسم المستخدم أو كلمة المرور غير صحيحة');
  us[u].tries=0;saveUsers(us);enter(u);
}
function recStart(){
  const u=$('cu').value.trim(),ph=normPh(arDigits($('cph').value)),x=users()[u];
  if(!x||x.phone!==ph)return alert('البيانات غير مطابقة');
  sendCode(ph,'rec',{u});$('recV').classList.remove('hide');
}
async function recFinish(){
  if(!pend||pend.kind!=='rec')return;
  if(!codeOk($('cc').value))return alert('الرمز غير صحيح أو منتهي');
  const p=$('cp').value;if(p.length<6)return alert('كلمة المرور قصيرة');
  const us=users(),salt=rnd()+rnd();us[pend.u].salt=salt;us[pend.u].h=await hash(p,salt);saveUsers(us);
  alert('تم تغيير كلمة المرور ✅');show('vLogin');
}

/* ---------- قاعدة المستندات ---------- */
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('dv_docs',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
const tx=(m)=>DB.transaction('docs',m).objectStore('docs');
const reqP=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function load(){const all=await reqP(tx('readonly').getAll());docs=all.filter(d=>d.owner===me&&d.id!=='__users__').sort((a,b)=>b.date-a.date)}
async function putDoc(d){await reqP(tx('readwrite').put(d))}
async function delDoc(id){await reqP(tx('readwrite').delete(id))}

async function enter(u){
  me=u;try{sessionStorage.setItem('dv_me',u)}catch(e){}
  try{DB=await openDB()}catch(e){return alert('المتصفح لا يدعم التخزين المحلي هنا')}
  $('ac').innerHTML=catOpts('');$('fc').innerHTML='<option value="">كل التصنيفات</option>'+CATS.map(c=>`<option>${c}</option>`).join('');
  await load();$('auth').classList.add('hide');$('app').classList.remove('hide');$('who').textContent='👤 '+u;tab('tDocs');render();
}
function logout(){me=null;try{sessionStorage.removeItem('dv_me')}catch(e){}$('app').classList.add('hide');$('auth').classList.remove('hide');show('vLogin');$('lp').value=''}
function tab(id){const T=['tDocs','tAdd','tBk'];T.forEach(t=>$(t).classList.toggle('hide',t!==id));document.querySelectorAll('.tabs button').forEach((b,i)=>b.classList.toggle('on',T[i]===id))}

const CATS=['مستندات حكومية','مستندات شخصية','صور وثائقية'];
function catOpts(v){const l=CATS.slice();if(v&&!l.includes(v))l.push(v);return '<option value="">بدون تصنيف</option>'+l.map(c=>`<option${c===v?' selected':''}>${esc(c)}</option>`).join('')}
const fmt=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
function render(){
  const q=($('q').value||'').trim().toLowerCase(),L=$('list');
  const f=docs.filter(d=>(!q||(d.name+' '+(d.cat||'')).toLowerCase().includes(q))&&(!$('fc').value||d.cat===$('fc').value));
  if(!f.length){L.innerHTML='<div class="card note">لا توجد مستندات. اضغط «➕ إضافة».</div>';return}
  L.innerHTML=f.map(d=>`<div class="doc"><div class="ic">${d.type.startsWith('image/')?`<img src="${URL.createObjectURL(d.blob)}">`:'PDF'}</div>
  <div class="inf"><b>${esc(d.name)}</b><small>${esc(d.cat||'بدون تصنيف')} · ${fmt(d.blob.size)} · ${new Date(d.date).toLocaleDateString('ar')}</small></div>
  <div class="row"><button class="s" onclick="view('${d.id}')">👁 عرض</button><button class="s" onclick="edit('${d.id}')">✏️ تعديل</button><button onclick="send('${d.id}')">📤 إرسال</button><button class="d" onclick="del('${d.id}')">🗑</button></div></div>`).join('');
}
const get=id=>docs.find(d=>d.id===id);
const okType=t=>t==='application/pdf'||t.startsWith('image/');

async function addDocs(){
  const fs=[...$('af').files];if(!fs.length)return alert('اختر ملفاً');
  let n=0;
  for(const f of fs){
    const t=f.type||(/\.pdf$/i.test(f.name)?'application/pdf':'');
    if(!okType(t)){alert('نوع غير مدعوم: '+f.name);continue}
    const d={id:Date.now()+'_'+Math.random().toString(36).slice(2,7),owner:me,name:f.name,cat:$('ac').value.trim(),type:t,date:Date.now(),blob:f.slice(0,f.size,t)};
    try{await putDoc(d);n++}catch(e){alert('فشل حفظ '+f.name+' (المساحة ممتلئة؟)')}
  }
  $('af').value='';$('ac').value='';await load();render();tab('tDocs');if(n)alert('تم حفظ '+n+' مستند ✅');
}
function modal(h){$('mbody').innerHTML=h;$('modal').classList.add('on')}
function closeM(){$('modal').classList.remove('on');$('mbody').innerHTML=''}
function view(id){
  const d=get(id),u=URL.createObjectURL(d.blob);
  modal(`<h2>${esc(d.name)}</h2>${d.type.startsWith('image/')?`<img id="prev2" src="${u}">`:`<iframe id="prev" src="${u}"></iframe><p class="note">إن لم يظهر الملف استخدم زر التنزيل.</p>`}
  <div class="row" style="margin-top:10px"><button onclick="download('${id}')">تنزيل</button><button class="s" onclick="closeM()">إغلاق</button></div>`);
}
function fname(d){let n=d.name;if(!/\.[a-z0-9]{2,5}$/i.test(n))n+='.'+({'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[d.type]||'png');return n}
function saveBlob(n,b){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function download(id){const d=get(id);saveBlob(fname(d),d.blob);return true}
async function fallback(url,name,id){
  const d=get(id),ok=await download(id),img=d.type.startsWith('image/');
  modal(`<h2>إرسال إلى ${name}</h2>${img?`<img id="prev2" src="${URL.createObjectURL(d.blob)}" style="max-height:40vh"><p>اضغط <b>مطوّلاً</b> على الصورة ثم اختر <b>مشاركة</b> أو <b>حفظ في الصور</b>، واختر ${name} مباشرة وتُرفق الصورة تلقائياً.</p>`:'<p>افتح المستند من «عرض» ثم استخدم زر المشاركة في الجوال.</p>'}<p class="note">${ok?'إن تم حفظ الملف فهو في «الملفات ← التنزيلات».':''}</p><div class="row"><a href="${esc(url)}" target="_blank" rel="noopener"><button>فتح ${name}</button></a><button class="s" onclick="copyImg('${id}')">📋 نسخ الصورة</button><button class="s" onclick="download('${id}')">💾 حفظ</button><button class="s" onclick="closeM()">إغلاق</button></div>`);
}
async function copyImg(id){const d=get(id);try{let b=d.blob;if(b.type!=='image/png'){const bm=await createImageBitmap(b),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);b=await new Promise(r=>c.toBlob(r,'image/png'))}await navigator.clipboard.write([new ClipboardItem({'image/png':b})]);alert('تم نسخ الصورة ✅ الصقها في المحادثة')}catch(e){alert('النسخ غير متاح هنا، جرّب الضغط المطوّل على الصورة')}}
function edit(id){
  const d=get(id);
  modal(`<h2>تعديل المستند</h2><label>الاسم</label><input id="en" value="${esc(d.name)}"><label>التصنيف</label><select id="ec">${catOpts(d.cat)}</select>
  <label>استبدال الملف (اختياري)</label><input id="ef" type="file" accept="application/pdf,image/*">
  <div class="row"><button onclick="saveEdit('${id}')">حفظ</button><button class="s" onclick="closeM()">إلغاء</button></div>`);
}
async function saveEdit(id){
  const d=get(id),n=$('en').value.trim();if(!n)return alert('الاسم مطلوب');
  d.name=n;d.cat=$('ec').value.trim();
  const f=$('ef').files[0];
  if(f){const t=f.type||(/\.pdf$/i.test(f.name)?'application/pdf':'');if(!okType(t))return alert('نوع غير مدعوم');d.blob=f.slice(0,f.size,t);d.type=t}
  try{await putDoc(d)}catch(e){alert('تعذّر الحفظ: '+((e&&(e.message||e.code))||''));return}closeM();await load();render();
}
function del(id){
  const d=get(id);
  modal(`<h2>حذف المستند</h2><p>هل تريد حذف «${esc(d.name)}» نهائياً؟</p><div class="row"><button class="d" onclick="doDel('${id}')">نعم، احذف</button><button class="s" onclick="closeM()">إلغاء</button></div>`);
}
async function doDel(id){try{await delDoc(id)}catch(e){alert('تعذّر الحذف: '+((e&&(e.message||e.code))||''))}closeM();await load();render()}

/* ---------- الإرسال ---------- */
function send(id){
  const d=get(id),ph=users()[me].phone;
  modal(`<h2>إرسال «${esc(d.name)}»</h2>
  <p class="note">على الجوال سيظهر خيار مشاركة الملف نفسه. على الكمبيوتر يُنزَّل الملف ثم تُرفقه يدوياً في المحادثة.</p>
  <div class="row"><button onclick="sendWa('${id}')">📱 واتساب (${esc(ph)})</button></div>
  <label style="margin-top:12px;display:block">إلى بريد إلكتروني</label><input id="em" type="email" placeholder="name@example.com">
  <div class="row"><button onclick="sendMail('${id}')">✉️ إرسال بالبريد</button><button class="s" onclick="closeM()">إغلاق</button></div>`);
}
function file(d){return new File([d.blob],d.name,{type:d.type})}
async function sendWa(id){
  const d=get(id),ph=users()[me].phone,f=file(d);
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f],title:d.name});return}catch(e){if(e.name==='AbortError')return}
  }
  await fallback('https://wa.me/'+ph+'?text='+encodeURIComponent('مستند: '+d.name),'واتساب',id);
}
async function sendMail(id){
  const d=get(id),to=$('em').value.trim(),f=file(d);
  if(!/^\S+@\S+\.\S+$/.test(to))return alert('أدخل بريداً صحيحاً');
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f],title:d.name,text:'مستند: '+d.name});return}catch(e){if(e.name==='AbortError')return}
  }
  await fallback('mailto:'+to+'?subject='+encodeURIComponent(d.name)+'&body='+encodeURIComponent('مرفق المستند: '+d.name+'\n(أرفق الملف الذي تم تنزيله)'),'البريد',id);
}

/* ---------- استيراد / تصدير ---------- */
const toURL=b=>new Promise(r=>{const x=new FileReader();x.onload=()=>r(x.result);x.readAsDataURL(b)});
async function exportAll(){
  if(!docs.length)return alert('لا توجد مستندات');
  const out=[];for(const d of docs)out.push({name:d.name,cat:d.cat,type:d.type,date:d.date,data:await toURL(d.blob)});
  const b=new Blob([JSON.stringify({app:'dv',v:1,docs:out})],{type:'application/json'}),a=document.createElement('a');
  await saveBlob('documents-backup-'+new Date().toISOString().slice(0,10)+'.json',b);
}
async function importAll(){
  const f=$('imp').files[0];if(!f)return alert('اختر ملف النسخة الاحتياطية');
  let j;try{j=JSON.parse(await f.text())}catch(e){return alert('ملف غير صالح')}
  if(!j||j.app!=='dv'||!Array.isArray(j.docs))return alert('ملف غير صالح');
  let n=0;
  for(const x of j.docs){
    try{
      if(!okType(x.type))continue;
      const blob=await (await fetch(x.data)).blob();
      await putDoc({id:Date.now()+'_'+Math.random().toString(36).slice(2,7),owner:me,name:x.name,cat:x.cat||'',type:x.type,date:x.date||Date.now(),blob:blob.slice(0,blob.size,x.type)});n++;
    }catch(e){}
  }
  $('imp').value='';await load();render();tab('tDocs');alert('تم استيراد '+n+' مستند ✅');
}

/* ---------- الرقم السري ---------- */
function pinSetup(){const has=users()[me].pinh;modal(`<h2>الرقم السري للدخول السريع</h2><p class="note">من 4 إلى 6 أرقام، يُستخدم مع اسم المستخدم في شاشة الدخول. يُقفل بعد 5 محاولات خاطئة.</p><input id="pn" type="password" inputmode="numeric" maxlength="6" placeholder="الرقم السري"><div class="row"><button onclick="pinSave()">حفظ</button>${has?'<button class="d" onclick="pinOff()">إلغاء التفعيل</button>':''}<button class="s" onclick="closeM()">إغلاق</button></div>`)}
async function pinSave(){const p=arDigits($('pn').value).trim();if(!/^\d{4,6}$/.test(p))return alert('أدخل من 4 إلى 6 أرقام');const us=users(),salt=rnd()+rnd();us[me].pins=salt;us[me].pinh=await hash(p,salt);us[me].tries=0;saveUsers(us);closeM();alert('تم تفعيل الرقم السري ✅')}
function pinOff(){const us=users();delete us[me].pinh;delete us[me].pins;saveUsers(us);closeM()}
async function loginPin(){const u=$('lu').value.trim(),us=users(),x=us[u];if(!x||!x.pinh)return alert('الرقم السري غير مفعّل لهذا الحساب');if((x.tries||0)>=5)return alert('تم القفل. ادخل بكلمة المرور');if(await hash(arDigits($('lpin').value).trim(),x.pins)!==x.pinh){x.tries=(x.tries||0)+1;saveUsers(us);return alert('الرقم السري غير صحيح')}x.tries=0;saveUsers(us);enter(u)}

/* استعادة الجلسة */
(async()=>{
  try{DB=await openDB();const r=await reqP(tx('readonly').get('__users__'));if(r&&r.data){UC={...r.data,...users()}}}catch(e){}
  try{const s=sessionStorage.getItem('dv_me');if(s&&users()[s])enter(s)}catch(e){}
})();
