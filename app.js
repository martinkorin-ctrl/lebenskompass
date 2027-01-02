'use strict';
const KEY='innehalten.v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const iso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const monday=(d=new Date())=>addDays(d,-((d.getDay()+6)%7));
const nice=s=>new Date(s+'T12:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'});
const CATS=['Gelassenheit','Selbstvertrauen','Selbstliebe','Dankbarkeit','Motivation','Achtsamkeit'];
const DAYS=[[1,'Mo'],[2,'Di'],[3,'Mi'],[4,'Do'],[5,'Fr'],[6,'Sa'],[0,'So']];
const MANTRAS=[
['Gelassenheit','Ich muss nicht alles heute lösen.'],['Gelassenheit','Ein Atemzug nach dem anderen.'],['Gelassenheit','Manches darf unfertig bleiben.'],
['Selbstvertrauen','Ich habe schon Schwieriges geschafft.'],['Selbstvertrauen','Ich darf anfangen, bevor ich mich sicher fühle.'],['Selbstvertrauen','Meine Sicht darf Platz haben.'],
['Selbstliebe','Ich darf freundlich mit mir sein.'],['Selbstliebe','Pausen muss ich mir nicht verdienen.'],['Selbstliebe','Gut genug ist heute gut genug.'],
['Dankbarkeit','Was war heute schon angenehm?'],['Dankbarkeit','Auch kleine gute Momente zählen.'],['Dankbarkeit','Wer hat mir zuletzt gutgetan?'],
['Motivation','Ein kleiner Schritt reicht.'],['Motivation','Ich beginne mit dem, was leicht fällt.'],['Motivation','Ich darf mein Tempo selbst wählen.'],
['Achtsamkeit','Was spüre ich gerade?'],['Achtsamkeit','Ich bin jetzt hier.'],['Achtsamkeit','Was brauche ich in diesem Moment?']];
const IMPULSE=['Spüre drei Atemzüge lang deine Füße am Boden.','Schau aus dem Fenster und nenne fünf Dinge, die du siehst.','Lockere Kiefer und Schultern.','Trink etwas und schmecke den ersten Schluck bewusst.','Frag dich: Was brauche ich gerade?','Höre eine Minute nur auf die Geräusche um dich.'];

function initial(){return{v:1,themes:[],habits:[],archive:{},
 ampel:[['energy','Wie viel Energie hast du?','energy',true],['mood','Wie geht es dir?','mood',true],['sleep','Hast du gut und genug geschlafen?','sleep',false],['food','Wie gesund hast du dich ernährt?','food',false],['water','Hast du genug getrunken?','water',false]].map(([id,name,icon,home])=>({id,name,icon,home,paused:false})),log:{},checkins:{},events:[],
 activities:[['Spaziergang','Bewegung','gibt'],['Zeit mit lieben Menschen','Menschen','gibt'],['Lesen','Ruhe','gibt'],['Zu viele Termine','Alltag','raubt'],['Langes Scrollen','Medien','raubt']].map(([name,cat,kind])=>({id:uid(),name,cat,kind})),
 selfcare:['Eine Tasse Tee in Ruhe','Kurz an die frische Luft','Ein Lied ganz anhören'].map(t=>({id:uid(),text:t})),
 mantras:MANTRAS.map(([cat,text],i)=>({id:'m'+i,cat,text,fav:false,off:false,own:false})),
 days:{},reviews:{},themeLog:{},themeDay:'',energy:[],energyLog:{},filter:null,
 cats:[['body','Körper'],['mind','Geist'],['daily','Alltag']].map(([id,name])=>({id,name})),
 reminders:[['morgen','Guten Morgen','Womit möchtest du in den Tag gehen?','08:00','#/'],['pause','Kurze Pause','Magst du einmal durchatmen?','13:00','#/care'],['abend','Abendreflexion','Wie war dein Tag?','20:30','#/care'],['impuls','Dein Impuls','Ein Gedanke wartet auf dich.','11:00','#/']].map(([id,title,body,time,url])=>({id,title,body,time,url,on:false,days:[0,1,2,3,4,5,6]})),
 push:{deviceId:uid(),secret:uid()+uid(),on:false,neutral:true}}}

let S;
try{S=Object.assign(initial(),JSON.parse(localStorage.getItem(KEY))||{})}catch{S=initial()}
trackInit();
// Gedanken brauchen eine feste Kennung, auf jedem Gerät dieselbe
for(const t of S.themes)(t.notes||[]).forEach(n=>n.id??=n.date+'-'+[...n.text].reduce((h,c)=>(h*31+c.codePointAt(0))>>>0,7).toString(36));
// Einmalig: zwei weitere Ampelpunkte ergänzen (bleiben gelöscht, wenn man sie entfernt)
function addPoints(){if(S.addedPoints)return;
 for(const [id,name,icon] of [['selfcare','Hast du etwas Schönes für dich gemacht?','lotus'],['social','Hast du deine sozialen Kontakte gepflegt?','people']]){
  const x=S.ampel.find(p=>p.name.toLowerCase()===name.toLowerCase());
  if(x)x.icon=icon;else S.ampel.push({id,name,icon,home:true,paused:false})}
 S.addedPoints=true}
// Lebensthemen je Tag festhalten: Status aller Themen, Wert nur für aktive. Der letzte Stand des Tages zählt;
// Tage ohne Öffnen der App übernehmen den letzten Stand.
function snapshot(){const today=iso();
 if(S.themeDay&&S.themeDay<today)for(const log of [S.themeLog,S.energyLog]){const last=log[S.themeDay];
  if(last)for(let d=addDays(new Date(S.themeDay+'T12:00'),1);iso(d)<today;d=addDays(d,1))log[iso(d)]??=structuredClone(last)}
 S.themeLog[today]=Object.fromEntries(S.themes.map(t=>[t.id,t.status==='aktiv'&&t.value?{status:t.status,value:+t.value}:{status:t.status}]));
 S.energyLog[today]=Object.fromEntries(S.energy.map(e=>[e.id,{kind:e.kind,weight:e.weight}]));
 S.themeDay=today}
function save(){snapshot();track();try{localStorage.setItem(KEY,JSON.stringify(S))}catch{alert('Speichern fehlgeschlagen. Ist der Speicher voll oder privates Surfen aktiv?')}}
const day=(d=iso())=>S.days[d]??={};
addPoints();save();

/* ---------- Formulare ---------- */
function form(title,fields,values,onSave,onDelete){
 const dlg=$('#dlg');
 dlg.innerHTML=`<form><h2>${esc(title)}</h2>${fields.map(f=>{const v=values[f.k]??f.def??'';let h;
  if(f.t==='area')h=`<textarea name="${f.k}" rows="3">${esc(v)}</textarea>`;
  else if(f.t==='select')h=`<select name="${f.k}">${f.o.map(([a,b])=>`<option value="${esc(a)}" ${String(a)===String(v)?'selected':''}>${esc(b)}</option>`).join('')}</select>`;
  else if(f.t==='multi')h=`<div class="row">${f.o.map(([a,b])=>`<label class="row"><input type="checkbox" name="${f.k}" value="${esc(a)}" ${(v||[]).map(String).includes(String(a))?'checked':''}>${esc(b)}</label>`).join('')||'<span class="muted">Noch nichts vorhanden</span>'}</div>`;
  else if(f.t==='rate')h=`<input type="hidden" name="${f.k}" value="${esc(v)}">${pill(v,n=>`data-rate="${n}"`)}`;
  else if(f.t==='range')h=`<input type="range" min="1" max="10" name="${f.k}" value="${esc(v)}" oninput="this.nextElementSibling.textContent=this.value"><output>${esc(v)}</output>`;
  else if(f.t==='check')h=`<input type="checkbox" name="${f.k}" ${v?'checked':''}>`;
  else h=`<input type="${f.t||'text'}" name="${f.k}" value="${esc(v)}" ${f.req?'required':''}>`;
  return `<label>${esc(f.l)}</label>${h}`}).join('')}
  <div class="row" style="margin-top:16px"><button class="primary">Speichern</button><button type="button" id="x">Abbrechen</button>${onDelete?'<button type="button" id="del">Löschen</button>':''}</div></form>`;
 dlg.querySelector('#x').onclick=()=>dlg.close();
 dlg.querySelectorAll('[data-rate]').forEach(btn=>btn.onclick=()=>{const box=btn.parentElement,input=box.previousElementSibling,n=input.value===btn.dataset.rate?0:+btn.dataset.rate;input.value=n||'';[...box.children].forEach((x,i)=>{x.classList.toggle('on',i<n);x.setAttribute('aria-pressed',i+1===n)})});
 if(onDelete)dlg.querySelector('#del').onclick=()=>{if(confirm('Wirklich löschen?')){onDelete();done()}};
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),out={};
  for(const f of fields)out[f.k]=f.t==='multi'?fd.getAll(f.k):f.t==='check'?fd.has(f.k):String(fd.get(f.k)||'').trim();
  onSave(out);done()};
 dlg.showModal();
}
function done(){$('#dlg').close();save();render();syncPush()}
const remove=(list,id)=>{const i=S[list].findIndex(x=>x.id===id);if(i>=0)S[list].splice(i,1)};
function upsert(list,id,data){const x=S[list].find(x=>x.id===id);x?Object.assign(x,data):S[list].push({id:uid(),...data})}
// Gelöschtes bleibt namentlich erhalten, damit frühere Einträge auswertbar sind
function archive(list,id){const x=S[list].find(x=>x.id===id);if(x)S.archive[id]={name:x.name||x.title,list,deleted:iso()};remove(list,id)}
function editTheme(id){const t=S.themes.find(x=>x.id===id)||{};
 form('Lebensthema',[{k:'title',l:'Titel',req:1},{k:'value',l:'Wie präsent ist es heute? (1–10)',t:'range',def:5},{k:'desc',l:'Beschreibung',t:'area'},{k:'why',l:'Warum ist mir das wichtig?',t:'area'},{k:'horizon',l:'Zeitlicher Horizont (freiwillig)'}],t,
  d=>upsert('themes',id,{status:t.status||'aktiv',notes:t.notes||[],...d,value:+d.value}),
  id&&(()=>{archive('themes',id);location.hash='#/themes'}))}
function editHabit(id){const h=S.habits.find(x=>x.id===id)||{days:['0','1','2','3','4','5','6']};
 form('Gewohnheit',[{k:'name',l:'Name',req:1},{k:'normal',l:'Beschreibung (z. B. 15 Minuten)'},{k:'cat',l:'Kategorie',t:'select',o:[['','Ohne Kategorie'],...S.cats.map(c=>[c.id,c.name])]},
  {k:'days',l:'Tage für die Erinnerung',t:'multi',o:DAYS},{k:'time',l:'Uhrzeit bzw. Beginn des Zeitfensters',t:'time'},{k:'until',l:'Ende des Zeitfensters',t:'time'},
  {k:'remind',l:'Erinnern (zur Uhrzeit oben)',t:'check'},{k:'home',l:'Auf der Startseite anzeigen',t:'check',def:true},{k:'paused',l:'Pausiert',t:'check'}],h,
  d=>upsert('habits',id,d),id&&(()=>archive('habits',id)))}
function editPoint(id){const p=S.ampel.find(x=>x.id===id)||{icon:'star'};
 form('Punkt der Achtsamkeitsampel',[{k:'name',l:'Frage (z. B. Hatte ich Zeit für mich?)',req:1},{k:'icon',l:'Symbol',t:'select',o:ICON_NAMES},{k:'home',l:'Auf der Startseite anzeigen',t:'check',def:true},{k:'paused',l:'Pausiert',t:'check'}],p,
  d=>upsert('ampel',id,d),id&&(()=>archive('ampel',id)))}
function editMantra(id){const m=S.mantras.find(x=>x.id===id)||{cat:CATS[0]};
 form('Mantra',[{k:'text',l:'Text',t:'area'},{k:'cat',l:'Kategorie',t:'select',o:CATS.map(c=>[c,c])},{k:'fav',l:'Favorit',t:'check'},{k:'off',l:'Nicht zufällig anzeigen',t:'check'}],m,
  d=>{if(d.text)upsert('mantras',id,{own:!id||m.own,...d})},id&&(()=>remove('mantras',id)))}
function editReminder(id){const r=S.reminders.find(x=>x.id===id);
 form(r.title,[{k:'on',l:'Aktiv',t:'check'},{k:'time',l:'Uhrzeit',t:'time',req:1},{k:'days',l:'Tage',t:'multi',o:DAYS}],r,d=>Object.assign(r,d))}

/* ---------- Ansichten ---------- */
let sel=null; // im Kalender gewählter Tag (null = heute)
const cur=()=>sel||iso();
function pick(){const pool=S.mantras.filter(m=>!m.off).flatMap(m=>m.fav?[m,m]:[m]);
 return pool[Math.floor(Math.random()*pool.length)]}
function todayMantra(){const d=day();let m=S.mantras.find(x=>x.id===d.mantra&&!x.off);if(!m){m=pick();d.mantra=m?.id;save()}return m}
const weekCount=id=>{let n=0;for(let i=0;i<7;i++)if(S.log[iso(addDays(monday(),i))]?.[id])n++;return n};
function habitRow(h){const v=S.log[iso()]?.[h.id];
 const info=[h.time&&(h.time+(h.until?'–'+h.until:'')),weekCount(h.id)?`${weekCount(h.id)}× diese Woche`:'',h.paused?'pausiert':''].filter(Boolean).join(' · ');
 return `<div class="habit"><div class="item">${h.paused?'':`<button class="check ${v?'on':''}" data-act="tick" data-id="${h.id}" role="checkbox" aria-checked="${!!v}" aria-label="${esc(h.name)} erledigt">${v?'✓':''}</button>`}<div class="grow">${esc(h.name)}<div class="muted">${esc(info)}</div></div><button class="star" data-act="home" data-id="${h.id}" data-v="habits" aria-pressed="${h.home!==false}" aria-label="${esc(h.name)} auf der Startseite">${h.home!==false?'★':'☆'}</button></div>${habitEdit?`<div class="row ctrl"><button data-act="pause" data-id="${h.id}" data-v="habits">${h.paused?'Aktivieren':'Pausieren'}</button><button data-act="habit" data-id="${h.id}">Bearbeiten</button></div>`:''}</div>`}
const compactRow=h=>{const v=S.log[cur()]?.[h.id];return `<button class="hrow" data-act="tick" data-id="${h.id}" role="checkbox" aria-checked="${!!v}"><span class="box ${v?'on':''}">${v?'✓':''}</span>${esc(h.name)}</button>`};
const groups=list=>[...S.cats,{id:'',name:'Ohne Kategorie'}].map(c=>({name:c.name,items:list.filter(h=>(S.cats.some(x=>x.id===h.cat)?h.cat:'')===c.id)})).filter(g=>g.items.length);
// Bewertungsbalken mit fünf Segmenten
const pill=(val,attrs)=>`<div class="pill">${[1,2,3,4,5].map(n=>`<button type="button" class="${n<=val?'on':''}" ${attrs(n)} aria-label="${n} von 5" aria-pressed="${val==n}"></button>`).join('')}</div>`;
const ICONS={energy:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',mood:'<circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0"/><path d="M9 9h.01M15 9h.01"/>',
 sleep:'<path d="M20 14.5A8.5 8.5 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',food:'<path d="M4 20 11 8q5 0 5 5z"/><path d="M14 10l5-6M14 10l7-2M14 10l1-7"/>',
 water:'<path d="M6 4h12l-1.500 16h-9z"/><path d="M7 11q2.500-2 5 0t5 0"/>',move:'<circle cx="13" cy="4" r="2"/><path d="m7 21 4-6-2-4 4-3 3 4h3M13 15l3 2v4M9 11l-3 2"/>',
 heart:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z"/>',lotus:'<path d="M12 3q-5 5 0 10 5-5 0-10z"/><path d="M5 6q-1 7 7 7 8 0 7-7-3 0-4.500 1.500M9.500 7.500Q8 6 5 6"/><path d="M4 13q-2 7 8 7t8-7M7 14q0 3 5 3t5-3"/>',
 people:'<circle cx="16" cy="7" r="3.500"/><path d="M10.500 20q1-6 5.500-6t5.500 6"/><circle cx="6.500" cy="10" r="2.500"/><path d="M2 20q1-5 4.500-5 1.500 0 2.500.800"/>',
 star:'<path d="m12 3 2.700 5.800 6.300.7-4.700 4.300 1.300 6.200-5.600-3.200L6.400 20l1.300-6.200L3 9.500l6.300-.7z"/>'};
const ICON_NAMES=[['star','Stern'],['heart','Herz'],['energy','Blitz'],['mood','Gesicht'],['sleep','Mond'],['food','Karotte'],['water','Glas'],['move','Bewegung'],['lotus','Lotusblüte'],['people','Menschen']];
const icon=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]||ICONS.star}</svg>`;
const rating=(p,val)=>`<div class="rating">${icon(p.icon)}${pill(val,n=>`data-act="score" data-id="${p.id}" data-v="${n}"`)}<p>${esc(p.name)}</p></div>`;
const dots=v=>'●'.repeat(Math.round(v))+'○'.repeat(5-Math.round(v));
const homePoints=()=>S.ampel.filter(p=>!p.paused&&p.home);
function checkinCard(title='Achtsamkeitsampel',points=homePoints()){const c=S.checkins[cur()]||{};return `<div class="card"><h2>${title}</h2>${points.map(p=>rating(p,c[p.id])).join('')||'<p class="muted">Markiere in der Achtsamkeitsampel Punkte für die Startseite.</p>'}<label>Notiz (freiwillig)</label><textarea rows="2" data-field="checkin">${esc(c.note)}</textarea></div>`}
// Verwaltungszeile: bearbeiten, für Startseite markieren, pausieren
const controls=(kind,x)=>`<div class="row ctrl"><button class="${x.home!==false?'on':''}" data-act="home" data-id="${x.id}" data-v="${kind}" aria-pressed="${x.home!==false}">${x.home!==false?'★':'☆'} Startseite</button><button data-act="pause" data-id="${x.id}" data-v="${kind}">${x.paused?'Aktivieren':'Pausieren'}</button><button data-act="${kind==='habits'?'habit':'point'}" data-id="${x.id}">Bearbeiten</button></div>`;

let manageOpen=false,habitEdit=false,habitView='week',weekOffset=0,range='30',from='',to='';
// Wochenansicht: antippen zum Abhaken; Gelöschtes bleibt sichtbar
function habitWeek(){const start=addDays(monday(),7*weekOffset),dates=[0,1,2,3,4,5,6].map(i=>iso(addDays(start,i))),today=iso();
 const done=id=>dates.some(d=>S.log[d]?.[id]);
 const list=groups(S.habits.filter(h=>!h.paused||done(h.id)));
 const gone=[...new Set(dates.flatMap(d=>Object.keys(S.log[d]||{})))].filter(id=>!S.habits.some(h=>h.id===id)).map(id=>({id,name:(S.archive[id]?.name||'Entfernt')+' (gelöscht)',gone:true}));
 if(gone.length)list.push({name:'Gelöscht',items:gone});
 const row=h=>`<tr><th scope="row">${esc(h.name)}</th>${dates.map((d,i)=>{const v=S.log[d]?.[h.id];return `<td><button class="cell" data-act="cell" data-id="${h.id}" data-v="${d}" role="checkbox" aria-checked="${!!v}" aria-label="${esc(h.name)}, ${DAYS[i][1]}" ${h.gone||d>today?'disabled':''}><span class="dot ${v?'normal':''}"></span></button></td>`}).join('')}</tr>`;
 return `<div class="card weekcard"><div class="weeknav"><button data-act="week" data-v="-1" aria-label="Vorherige Woche">‹</button><strong>${nice(dates[0])} – ${nice(dates[6])}</strong><button data-act="week" data-v="1" aria-label="Nächste Woche" ${weekOffset<0?'':'disabled'}>›</button></div>
 ${list.length?`<table class="cal"><thead><tr><th></th>${dates.map((d,i)=>`<th class="${d===today?'today':''}">${DAYS[i][1]}<br>${+d.slice(8)}</th>`).join('')}</tr></thead>${list.map(g=>`<tbody><tr><th colspan="8" class="group">${esc(g.name)}</th></tr>${g.items.map(row).join('')}</tbody>`).join('')}</table>`:'<p class="muted">Noch keine Gewohnheiten.</p>'}
 ${weekOffset?'<button data-act="week" data-v="0">Zur aktuellen Woche</button>':''}</div>`}
const catCard=()=>`<div class="card"><h2>Kategorien verwalten</h2>${S.cats.map((c,i)=>`<div class="item"><div>${esc(c.name)}</div><button data-act="upCat" data-id="${c.id}" aria-label="${esc(c.name)} nach oben" ${i?'':'disabled'}>↑</button><button data-act="renCat" data-id="${c.id}" aria-label="${esc(c.name)} umbenennen">✎</button><button data-act="delCat" data-id="${c.id}" aria-label="${esc(c.name)} löschen">✕</button></div>`).join('')}<div class="row" style="margin-top:10px"><button data-act="addCat">＋ Kategorie</button><button class="primary" data-act="habit">＋ Gewohnheit</button></div></div>`;

// Kalender: ein Punkt = Habits oder Ampel, zwei Punkte = beides
let calMonth;
const hasHabits=d=>Object.keys(S.log[d]||{}).length>0;
const hasAmpel=d=>Object.entries(S.checkins[d]||{}).some(([k,v])=>v&&(k!=='note'||String(v).trim()));
function calendar(){const dlg=$('#dlg'),y=calMonth.getFullYear(),m=calMonth.getMonth(),today=iso(),skip=(new Date(y,m,1).getDay()+6)%7,len=new Date(y,m+1,0).getDate();
 const cells=[...Array(skip)].map(()=>'<span></span>');
 for(let n=1;n<=len;n++){const d=iso(new Date(y,m,n)),k=hasHabits(d)+hasAmpel(d);
  cells.push(`<button class="day ${d===cur()?'on':''}" data-day="${d}" ${d>today?'disabled':''} aria-label="${n}.${k?', '+(k>1?'Habits und Ampel':'ein Eintrag'):''}"><span>${n}</span><i>${'<b></b>'.repeat(k)}</i></button>`)}
 dlg.innerHTML=`<div class="weeknav"><button data-m="-1" aria-label="Vorheriger Monat">‹</button><strong>${calMonth.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</strong><button data-m="1" aria-label="Nächster Monat" ${iso(new Date(y,m+1,1))>today?'disabled':''}>›</button></div>
 <div class="month">${DAYS.map(x=>`<em>${x[1]}</em>`).join('')}${cells.join('')}</div><div class="row"><button class="primary" data-day="${today}">Zu heute</button><button data-close>Schließen</button></div>`;
 dlg.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{calMonth=new Date(y,m+Number(b.dataset.m),1);calendar()});
 dlg.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{sel=b.dataset.day===iso()?null:b.dataset.day;dlg.close();render()});
 dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 if(!dlg.open)dlg.showModal()}

// Wortwolke der aktiven Themen (an früheren Tagen aus dem gespeicherten Verlauf)
function cloud(){const list=sel?Object.entries(S.themeLog[sel]||{}).filter(([,x])=>x.status==='aktiv').map(([id,x])=>({id,title:S.themes.find(t=>t.id===id)?.title||S.archive[id]?.name||'Entfernt',value:x.value})):S.themes.filter(t=>t.status==='aktiv');
 return list.length?`<div class="cloud">${list.map(t=>{const v=+t.value||0;return `<a href="#/theme/${t.id}" style="font-size:${v?13+v*2.2:18}px;font-weight:${v>7?600:v>4?500:400}">${esc(t.title)}</a>`}).join('')}</div>`:`<p class="muted">${sel?'Für diesen Tag ist nichts gespeichert.':'Was beschäftigt dich gerade?'}</p>`}

// Liniendiagramm der Ampelpunkte
const chartIds=()=>S.filter||S.ampel.filter(p=>!p.paused).slice(0,2).map(p=>p.id);
const chips=()=>`<div class="chips">${S.ampel.map((p,i)=>p.paused?'':`<button class="chip ${chartIds().includes(p.id)?'on':''}" style="--c:var(--c${i%8})" data-act="filter" data-id="${p.id}" aria-pressed="${chartIds().includes(p.id)}" aria-label="${esc(p.name)}" title="${esc(p.name)}">${icon(p.icon)}</button>`).join('')}</div>`;
function dateRange(a,b){if(a>b)[a,b]=[b,a];const out=[];for(let d=new Date(a+'T12:00');iso(d)<=b&&out.length<3660;d=addDays(d,1))out.push(iso(d));return out}
const lastDays=n=>dateRange(iso(addDays(new Date(),1-n)),iso());
function chart(dates,h){const n=dates.length,x=i=>n>1?22+i*272/(n-1):158,yy=v=>h-20-(v-1)*(h-40)/4;
 const lines=S.ampel.map((p,k)=>{if(p.paused||!chartIds().includes(p.id))return '';
  const pts=dates.map((d,i)=>{const v=+S.checkins[d]?.[p.id];return v>=1&&v<=5?[x(i),yy(v)]:null}).filter(Boolean);
  return `<polyline fill="none" style="stroke:var(--c${k%8})" stroke-width="2.5" stroke-dasharray="${['','6 4','2 4','10 4 2 4'][k%4]}" points="${pts.join(' ')}"/>${n<=31?pts.map(([a,b])=>`<circle cx="${a}" cy="${b}" r="3" style="fill:var(--c${k%8})"/>`).join(''):''}`}).join('');
 const marks=n<=7?dates.map((d,i)=>[i,new Date(d+'T12:00').toLocaleDateString('de-DE',{weekday:'short'}).slice(0,2),'middle']):[[0,nice(dates[0]),'start'],[Math.floor((n-1)/2),nice(dates[Math.floor((n-1)/2)]),'middle'],[n-1,nice(dates[n-1]),'end']];
 return `<svg viewBox="0 0 302 ${h}" role="img" aria-label="Verlauf der ausgewählten Punkte">${[1,2,3,4,5].map(v=>`<line x1="16" x2="300" y1="${yy(v)}" y2="${yy(v)}" stroke="var(--line)"/>${v%2?`<text x="2" y="${yy(v)+3}" font-size="10" fill="var(--muted)">${v}</text>`:''}`).join('')}${lines}${marks.map(([i,t,a])=>`<text x="${x(i)}" y="${h-3}" font-size="10" text-anchor="${a}" fill="var(--muted)">${t}</text>`).join('')}</svg>`}

const dayLabel=()=>new Date(cur()+'T12:00').toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
const topline=()=>`<div class="topline"><span class="muted">${dayLabel()}</span><button data-act="calendar" aria-label="Kalender öffnen"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>`;

// Gefühlsindikator: eigenständiger Baustein, damit er später verschoben werden kann.
// Je Bereich Mittelwert der letzten 5 Tage, daraus der Gesamtmittelwert. Viel Stress zählt umgekehrt.
const FACTORS=[['Schlaf','sleep',/schlaf|geschlafen/i],['Energie','energy',/energie/i],['Stress','stress',/stress/i,true],['Befinden','mood',/wie geht es dir/i]];
function wellbeing(end){const days=[0,1,2,3,4].map(i=>iso(addDays(new Date(end+'T12:00'),-i))),used=[],missing=[],means=[];
 for(const [label,id,re,invert] of FACTORS){const p=S.ampel.find(p=>p.id===id)||S.ampel.find(p=>re.test(p.name));
  const v=p?days.map(d=>+S.checkins[d]?.[p.id]).filter(n=>n>=1&&n<=5).map(n=>invert?6-n:n):[];
  if(v.length){used.push(label);means.push(v.reduce((a,b)=>a+b)/v.length)}else missing.push(label)}
 return {value:means.length?means.reduce((a,b)=>a+b)/means.length:null,used,missing}}
function wellbeingCard(){const {value,used,missing}=wellbeing(cur());
 const [cls,word,mouth]=value===null?['none','Noch keine Einträge','M8 15h8']:value>4?['super','Super','M7 13.500q5 6 10 0z']:value<3?['warn','Achtung','M8 17q4-4 8 0']:['ok','Okay','M8 14.500q4 3 8 0'];
 return `<div class="card wellbeing ${cls}"><h2>Gefühlsindikator</h2><div class="row"><svg class="face" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.500 9.500h.01M15.500 9.500h.01"/><path d="${mouth}"/></svg><strong>${word}</strong></div>
 <p class="muted">${sel?'5 Tage bis '+nice(sel):'Letzte 5 Tage'}${used.length?' · '+used.join(', '):''}${missing.length&&used.length?'<br>Ohne Eintrag: '+missing.join(', '):''}</p></div>`}

// Energiebilanz: höchstens fünf je Seite, Stärke 1 bis 5
const SIDES={gibt:{title:'Energiegeber',colors:['#4F6B4B','#6F8A6A','#94AC8E','#B0C4AA','#3D5439']},
 raubt:{title:'Energienehmer',colors:['#A85C3E','#C98663','#DDAB89','#E8C4A8','#8A472F']}};
const side=kind=>S.energy.filter(e=>e.kind===kind);
const total=list=>list.reduce((a,e)=>a+e.weight,0);
const sideFull=(kind,id)=>side(kind).filter(e=>e.id!==id).length>=5;
function tendency(){const g=total(side('gibt')),n=total(side('raubt')),d=g-n;
 const word=!S.energy.length?'Noch keine Einträge':Math.abs(d)<=2?'Ausgeglichen':`${Math.abs(d)<8?'Leichtes':'Deutliches'} ${d>0?'Plus':'Minus'}`;
 return {g,n,d,word}}
const signed=d=>d>0?'+'+d:d<0?'−'+-d:'0';
function donut(){const pt=(a,r)=>`${(120+r*Math.cos(a*Math.PI/180)).toFixed(2)} ${(120-r*Math.sin(a*Math.PI/180)).toFixed(2)}`;
 const arc=(from,to,color)=>`<path style="fill:${color}" d="M${pt(from,105)}A105 105 0 0 0 ${pt(to,105)}L${pt(to,74)}A74 74 0 0 1 ${pt(from,74)}z"/>`;
 const half=kind=>{const list=side(kind),sum=total(list);let at=0;
  if(!sum)return arc(kind==='gibt'?2:182,kind==='gibt'?178:358,'var(--soft)');
  return list.map((e,i)=>{const size=e.weight/sum*176,from=kind==='gibt'?178-at-size:182+at;at+=size;return arc(from+.7,from+size-.7,SIDES[kind].colors[i%5])}).join('')};
 return `<svg class="donut" viewBox="0 0 240 240" role="img" aria-label="Verteilung der Energiegeber und Energienehmer"><g transform="translate(0,-4)">${half('gibt')}</g><g transform="translate(0,4)">${half('raubt')}</g><text x="120" y="112">Geber ↑</text><line x1="72" x2="168" y1="120" y2="120"/><text x="120" y="141">Nehmer ↓</text></svg>`}
function energyTile(kind){const list=side(kind),sum=total(list),c=SIDES[kind];
 return `<div class="card"><div class="topline"><h2>${c.title}</h2><span class="muted">${list.length} von 5</span></div>${list.map((e,i)=>`<button class="entry" style="--c:${c.colors[i%5]}" data-act="energy" data-id="${e.id}" aria-label="${esc(e.name)}, Stärke ${e.weight} von 5, ${Math.round(e.weight/sum*100)} Prozent. Bearbeiten"><span class="line"><span><i class="swatch"></i>${esc(e.name)}</span><strong>${Math.round(e.weight/sum*100)} %</strong></span><span class="bars">${[1,2,3,4,5].map(n=>`<b class="${n<=e.weight?'on':''}"></b>`).join('')}</span>${e.note?`<span class="muted">${esc(e.note)}</span>`:''}</button>`).join('')}
 ${list.length<5?`<button class="add" data-act="energy" data-v="${kind}">＋ Hinzufügen</button>`:''}</div>`}
function energySheet(id,kind){const dlg=$('#dlg'),old=S.energy.find(e=>e.id===id);
 const v=old?{...old}:{name:'',kind:kind||'gibt',weight:3,note:''};
 dlg.className='sheet';
 dlg.innerHTML=`<form><h2 class="title">${old?'Eintrag bearbeiten':'Neuer Eintrag'}</h2><label for="en">Name</label><input id="en" name="name" value="${esc(v.name)}" required maxlength="40">
 <label>Heute ist das ein</label><div class="seg">${[['gibt','Geber'],['raubt','Nehmer']].map(([k,l])=>`<button type="button" data-kind="${k}">${l}</button>`).join('')}</div>
 <label>Wie stark?</label><div class="pill">${[1,2,3,4,5].map(n=>`<button type="button" data-w="${n}" aria-label="${n} von 5"></button>`).join('')}</div>
 <label for="eo">Notiz (freiwillig)</label><input id="eo" name="note" value="${esc(v.note)}">
 <div class="seg" style="margin:16px 0 0"><button class="primary">Speichern</button>${old?'<button type="button" id="del">Entfernen</button>':''}<button type="button" id="x">Abbrechen</button></div></form>`;
 const paint=()=>{dlg.querySelectorAll('[data-kind]').forEach(b=>{const on=b.dataset.kind===v.kind;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  dlg.querySelector('.pill').style.setProperty('--acc',SIDES[v.kind].colors[0]);
  dlg.querySelectorAll('[data-w]').forEach(b=>{b.classList.toggle('on',+b.dataset.w<=v.weight);b.setAttribute('aria-pressed',+b.dataset.w===v.weight)})};
 dlg.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{v.kind=b.dataset.kind;paint()});
 dlg.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{v.weight=+b.dataset.w;paint()});
 dlg.querySelector('#x').onclick=()=>dlg.close();
 if(old)dlg.querySelector('#del').onclick=()=>{if(confirm('Eintrag entfernen? Frühere Tage bleiben erhalten.')){archive('energy',id);done()}};
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),name=String(fd.get('name')).trim();
  if(!name)return;
  if(sideFull(v.kind,id))return alert(`Es gibt schon fünf ${v.kind==='gibt'?'Geber':'Nehmer'}. Entferne oder ändere zuerst einen davon.`);
  upsert('energy',id,{name,kind:v.kind,weight:v.weight,note:String(fd.get('note')).trim()});done()};
 paint();dlg.onclose=()=>{dlg.className='';dlg.onclose=null};dlg.showModal()}

const views={
 '':()=>{const m=sel?S.mantras.find(x=>x.id===S.days[sel]?.mantra):todayMantra(),hs=S.habits.filter(h=>!h.paused&&h.home!==false);
  return `${topline()}
  <h1>${sel?'Rückblick auf diesen Tag':'Schön, dass du da bist.'}</h1>${sel?'<p><button class="primary" data-act="today">Zu heute</button></p>':''}
  ${sel&&!m?'':`<div class="card"><h2>${sel?'Impuls des Tages':'Impuls für heute'}</h2><p class="mantra">${esc(m?.text||'Füge dein erstes Mantra hinzu.')}</p>${sel?'':'<button data-act="newMantra">Anderer Impuls</button>'}</div>`}
  <div class="card compact"><h2>Gute Gewohnheiten</h2>${hs.map(compactRow).join('')||'<p class="muted">Markiere im Habit-Tracker Gewohnheiten für die Startseite.</p>'}</div>
  ${checkinCard()}
  <div class="card"><h2>Aktuelle Lebensthemen</h2>${cloud()}</div>
  <div class="row"><a class="btn" href="#/care">Eine Pause nehmen</a><a class="btn" href="#/week">Wochenrückblick</a></div>`},
 themes:()=>`<h1>Lebensthemen</h1>${['aktiv','pausiert','abgeschlossen'].map(s=>{const l=S.themes.filter(t=>t.status===s);return l.length?`<div class="card"><h2>${s[0].toUpperCase()+s.slice(1)}</h2>${l.map(t=>`<div class="themerow"><a class="item link" href="#/theme/${t.id}"><div>${esc(t.title)}</div><span class="muted">›</span></a>${s==='aktiv'?`<div class="slide"><input type="range" min="1" max="10" value="${+t.value||5}" data-field="value" data-id="${t.id}" aria-label="${esc(t.title)}: Wert von 1 bis 10"><output>${t.value?+t.value:'–'}</output></div>`:''}</div>`).join('')}</div>`:''}).join('')}
  ${S.themes.length?'':'<p class="muted">Zum Beispiel: „Mehr Zeit für mich selbst“.</p>'}<button class="primary" data-act="theme">Neues Thema</button>`,
 theme:id=>{const t=S.themes.find(x=>x.id===id);if(!t)return views.themes();
  return `<a href="#/themes">‹ Lebensthemen</a><h1>${esc(t.title)}</h1>
  <div class="seg">${[['aktiv','Aktiv'],['pausiert','Pausiert'],['abgeschlossen','Abgeschlossen']].map(([k,l])=>`<button class="${t.status===k?'on':''}" data-act="status" data-id="${id}" data-v="${k}" aria-pressed="${t.status===k}">${l}</button>`).join('')}</div>
  ${t.status==='aktiv'?`<div class="card"><div class="topline"><h2>Heute</h2><strong class="big" id="val">${t.value?+t.value:'–'}</strong></div><input type="range" min="1" max="10" value="${+t.value||5}" data-field="value" data-id="${id}" aria-label="Wert von 1 bis 10"><p class="muted">Der letzte Wert des Tages wird gespeichert.</p></div>`:''}
  <div class="card">${t.desc?`<h2>Beschreibung</h2><p>${esc(t.desc)}</p>`:''}${t.why?`<h2>Warum ist mir das wichtig?</h2><p>${esc(t.why)}</p>`:''}${t.horizon?`<p class="muted">${esc(t.horizon)}</p>`:''}<button data-act="theme" data-id="${id}">Bearbeiten</button></div>
  <div class="card"><h2>Gedanken und Erkenntnisse</h2><textarea id="note" rows="2" aria-label="Neuer Gedanke"></textarea><button data-act="note" data-id="${id}">Festhalten</button>${(t.notes||[]).map((n,i)=>`<div class="item"><div>${esc(n.text)}<div class="muted">${nice(n.date)}</div></div><button data-act="delNote" data-id="${id}" data-v="${i}" aria-label="Gedanken löschen">✕</button></div>`).reverse().join('')}</div>`},
 habits:()=>`<h1>Habit-Tracker</h1><div class="seg">${[['week','Woche'],['list','Liste']].map(([k,l])=>`<button class="${habitView===k?'on':''}" data-act="view" data-v="${k}" aria-pressed="${habitView===k}">${l}</button>`).join('')}</div>
  ${habitView==='week'?habitWeek():`${groups(S.habits).map(g=>`<div class="card"><h2>${esc(g.name)}</h2>${g.items.map(habitRow).join('')}</div>`).join('')}${S.habits.length?`<p><button data-act="edit" aria-pressed="${habitEdit}">${habitEdit?'Fertig':'Bearbeiten'}</button></p><p class="muted">★ = auf der Startseite. Ausgelassene Tage sind völlig in Ordnung.</p>`:''}`}
  ${catCard()}`,
 ampel:()=>`${topline()}<h1>Achtsamkeitsampel</h1>${sel?'<p><button class="primary" data-act="today">Zu heute</button></p>':''}${checkinCard(sel?nice(sel):'Heute',S.ampel.filter(p=>!p.paused))}
  <div class="card"><h2>Letzte 7 Tage</h2>${chips()}<a class="chartlink" href="#/verlauf" aria-label="Zeitraum wählen">${chart(lastDays(7),140)}</a><p class="muted">Diagramm antippen für andere Zeiträume.</p></div>
  <button data-act="manage" aria-expanded="${manageOpen}">${manageOpen?'Verwalten schließen':'Punkte verwalten'}</button><p></p>
  ${manageOpen?`<div class="card"><h2>Meine Punkte</h2>${S.ampel.map((p,i)=>`<div class="habit"><div class="item"><div class="grow">${esc(p.name)}${p.paused?'<div class="muted">pausiert</div>':''}</div><button data-act="move" data-id="${p.id}" data-v="-1" aria-label="${esc(p.name)} nach oben" ${i?'':'disabled'}>↑</button><button data-act="move" data-id="${p.id}" data-v="1" aria-label="${esc(p.name)} nach unten" ${i<S.ampel.length-1?'':'disabled'}>↓</button></div>${controls('ampel',p)}</div>`).join('')}<p class="muted">★ = im Check-in auf der Startseite. Mit ↑ ↓ änderst du die Reihenfolge. Löschen kannst du unter „Bearbeiten“.</p><button class="primary" data-act="point">Neuer Punkt</button></div>`:''}
  ${wellbeingCard()}`,
 verlauf:()=>{const custom=range==='custom';if(!from){from=iso(addDays(new Date(),-29));to=iso()}
  const dates=custom?dateRange(from,to):lastDays(+range);
  return `<a href="#/ampel">‹ Ampel</a><h1>Verlauf</h1><div class="seg">${[['7','7 Tage'],['30','30 Tage'],['90','3 Monate'],['365','Jahr']].map(([k,l])=>`<button class="${range===k?'on':''}" data-act="range" data-v="${k}" aria-pressed="${range===k}">${l}</button>`).join('')}</div>
  <div class="card"><h2>Eigener Zeitraum</h2><div class="row"><label class="grow">Von<input type="date" data-date="from" value="${custom?from:dates[0]}" max="${iso()}"></label><label class="grow">Bis<input type="date" data-date="to" value="${custom?to:dates.at(-1)}" max="${iso()}"></label></div></div>
  <div class="card">${chips()}${chart(dates,220)}</div>`},
 care:()=>{const d=day();return `<h1>Zeit für dich</h1>
  <div class="card"><h2>Bewusste Pause</h2><p>${esc(IMPULSE[Math.floor(Math.random()*IMPULSE.length)])}</p><button class="primary" data-act="breathe">Gemeinsam atmen</button></div>
  <div class="card"><h2>Was brauche ich gerade?</h2><div class="row">${['Ruhe','Bewegung','Nähe','Essen oder Trinken','Frische Luft','Abgrenzung','Freude'].map(n=>`<button class="${(d.needs||[]).includes(n)?'on':''}" data-act="need" data-v="${n}">${n}</button>`).join('')}</div></div>
  <div class="card"><h2>Abendreflexion</h2><textarea rows="3" data-field="evening" placeholder="Was nehme ich aus diesem Tag mit?">${esc(d.evening)}</textarea></div>
  <div class="card"><h2>Meine Selbstfürsorge-Ideen</h2>${S.selfcare.map(x=>`<div class="item"><div>${esc(x.text)}</div><button data-act="delCare" data-id="${x.id}" aria-label="löschen">✕</button></div>`).join('')}<button data-act="addCare">Hinzufügen</button></div>`},
 mood:()=>{const {g,n,d,word}=tendency();
  return `<h1>Energiebilanz</h1>
  <div class="card"><h2>Tendenz heute</h2><p class="trend">${word}</p><div class="balance" role="img" aria-label="Saldo ${signed(d)}"><i class="${d<0?'minus':''}" style="width:${Math.min(50,Math.abs(d)*2)}%"></i><b></b></div><div class="topline muted"><span>Geber ${g}</span><span>${signed(d)}</span><span>Nehmer ${n}</span></div></div>
  <div class="card">${donut()}</div>${energyTile('gibt')}${energyTile('raubt')}`},
 week:()=>{const from=iso(monday()),to=iso(addDays(monday(),6)),r=S.reviews[from]||{};
  const cs=Object.entries(S.checkins).filter(([d])=>d>=from&&d<=to).map(x=>x[1]);
  const avg=k=>{const v=cs.map(c=>+c[k]).filter(Boolean);return v.length?dots(v.reduce((a,b)=>a+b)/v.length):'–'};
  const t=tendency(),names=kind=>side(kind).sort((a,b)=>b.weight-a.weight).slice(0,3).map(e=>esc(e.name)).join(', ')||'–';
  const q=[['good','Was hat mir diese Woche gutgetan?'],['drain','Was hat mir Energie geraubt?'],['proud','Worauf bin ich stolz?'],['next','Was möchte ich nächste Woche anders oder bewusster machen?']];
  const old=Object.keys(S.reviews).filter(k=>k!==from).sort().reverse();
  return `<h1>Wochenrückblick</h1><p class="muted">${nice(from)} – ${nice(to)} · freiwillig, so viel du magst</p><div class="card"><h2>Deine Woche</h2><p>Energie im Schnitt ${avg('energy')}<br>Stimmung im Schnitt ${avg('mood')}</p><p class="muted">Energiebilanz: ${t.word}${S.energy.length?' ('+signed(t.d)+')':''}<br>Gibt Energie: ${names('gibt')}<br>Nimmt Energie: ${names('raubt')}</p><a href="#/ampel">Verlauf ansehen</a></div>
  <div class="card">${q.map(([k,l])=>`<label>${l}</label><textarea rows="3" data-field="review" data-id="${k}">${esc(r[k])}</textarea>`).join('')}</div>
  ${old.map(k=>`<details class="card"><summary>Woche ab ${nice(k)}</summary>${q.map(([f,l])=>S.reviews[k][f]?`<div class="muted">${l}</div><p>${esc(S.reviews[k][f])}</p>`:'').join('')}</details>`).join('')}`},
 more:()=>`<h1>Mehr</h1><div class="card"><div class="item"><a href="#/gallery">Hintergrundbilder</a></div><div class="item"><a href="#/design">Design</a></div><div class="item"><a href="#/care">Pause und Selbstfürsorge</a></div><div class="item"><a href="#/mantras">Mantras und Impulse</a></div><div class="item"><a href="#/week">Wochenrückblick</a></div></div>
  <div class="card"><h2>Erinnerungen</h2><p class="muted">${pushStatus()}</p><button class="primary" data-act="push">${S.push.on?'Auf diesem Gerät ausschalten':'Auf diesem Gerät aktivieren'}</button>
  ${S.reminders.map(r=>`<div class="item" data-act="reminder" data-id="${r.id}"><div>${r.title}<div class="muted">${r.on?esc(r.time)+' Uhr':'aus'}</div></div><span>›</span></div>`).join('')}
  <label class="row"><input type="checkbox" data-field="neutral" ${S.push.neutral?'checked':''}> Neutrale Texte (keine Namen von Gewohnheiten an den Server)</label>
  ${S.push.on?'<button data-act="test">Testnachricht senden</button>':''}<p class="muted">Gewohnheiten erinnerst du direkt in der jeweiligen Gewohnheit.</p></div>
  ${syncCard()}
  <div class="card"><h2>Darstellung</h2><label class="row"><input type="checkbox" id="bgt" ${bgOn()?'checked':''}> Hintergrundbild (jeden Tag ein anderes)</label></div>
  <div class="card"><h2>Meine Daten</h2><p class="muted">Sichere deine Einträge ab und zu als Datei. Die Datei ist nicht verschlüsselt.</p><div class="row"><button data-act="export">Sichern</button><label class="btn">Wiederherstellen<input type="file" accept=".json" id="imp" hidden></label></div></div>`,
 gallery:()=>{const selected=selectedBg();return `<a href="#/more">‹ Mehr</a><h1>Hintergrundbilder</h1><p class="muted">Tippe ein Bild an, um es heute als Hintergrund zu verwenden. Morgen wechselt es wieder automatisch.</p><div class="card"><div class="gallery">${BILDER.map((bild,i)=>`<button class="gallery-pick ${selected===bild?'on':''}" data-act="selectBg" data-id="${i}" aria-pressed="${selected===bild}" aria-label="Hintergrundbild ${i+1} für heute auswählen"><img src="${esc(bild)}" alt="" loading="lazy"><span>${selected===bild?'Heute ausgewählt':'Für heute auswählen'}</span></button>`).join('')}</div></div>`},
 design:()=>`<a href="#/more">‹ Mehr</a><h1>Design</h1><div class="card"><h2>Hintergrund-Overlay</h2><p class="muted">Stelle ein, wie stark das Overlay über dem Hintergrundbild sein soll.</p>${[['light','Heller Modus'],['dark','Dunkler Modus']].map(([mode,label])=>`<label for="overlay-${mode}">${label}</label><div class="slide"><input id="overlay-${mode}" type="range" min="0" max="100" step="1" value="${overlayValue(mode)}" data-overlay="${mode}"><output id="overlay-${mode}-value" for="overlay-${mode}">${overlayValue(mode)} %</output></div>`).join('')}<p class="muted">Die Einstellung wird nur auf diesem Gerät gespeichert.</p></div>`,
 mantras:()=>`<a href="#/more">‹ Mehr</a><h1>Mantras</h1><button class="primary" data-act="mantra">Eigenes hinzufügen</button><p></p>${CATS.map(c=>`<div class="card"><h2>${c}</h2>${S.mantras.filter(m=>m.cat===c).map(m=>`<div class="item"><div data-act="mantra" data-id="${m.id}">${esc(m.text)}${m.off?'<div class="muted">ausgeschlossen</div>':''}</div><button class="${m.fav?'on':''}" data-act="fav" data-id="${m.id}" aria-label="Favorit">★</button></div>`).join('')}</div>`).join('')}`
};

/* ---------- Hintergrundbild ---------- */
const BG_KEY='lk.bg'; // gilt je Gerät, wird nicht synchronisiert
const BG_SELECTION_KEY='lk.bg.selection';
const bgOn=()=>{try{return localStorage.getItem(BG_KEY)!=='off'}catch{return true}};
function selectedBg(){try{const selected=JSON.parse(localStorage.getItem(BG_SELECTION_KEY));
 return selected?.date===iso()&&BILDER.includes(selected.image)?selected.image:''}catch{return ''}}
const OVERLAY_KEY='lk.overlay.';
const OVERLAY_DEFAULTS={light:25,dark:55};
function overlayValue(mode){try{const saved=localStorage.getItem(OVERLAY_KEY+mode),value=saved===null?OVERLAY_DEFAULTS[mode]:Number(saved);
 return Number.isFinite(value)?Math.max(0,Math.min(100,value)):OVERLAY_DEFAULTS[mode]}catch{return OVERLAY_DEFAULTS[mode]}}
function applyOverlay(mode,value=overlayValue(mode)){document.documentElement.style.setProperty(`--overlay-${mode}`,String(value/100))}
// Gemischte Reihenfolge je Durchgang: gleich auf allen Geräten, Wiederholung erst wenn alle dran waren
function shuffled(round){let x=(round*2654435761+12345)>>>0;const rnd=n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*n)};
 const a=BILDER.map((_,i)=>i);for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function bgFor(date=new Date()){const n=BILDER.length,day=Math.round(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/864e5),round=Math.floor(day/n),a=shuffled(round);
 // Nicht zweimal dasselbe Bild am Übergang zwischen zwei Durchgängen
 if(n>2&&a[0]===shuffled(round-1)[n-1])[a[0],a[1]]=[a[1],a[0]];
 return BILDER[a[day%n]]}
function applyBg(){const on=bgOn()&&BILDER.length>0;document.body.classList.toggle('bg',on);
 applyOverlay('light');applyOverlay('dark');
 $('#bg').style.backgroundImage=on?`url("${selectedBg()||bgFor()}")`:''}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)applyBg()});

function render(){applyBg();const [name='',id]=location.hash.slice(2).split('/');
 $('#view').innerHTML=(views[name]||views[''])(id);
 $('#nav').innerHTML=[['','⌂','Start'],['habits','✓','Habits'],['ampel','<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="4"/><circle cx="12" cy="7" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="12" cy="17" r="1.800"/></svg>','Ampel'],['themes','◎','Themen'],['mood','◔','Energie'],['more','⋯','Mehr']].map(([k,i,l])=>`<a href="#/${k}" class="${({theme:'themes',verlauf:'ampel',care:'more',gallery:'more',design:'more',mantras:'more',week:'more'}[name]||name)===k?'on':''}"><span>${i}</span>${l}</a>`).join('');
 const imp=$('#imp');if(imp)imp.onchange=importData;
 const bgt=$('#bgt');if(bgt)bgt.onchange=()=>{try{localStorage.setItem(BG_KEY,bgt.checked?'on':'off')}catch{}applyBg()};
 for(const mode of ['light','dark']){const slider=$(`#overlay-${mode}`);if(slider){slider.oninput=()=>{applyOverlay(mode,+slider.value);$(`#overlay-${mode}-value`).textContent=`${slider.value} %`};
  slider.onchange=()=>{try{localStorage.setItem(OVERLAY_KEY+mode,slider.value)}catch{alert('Die Overlay-Einstellung konnte nicht gespeichert werden.')}}}}}

const actions={
 theme:id=>editTheme(id),habit:id=>editHabit(id),mantra:id=>editMantra(id),energy:(id,kind)=>energySheet(id,kind),reminder:editReminder,
 manage:()=>{manageOpen=!manageOpen},edit:()=>{habitEdit=!habitEdit},view:(_,v)=>{habitView=v;weekOffset=0},week:(_,v)=>{weekOffset=+v?Math.min(0,weekOffset+Number(v)):0},
 point:id=>editPoint(id),
 calendar:()=>{calMonth=new Date(cur()+'T12:00');calMonth.setDate(1);calendar()},today:()=>{sel=null},
 status:(id,v)=>{S.themes.find(t=>t.id===id).status=v},delNote:(id,i)=>{if(confirm('Diesen Gedanken löschen?'))S.themes.find(t=>t.id===id).notes.splice(+i,1)},
 cell:(id,d)=>{const l=S.log[d]??={};l[id]?delete l[id]:l[id]='normal'},
 addCat:()=>{const name=prompt('Name der Kategorie')?.trim();if(name)S.cats.push({id:uid(),name})},
 renCat:id=>{const c=S.cats.find(c=>c.id===id),name=prompt('Neuer Name',c.name)?.trim();if(name)c.name=name},
 delCat:id=>{if(confirm('Kategorie löschen? Die Gewohnheiten bleiben erhalten.'))remove('cats',id)},
 upCat:id=>{const i=S.cats.findIndex(c=>c.id===id);if(i>0)[S.cats[i-1],S.cats[i]]=[S.cats[i],S.cats[i-1]]},
 filter:id=>{const f=chartIds();S.filter=f.includes(id)?f.filter(x=>x!==id):[...f,id]},range:(_,v)=>{range=v},
 move:(id,step)=>{const i=S.ampel.findIndex(p=>p.id===id),j=i+Number(step);if(i>=0&&S.ampel[j])[S.ampel[i],S.ampel[j]]=[S.ampel[j],S.ampel[i]]},
 tick:id=>{const l=S.log[cur()]??={};l[id]?delete l[id]:l[id]='normal'},
 home:(id,list)=>{const x=S[list].find(x=>x.id===id);x.home=x.home===false},
 pause:(id,list)=>{const x=S[list].find(x=>x.id===id);x.paused=!x.paused},
 score:(k,v)=>{const c=S.checkins[cur()]??={};c[k]=c[k]==v?null:+v},
 newMantra:()=>{const old=day().mantra;let m;for(let i=0;i<9;i++){m=pick();if(m?.id!==old)break}day().mantra=m?.id},
 need:(_,v)=>{const d=day();d.needs??=[];d.needs=d.needs.includes(v)?d.needs.filter(x=>x!==v):[...d.needs,v]},
 fav:id=>{const m=S.mantras.find(x=>x.id===id);m.fav=!m.fav},
 note:id=>{const text=$('#note').value.trim();if(text)(S.themes.find(t=>t.id===id).notes??=[]).push({id:uid(),at:Date.now(),date:iso(),text})},
 addCare:()=>{const text=prompt('Was tut dir gut?')?.trim();if(text)S.selfcare.push({id:uid(),text})},
 delCare:id=>{if(confirm('Löschen?'))remove('selfcare',id)},
 selectBg:id=>{const image=BILDER[Number(id)];if(!image)return alert('Dieses Hintergrundbild gibt es nicht mehr.');
  try{localStorage.setItem(BG_SELECTION_KEY,JSON.stringify({date:iso(),image}));localStorage.setItem(BG_KEY,'on')}
  catch{alert('Das Hintergrundbild konnte nicht gespeichert werden.');return}render()},
 
 breathe:()=>{const d=$('#dlg');d.innerHTML='<div style="text-align:center"><div class="breath"></div><p>Wenn der Kreis wächst, atme ein.<br>Wenn er schrumpft, atme aus.</p><button id="x">Fertig</button></div>';d.querySelector('#x').onclick=()=>d.close();d.showModal()},
 export:()=>{const {push,meta,...data}=S,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=`lebenskompass-${iso()}.json`;a.click()},
 login:loginForm,register:registerForm,syncNow:()=>Sync.now().then(render),logout:()=>{if(confirm('Abmelden? Deine Einträge bleiben auf diesem Gerät.'))Sync.logout().then(render)},
 push:togglePush,test:()=>api('test').then(()=>alert('Gesendet.')).catch(e=>alert(e.message))
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const {act,id,v}=el.dataset;
 if(['theme','habit','calendar','mantra','energy','reminder','point','breathe','export','push','test','login','register','syncNow','logout','selectBg'].includes(act))return actions[act](id,v);
 actions[act](id,v);save();render();if(act==='pause')syncPush()});
document.addEventListener('input',e=>{const f=e.target.dataset.field;if(!f)return;const v=e.target.value;
 if(f==='intention'||f==='evening')day()[f]=v;
 else if(f==='checkin')(S.checkins[cur()]??={}).note=v;
 else if(f==='value'){const t=S.themes.find(t=>t.id===e.target.dataset.id);t.value=+v;($('#val')||e.target.nextElementSibling).textContent=v}
 else if(f==='review')(S.reviews[iso(monday())]??={})[e.target.dataset.id]=v;
 else if(f==='neutral')S.push.neutral=e.target.checked;
 save();if(f==='neutral')syncPush()});
document.addEventListener('change',e=>{const k=e.target.dataset.date;if(!k||!e.target.value)return;
 if(range!=='custom'){const d=lastDays(+range);from=d[0];to=d.at(-1);range='custom'}
 k==='from'?from=e.target.value:to=e.target.value;render()});
async function importData(e){try{const d=JSON.parse(await e.target.files[0].text());
 if(d.v!==1||!Array.isArray(d.habits)||!Array.isArray(d.themes))throw 0;
 const ids=[d.themes,d.habits,d.mantras,d.activities,d.selfcare,d.events,d.reminders,d.ampel||[],d.cats||[],d.energy||[]].flat().map(x=>x?.id);
 if(!ids.every(i=>/^[\w-]+$/.test(i)))throw 0;
 if(!confirm(Sync.connected()?'Aktuelle Daten ersetzen? Das gilt dann auch für deine anderen verbundenen Geräte.':'Aktuelle Daten auf diesem Gerät ersetzen?'))return;
 S=Object.assign(initial(),d,{push:S.push,meta:S.meta});restoring=true;addPoints();save();restoring=false;render();syncPush()}catch{alert('Diese Datei ist keine gültige Sicherung.')}}

/* ---------- Push ---------- */
const supported=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
function pushStatus(){if(!PUSH_URL)return 'Der Erinnerungsserver ist noch nicht eingerichtet.';
 if(!supported())return 'Auf dem iPhone: zuerst in Safari „Zum Home-Bildschirm“ wählen und die App von dort öffnen.';
 return S.push.on?'Auf diesem Gerät aktiv.':'Auf diesem Gerät noch nicht aktiv.'}
async function api(action,extra={}){const r=await fetch(PUSH_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,deviceId:S.push.deviceId,secret:S.push.secret,...extra})});
 if(!r.ok)throw new Error('Server nicht erreichbar ('+r.status+')');return r.json()}
function schedule(){const list=S.reminders.filter(r=>r.on).map(r=>({id:r.id,title:r.title,body:r.body,url:r.url,time:r.time,days:(r.days||[]).map(Number)}));
 for(const h of S.habits)if(h.remind&&h.time&&!h.paused)list.push({id:h.id,title:S.push.neutral?'Kleine Erinnerung':h.name,body:S.push.neutral?'Wenn es gerade passt.':'Wenn es gerade passt.',url:'#/habits',time:h.time,days:(h.days||[]).map(Number)});
 return list}
async function sync(){const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(!sub)throw new Error('Kein Push-Abo vorhanden');
 await api('sync',{subscription:sub.toJSON(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,reminders:schedule()})}
function syncPush(){if(S.push.on&&PUSH_URL&&supported())sync().catch(e=>console.warn(e))}
async function togglePush(){try{
 if(!PUSH_URL||!supported())return alert(pushStatus());
 const reg=await navigator.serviceWorker.ready;
 if(S.push.on){await api('delete');await (await reg.pushManager.getSubscription())?.unsubscribe();S.push.on=false}
 else{if(await Notification.requestPermission()!=='granted')return alert('Mitteilungen sind nicht erlaubt.');
  const {publicKey}=await api('key');
  const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await sync();S.push.on=true}
 save();render()}catch(e){alert(e.message)}}

addEventListener('hashchange',()=>{if(!['','ampel'].includes(location.hash.slice(2)))sel=null;if($('#dlg').open)$('#dlg').close();render();scrollTo(0,0)});
// Neuer Tag, während die App im Hintergrund war
let shown=iso();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&shown!==iso()){shown=iso();save();render()}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').then(syncPush);
navigator.storage?.persist?.();
render();
Sync.start();
