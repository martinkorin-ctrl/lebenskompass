'use strict';
/* Synchronisation: Alles wird auf dem Gerät verschlüsselt. Auf dem Server liegt nur ein unlesbarer Block.
   Zusammengeführt wird je Eintrag und Feld, die neuere Änderung gewinnt. */
const LISTS=['themes','habits','mantras','activities','selfcare','events','reminders','ampel','cats','energy'];
const MAPS=['log','checkins','days','reviews','themeLog','energyLog'];
const P=(...a)=>JSON.stringify(a);

// Zustand <-> flache Liste einzelner Werte
function flat(s){const f={},set=(k,v)=>{if(v!==undefined)f[k]=JSON.stringify(v)};
 for(const l of LISTS){set(P('order',l),s[l].map(x=>x.id));
  for(const x of s[l]){set(P(l,x.id),1);for(const [k,v] of Object.entries(x))if(k!=='id'&&!(l==='themes'&&k==='notes'))set(P(l,x.id,k),v);
   if(l==='themes')for(const n of x.notes||[])set(P('notes',x.id,n.id),n)}}
 for(const m of MAPS)for(const [d,o] of Object.entries(s[m]||{}))for(const [k,v] of Object.entries(o))set(P(m,d,k),v);
 for(const [id,v] of Object.entries(s.archive||{}))set(P('archive',id),v);
 set(P('filter'),s.filter);set(P('addedPoints'),s.addedPoints);
 return f}
function unflat(f){const out={archive:{},filter:null},rec=Object.entries(f).map(([k,v])=>[JSON.parse(k),JSON.parse(v)]);
 for(const l of LISTS){const items=new Map(),order=f[P('order',l)]?JSON.parse(f[P('order',l)]):[];
  for(const [p] of rec)if(p[0]===l&&p.length===2)items.set(p[1],{id:p[1]});
  for(const [p,v] of rec)if(p[0]===l&&p.length===3&&items.has(p[1]))items.get(p[1])[p[2]]=v;
  out[l]=[...order.filter(id=>items.has(id)),...[...items.keys()].filter(id=>!order.includes(id))].map(id=>items.get(id))}
 for(const t of out.themes)t.notes=rec.filter(([p])=>p[0]==='notes'&&p[1]===t.id).map(x=>x[1]).sort((a,b)=>a.date.localeCompare(b.date)||(a.at||0)-(b.at||0));
 for(const m of MAPS){out[m]={};for(const [p,v] of rec)if(p[0]===m)(out[m][p[1]]??={})[p[2]]=v}
 for(const [p,v] of rec){if(p[0]==='archive')out.archive[p[1]]=v;else if(p[0]==='filter')out.filter=v;else if(p[0]==='addedPoints')out.addedPoints=v}
 return out}

// Änderungszeitpunkte mitschreiben
let shadow={},changes=0,restoring=false;
const trackInit=()=>{S.meta??={};shadow=flat(S)};
function track(){S.meta??={};const now=flat(S),t=Date.now(),today=iso();let n=0;
 for(const k of new Set([...Object.keys(shadow),...Object.keys(now)]))if(shadow[k]!==now[k]){
  const p=JSON.parse(k);
  // Nachgetragene Themen-Stände früherer Tage dürfen echte Einträge nie überschreiben
  S.meta[k]=(p[0]==='themeLog'||p[0]==='energyLog')&&p[1]<today&&!restoring?1:t;n++}
 shadow=now;if(n){changes++;Sync.soon()}}

function merge(a,b){const f={},m={};
 for(const k of new Set([...Object.keys(a.f),...Object.keys(b.f),...Object.keys(a.m),...Object.keys(b.m)])){
  const ta=a.m[k]||0,tb=b.m[k]||0,v=ta>tb?a.f[k]:tb>ta?b.f[k]:b.f[k]??a.f[k];
  if(v!==undefined)f[k]=v;if(ta||tb)m[k]=Math.max(ta,tb)}
 return {f,m}}
const same=(a,b)=>{const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>a[x]===b[x])};

// Beim ersten Verbinden: gleich benannte Einträge beider Geräte als denselben behandeln
function alignIds(remote){const r=unflat(remote.f),name=x=>String(x.name||x.title||x.text||'').trim().toLowerCase(),map={};
 for(const l of LISTS){if(l==='events'||l==='reminders')continue;
  for(const x of S[l]){if(r[l].some(y=>y.id===x.id))continue;
   const y=r[l].find(y=>name(y)&&name(y)===name(x)&&!S[l].some(z=>z.id===y.id));if(y){map[x.id]=y.id;x.id=y.id}}}
 const id=i=>map[i]||i,keys=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[id(k),v]));
 for(const m of ['log','checkins','themeLog','energyLog'])for(const d in S[m])S[m][d]=keys(S[m][d]);
 for(const h of S.habits)h.cat=id(h.cat);for(const e of S.events)e.act=id(e.act);
 for(const d in S.days)S.days[d].mantra=id(S.days[d].mantra);
 if(S.filter)S.filter=S.filter.map(id)}
// Vor dem ersten Verbinden: selbst Geändertes hat Vorrang vor unveränderten Voreinstellungen
function markOwn(){const def=flat(initial()),f=flat(S);for(const k in f)if(!S.meta[k]&&f[k]!==def[k])S.meta[k]=1}

/* ---------- Verschlüsselung ---------- */
const enc=new TextEncoder();
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// Aus einem Passwort entstehen zwei unabhängige Schlüssel; der Server erfährt das Passwort nie
async function derive(email,password){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=async use=>new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:310000,salt:enc.encode(`lebenskompass|${email}|${use}`)},base,256));
 return {auth:b64(await bits('auth')),key:await crypto.subtle.importKey('raw',await bits('enc'),'AES-GCM',false,['encrypt','decrypt'])}}
const pipe=async(bytes,stream)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function seal(key,obj){const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await pipe(enc.encode(JSON.stringify(obj)),new CompressionStream('gzip')));
 return {iv:b64(iv),data:b64(new Uint8Array(data))}}
async function open_(key,row){const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(row.iv)},key,unb64(row.data));
 return JSON.parse(new TextDecoder().decode(await pipe(plain,new DecompressionStream('gzip'))))}
// Schlüssel bleibt nicht auslesbar auf dem Gerät
function keyStore(mode,fn){return new Promise((res,rej)=>{const o=indexedDB.open('lebenskompass',1);
 o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onerror=()=>rej(o.error);
 o.onsuccess=()=>{const tx=o.result.transaction('keys',mode),r=fn(tx.objectStore('keys'));tx.oncomplete=()=>{o.result.close();res(r.result)};tx.onerror=()=>rej(tx.error)}})}

/* ---------- Verbindung ---------- */
const Sync=(()=>{
 const SK='lebenskompass.sync';let timer,running=false,again=false,status='',pending=false;
 let st=null;try{st=JSON.parse(localStorage.getItem(SK))}catch{}
 const store=()=>st?localStorage.setItem(SK,JSON.stringify(st)):localStorage.removeItem(SK);
 async function call(path,{method='GET',body,token,prefer}={}){
  const r=await fetch(SUPABASE_URL+path,{method,headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token}),...(prefer&&{Prefer:prefer})},body:body&&JSON.stringify(body)});
  const text=await r.text(),json=text?JSON.parse(text):null;
  if(!r.ok){const e=new Error(json?.msg||json?.error_description||json?.message||'Fehler '+r.status);e.status=r.status;e.code=json?.error_code||json?.code;throw e}
  return json}
 const session=d=>{Object.assign(st,{access:d.access_token,refresh:d.refresh_token,expires:Date.now()+(d.expires_in-60)*1000,user:d.user?.id||st.user});store()};
 async function token(){if(Date.now()<st.expires)return st.access;
  session(await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:st.refresh}}));return st.access}
 const busy=()=>$('#dlg').open||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||!!$('#note')?.value;
 function refresh(){if(busy()){pending=true;return}pending=false;render()}
 function show(text){status=text;const el=$('#syncstatus');if(el)el.textContent=api.status()}

 async function cycle(){
  const key=await keyStore('readonly',s=>s.get('key'));if(!key)throw new Error('Bitte neu anmelden.');
  for(let i=0;i<4;i++){
   const t=await token(),head=(await call('/rest/v1/sync?select=version',{token:t}))[0];
   if(head&&head.version===st.version&&!st.dirty)return true;
   let remote=null,version=0;
   if(head){const row=(await call('/rest/v1/sync?select=version,iv,data',{token:t}))[0];remote=await open_(key,row);version=row.version}
   if($('#dlg').open)return false; // nicht mitten in ein offenes Formular hinein ändern
   if(!st.linked){markOwn();if(remote){alignIds(remote);shadow=flat(S)}}
   const before=flat(S);
   if(remote){const m=merge({f:before,m:S.meta},remote);
    if(!same(before,m.f)){Object.assign(S,unflat(m.f))}
    S.meta=m.m;shadow=flat(S)}
   st.linked=true;store();
   const n=changes;save();
   const local={f:flat(S),m:{...S.meta}};
   if(!same(before,local.f)){refresh();syncPush()}
   if(remote&&same(local.f,remote.f)&&same(local.m,remote.m)){st.version=version;st.dirty=changes!==n&&!same(flat(S),local.f);store();return true}
   const body={version:version+1,...await seal(key,local),updated_at:new Date().toISOString()};
   try{const saved=head
      ?await call(`/rest/v1/sync?user_id=eq.${st.user}&version=eq.${version}`,{method:'PATCH',body,token:t,prefer:'return=representation'})
      :await call('/rest/v1/sync',{method:'POST',body,token:t,prefer:'return=representation'});
    if(saved.length){st.version=version+1;st.dirty=!same(flat(S),local.f);store();return true}}
   catch(e){if(e.status!==409)throw e}
  }
  throw new Error('Gerade ändert ein anderes Gerät. Neuer Versuch folgt.')}

 const api={
  connected:()=>!!st,
  status:()=>!st?'':status||(st.at?'Zuletzt synchronisiert: '+new Date(st.at).toLocaleString('de-DE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Noch nicht synchronisiert.'),
  email:()=>st?.email,
  async now(){if(!st)return;if(running){again=true;return}running=true;show('Synchronisiert …');
   try{const run=async()=>{const ok=await cycle();if(ok){st.at=Date.now();store()}};
    // Mehrere Fenster nacheinander
    await (navigator.locks?navigator.locks.request('lk-sync',run):run());show('')}
   catch(e){console.warn(e);
    show(!navigator.onLine?'Offline. Wird später nachgeholt.':/refresh|session/i.test(e.code+' '+e.message)?'Anmeldung abgelaufen. Bitte abmelden und neu anmelden.':'Nicht synchronisiert: '+e.message)}
   running=false;if(again){again=false;api.soon()}},
  soon(){if(!st)return;if(!st.dirty){st.dirty=true;store()}clearTimeout(timer);timer=setTimeout(api.now,2500)},
  async login(email,password){
   email=email.toLowerCase();const k=await derive(email,password);
   const d=await call('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password:k.auth}});
   await keyStore('readwrite',s=>s.put(k.key,'key'));
   st={email,version:0,dirty:true,linked:false};session(d);await api.now()},
  async register(email,password){
   email=email.toLowerCase();const k=await derive(email,password);
   await call('/auth/v1/signup',{method:'POST',body:{email,password:k.auth}})},
  async logout(){try{await call('/auth/v1/logout?scope=local',{method:'POST',token:await token()})}catch{}
   await keyStore('readwrite',s=>s.delete('key'));st=null;status='';store()},
  start(){
   addEventListener('online',api.now);
   document.addEventListener('visibilitychange',()=>api.now());
   document.addEventListener('focusout',()=>setTimeout(()=>{if(pending)refresh()},300));
   setInterval(()=>{if(pending)refresh();if(!document.hidden)api.now()},60000);
   // Änderungen aus einem zweiten Fenster übernehmen
   addEventListener('storage',e=>{if(e.key===SK){try{st=JSON.parse(e.newValue)}catch{}}else if(e.key===KEY&&e.newValue&&!$('#dlg').open){S=Object.assign(initial(),JSON.parse(e.newValue));shadow=flat(S);refresh()}});
   api.now()}
 };
 return api})();

/* ---------- Bedienung ---------- */
const syncCard=()=>`<div class="card"><h2>Synchronisation</h2>${Sync.connected()
 ?`<p>Verbunden als ${esc(Sync.email())}</p><p class="muted" id="syncstatus">${esc(Sync.status())}</p><div class="row"><button class="primary" data-act="syncNow">Jetzt synchronisieren</button><button data-act="logout">Abmelden</button></div>`
 :`<p class="muted">iPhone und Mac zeigen denselben Stand. Deine Einträge werden verschlüsselt, bevor sie das Gerät verlassen.</p><div class="row"><button class="primary" data-act="login">Anmelden</button><button data-act="register">Erstmals registrieren</button></div>`}</div>`;
function loginForm(){form('Anmelden',[{k:'email',l:'E-Mail',t:'email',req:1},{k:'pw',l:'Passwort',t:'password',req:1}],{},d=>{
 Sync.login(d.email,d.pw).then(()=>render()).catch(e=>alert(/confirm/i.test(e.code+e.message)?'Bitte bestätige zuerst den Link in der E-Mail.':/invalid/i.test(e.code+e.message)?'E-Mail oder Passwort stimmen nicht.':'Anmeldung nicht möglich: '+e.message))})}
function registerForm(){form('Erstmals registrieren',[{k:'email',l:'E-Mail (die deines Supabase-Kontos)',t:'email',req:1},{k:'pw',l:'Passwort (mindestens 10 Zeichen)',t:'password',req:1},{k:'pw2',l:'Passwort wiederholen',t:'password',req:1}],{},d=>{
 if(d.pw.length<10)return alert('Das Passwort braucht mindestens 10 Zeichen.');
 if(d.pw!==d.pw2)return alert('Die Passwörter stimmen nicht überein.');
 if(!confirm('Wichtig: Dieses Passwort kann nicht zurückgesetzt werden. Hast du es sicher notiert?'))return;
 Sync.register(d.email,d.pw).then(()=>alert('Fast fertig: Öffne die E-Mail und tippe auf den Bestätigungslink. Eine Fehlerseite danach ist in Ordnung. Melde dich dann hier an.'))
  .catch(e=>alert(/database|closed|geschlossen/i.test(e.message)?'Die Registrierung ist geschlossen. Es gibt bereits ein Konto, bitte melde dich an.':/not authorized/i.test(e.message)?'An diese Adresse kann nicht gesendet werden. Nimm die E-Mail deines Supabase-Kontos.':'Registrierung nicht möglich: '+e.message))})}
