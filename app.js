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
 days:{},reviews:{},
 reminders:[['morgen','Guten Morgen','Womit möchtest du in den Tag gehen?','08:00','#/'],['pause','Kurze Pause','Magst du einmal durchatmen?','13:00','#/care'],['abend','Abendreflexion','Wie war dein Tag?','20:30','#/care'],['impuls','Dein Impuls','Ein Gedanke wartet auf dich.','11:00','#/']].map(([id,title,body,time,url])=>({id,title,body,time,url,on:false,days:[0,1,2,3,4,5,6]})),
 push:{deviceId:uid(),secret:uid()+uid(),on:false,neutral:true}}}

let S;
try{S=Object.assign(initial(),JSON.parse(localStorage.getItem(KEY))||{})}catch{S=initial()}
// Einmalig: zwei weitere Ampelpunkte ergänzen (bleiben gelöscht, wenn man sie entfernt)
function addPoints(){if(S.addedPoints)return;
 for(const [id,name,icon] of [['selfcare','Hast du etwas Schönes für dich gemacht?','lotus'],['social','Hast du deine sozialen Kontakte gepflegt?','people']]){
  const x=S.ampel.find(p=>p.name.toLowerCase()===name.toLowerCase());
  if(x)x.icon=icon;else S.ampel.push({id,name,icon,home:true,paused:false})}
 S.addedPoints=true}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{alert('Speichern fehlgeschlagen. Ist der Speicher voll oder privates Surfen aktiv?')}}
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
function archive(list,id){const x=S[list].find(x=>x.id===id);if(x)S.archive[id]={name:x.name,list,deleted:iso()};remove(list,id)}
const themeOpts=()=>S.themes.map(t=>[t.id,t.title]);

function editTheme(id){const t=S.themes.find(x=>x.id===id)||{status:'aktiv'};
 form('Lebensthema',[{k:'title',l:'Titel',req:1},{k:'desc',l:'Beschreibung',t:'area'},{k:'why',l:'Warum ist mir das wichtig?',t:'area'},
  {k:'status',l:'Status',t:'select',o:[['aktiv','Aktiv'],['pausiert','Pausiert'],['abgeschlossen','Abgeschlossen']]},{k:'horizon',l:'Zeitlicher Horizont (freiwillig)'},
  {k:'mantras',l:'Passende Mantras',t:'multi',o:S.mantras.map(m=>[m.id,m.text])}],t,
  d=>upsert('themes',id,{notes:t.notes||[],...d}),
  id&&(()=>{remove('themes',id);S.habits.forEach(h=>{if(h.theme===id)h.theme=''});location.hash='#/themes'}))}
function editHabit(id,theme){const h=S.habits.find(x=>x.id===id)||{type:'fest',days:['0','1','2','3','4','5','6'],theme};
 form('Gewohnheit',[{k:'name',l:'Name',req:1},{k:'normal',l:'Normale Variante (z. B. 15 Minuten)'},{k:'small',l:'Kleine Variante (z. B. 2 Minuten)'},
  {k:'type',l:'Art',t:'select',o:[['fest','Fest (an bestimmten Tagen)'],['flexibel','Flexibel'],['situativ','Situativ']]},
  {k:'days',l:'Tage (bei festen Gewohnheiten und Erinnerungen)',t:'multi',o:DAYS},{k:'freq',l:'Häufigkeit, falls flexibel (z. B. 3× pro Woche)'},
  {k:'situation',l:'Situation (z. B. bei Stress)'},{k:'time',l:'Uhrzeit bzw. Beginn des Zeitfensters',t:'time'},{k:'until',l:'Ende des Zeitfensters',t:'time'},
  {k:'remind',l:'Erinnern (zur Uhrzeit oben)',t:'check'},{k:'theme',l:'Lebensthema',t:'select',o:[['','–'],...themeOpts()]},{k:'home',l:'Auf der Startseite anzeigen',t:'check',def:true},{k:'paused',l:'Pausiert',t:'check'}],h,
  d=>upsert('habits',id,d),id&&(()=>archive('habits',id)))}
function editPoint(id){const p=S.ampel.find(x=>x.id===id)||{icon:'star'};
 form('Punkt der Achtsamkeitsampel',[{k:'name',l:'Frage (z. B. Hatte ich Zeit für mich?)',req:1},{k:'icon',l:'Symbol',t:'select',o:ICON_NAMES},{k:'home',l:'Auf der Startseite anzeigen',t:'check',def:true},{k:'paused',l:'Pausiert',t:'check'}],p,
  d=>upsert('ampel',id,d),id&&(()=>archive('ampel',id)))}
function editMantra(id){const m=S.mantras.find(x=>x.id===id)||{cat:CATS[0]};
 form('Mantra',[{k:'text',l:'Text',t:'area'},{k:'cat',l:'Kategorie',t:'select',o:CATS.map(c=>[c,c])},{k:'fav',l:'Favorit',t:'check'},{k:'off',l:'Nicht zufällig anzeigen',t:'check'}],m,
  d=>{if(d.text)upsert('mantras',id,{own:!id||m.own,...d})},id&&(()=>remove('mantras',id)))}
function editActivity(id){const a=S.activities.find(x=>x.id===id)||{kind:'gibt'};
 form('Aktivität',[{k:'name',l:'Name',req:1},{k:'cat',l:'Kategorie'},{k:'kind',l:'Wirkung',t:'select',o:[['gibt','Gibt Energie'],['raubt','Raubt Energie']]}],a,
  d=>upsert('activities',id,d),id&&(()=>remove('activities',id)))}
function addEvent(){form('Moment festhalten',[{k:'act',l:'Aktivität',t:'select',o:[['','– nur Notiz –'],...S.activities.map(a=>[a.id,`${a.kind==='gibt'?'＋':'－'} ${a.name}`])]},{k:'energy',l:'Energie (freiwillig)',t:'rate'},{k:'mood',l:'Stimmung (freiwillig)',t:'rate'},{k:'note',l:'Notiz',t:'area'}],{},
 d=>{const a=S.activities.find(x=>x.id===d.act);S.events.push({id:uid(),date:iso(),at:new Date().toTimeString().slice(0,5),name:a?.name||'',kind:a?.kind||'',...d})})}
function editReminder(id){const r=S.reminders.find(x=>x.id===id);
 form(r.title,[{k:'on',l:'Aktiv',t:'check'},{k:'time',l:'Uhrzeit',t:'time',req:1},{k:'days',l:'Tage',t:'multi',o:DAYS}],r,d=>Object.assign(r,d))}

/* ---------- Ansichten ---------- */
let current=null;
function pick(){const active=S.themes.filter(t=>t.status==='aktiv').flatMap(t=>t.mantras||[]);
 let pool=S.mantras.filter(m=>!m.off);pool=pool.flatMap(m=>m.fav||active.includes(m.id)?[m,m]:[m]);
 return pool[Math.floor(Math.random()*pool.length)]}
function todayMantra(){const d=day();let m=S.mantras.find(x=>x.id===d.mantra&&!x.off);if(!m){m=pick();d.mantra=m?.id;save()}return m}
const weekCount=id=>{let n=0;for(let i=0;i<7;i++)if(S.log[iso(addDays(monday(),i))]?.[id])n++;return n};
function habitRow(h,manage){const v=S.log[iso()]?.[h.id];
 const info=[h.type==='situativ'?h.situation:h.type==='flexibel'?h.freq:'',h.time&&(h.time+(h.until?'–'+h.until:'')),weekCount(h.id)?`${weekCount(h.id)}× diese Woche`:'',h.paused?'pausiert':''].filter(Boolean).join(' · ');
 return `<div class="habit"><div class="item">${h.paused?'':`<button class="check ${v?'on':''}" data-act="tick" data-id="${h.id}" role="checkbox" aria-checked="${!!v}" aria-label="${esc(h.name)} erledigt">${v?'✓':''}</button>`}<div class="grow">${esc(h.name)}<div class="muted">${esc(info)}</div></div>${h.small&&!h.paused?`<button class="${v==='klein'?'on':''}" data-act="log" data-id="${h.id}" data-v="klein" title="${esc(h.small)}">Klein</button>`:''}${manage===true?`<button class="star" data-act="home" data-id="${h.id}" data-v="habits" aria-pressed="${h.home!==false}" aria-label="${esc(h.name)} auf der Startseite">${h.home!==false?'★':'☆'}</button>`:''}</div>${manage===true&&habitEdit?`<div class="row ctrl"><button data-act="pause" data-id="${h.id}" data-v="habits">${h.paused?'Aktivieren':'Pausieren'}</button><button data-act="habit" data-id="${h.id}">Bearbeiten</button></div>`:''}</div>`}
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
function checkinCard(){const c=S.checkins[iso()]||{};return `<div class="card"><h2>Check-in</h2>${homePoints().map(p=>rating(p,c[p.id])).join('')||'<p class="muted">Markiere in der Achtsamkeitsampel Punkte für die Startseite.</p>'}<label>Notiz (freiwillig)</label><textarea rows="2" data-field="checkin">${esc(c.note)}</textarea></div>`}
// Verwaltungszeile: bearbeiten, für Startseite markieren, pausieren
const controls=(kind,x)=>`<div class="row ctrl"><button class="${x.home!==false?'on':''}" data-act="home" data-id="${x.id}" data-v="${kind}" aria-pressed="${x.home!==false}">${x.home!==false?'★':'☆'} Startseite</button><button data-act="pause" data-id="${x.id}" data-v="${kind}">${x.paused?'Aktivieren':'Pausieren'}</button><button data-act="${kind==='habits'?'habit':'point'}" data-id="${x.id}">Bearbeiten</button></div>`;

let manageOpen=false,habitEdit=false,habitView='list',weekOffset=0;
// Wochenübersicht: aktive Gewohnheiten und alles, was in der Woche abgehakt wurde (auch Gelöschtes)
function habitWeek(){const start=addDays(monday(),7*weekOffset),dates=[0,1,2,3,4,5,6].map(i=>iso(addDays(start,i))),today=iso();
 const done=id=>dates.some(d=>S.log[d]?.[id]);
 const rows=S.habits.filter(h=>!h.paused||done(h.id)).map(h=>({id:h.id,name:h.name}));
 for(const id of new Set(dates.flatMap(d=>Object.keys(S.log[d]||{}))))if(!S.habits.some(h=>h.id===id))rows.push({id,name:(S.archive[id]?.name||'Entfernt')+' (gelöscht)'});
 return `<div class="card"><div class="weeknav"><button data-act="week" data-v="-1" aria-label="Vorherige Woche">‹</button><strong>${nice(dates[0])} – ${nice(dates[6])} ${dates[6].slice(0,4)}</strong><button data-act="week" data-v="1" aria-label="Nächste Woche" ${weekOffset<0?'':'disabled'}>›</button></div>
 ${rows.length?`<table class="cal"><thead><tr><th></th>${dates.map((d,i)=>`<th class="${d===today?'today':''}">${DAYS[i][1]}<br>${+d.slice(8)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${esc(r.name)}</th>${dates.map(d=>{const v=S.log[d]?.[r.id];return `<td><span class="dot ${v||''}" role="img" aria-label="${DAYS[dates.indexOf(d)][1]}: ${v==='klein'?'kleine Variante':v?'erledigt':'offen'}"></span></td>`}).join('')}</tr>`).join('')}</tbody></table><p class="muted">■ erledigt · ◧ kleine Variante</p>`:'<p class="muted">Noch keine Gewohnheiten.</p>'}
 ${weekOffset?'<button data-act="week" data-v="0">Zur aktuellen Woche</button>':''}</div>`}
const views={
 '':()=>{const m=todayMantra(),hs=S.habits.filter(h=>!h.paused&&h.home!==false),th=S.themes.filter(t=>t.status==='aktiv').slice(0,3);
  return `<p class="muted">${new Date().toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'})}</p><h1>Schön, dass du da bist.</h1>
  <div class="card"><div class="muted">Impuls für heute</div><p class="mantra">${esc(m?.text||'Füge dein erstes Mantra hinzu.')}</p><button data-act="newMantra">Anderer Impuls</button></div>
  <div class="card"><h2>Gute Gewohnheiten</h2>${hs.map(h=>habitRow(h)).join('')||'<p class="muted">Markiere im Habit-Tracker Gewohnheiten für die Startseite.</p>'}<a class="btn" href="#/habits">Habit-Tracker</a></div>
  ${checkinCard()}
  <div class="card"><h2>Aktuelle Lebensthemen</h2>${th.map(t=>`<div class="item"><a href="#/theme/${t.id}">${esc(t.title)}</a></div>`).join('')||'<p class="muted">Was beschäftigt dich gerade?</p>'}<a class="btn" href="#/themes">Alle Themen</a></div>
  <div class="row"><a class="btn" href="#/care">Eine Pause nehmen</a><a class="btn" href="#/week">Wochenrückblick</a></div>`},
 themes:()=>`<h1>Lebensthemen</h1>${['aktiv','pausiert','abgeschlossen'].map(s=>{const l=S.themes.filter(t=>t.status===s);return l.length?`<div class="card"><h2>${s[0].toUpperCase()+s.slice(1)}</h2>${l.map(t=>`<div class="item"><a href="#/theme/${t.id}">${esc(t.title)}</a></div>`).join('')}</div>`:''}).join('')}
  ${S.themes.length?'':'<p class="muted">Zum Beispiel: „Mehr Zeit für mich selbst“.</p>'}<button class="primary" data-act="theme">Neues Thema</button>`,
 theme:id=>{const t=S.themes.find(x=>x.id===id);if(!t)return views.themes();const ms=S.mantras.filter(m=>(t.mantras||[]).includes(m.id)),hs=S.habits.filter(h=>h.theme===id);
  return `<a href="#/themes">‹ Themen</a><h1>${esc(t.title)}</h1><div class="card"><p>${esc(t.desc)}</p>${t.why?`<div class="muted">Warum</div><p>${esc(t.why)}</p>`:''}<p class="muted">${esc([t.status,t.horizon].filter(Boolean).join(' · '))}</p><button data-act="theme" data-id="${id}">Bearbeiten</button></div>
  <div class="card"><h2>Gewohnheiten</h2>${hs.map(h=>habitRow(h)).join('')}<button data-act="habitFor" data-id="${id}">Hinzufügen</button></div>
  ${ms.length?`<div class="card"><h2>Mantras</h2>${ms.map(m=>`<p class="mantra">${esc(m.text)}</p>`).join('')}</div>`:''}
  <div class="card"><h2>Gedanken und Erkenntnisse</h2><textarea id="note" rows="2"></textarea><button data-act="note" data-id="${id}">Festhalten</button>${(t.notes||[]).slice().reverse().map(n=>`<div class="item"><div>${esc(n.text)}<div class="muted">${nice(n.date)}</div></div></div>`).join('')}</div>`},
 habits:()=>{const head=`<h1>Habit-Tracker</h1><div class="seg">${[['list','Heute'],['week','Woche']].map(([k,l])=>`<button class="${habitView===k?'on':''}" data-act="view" data-v="${k}" aria-pressed="${habitView===k}">${l}</button>`).join('')}</div>`;
  if(habitView==='week')return head+habitWeek();
  return head+`${[['fest','Feste'],['flexibel','Flexible'],['situativ','Situative']].map(([k,l])=>{const a=S.habits.filter(h=>h.type===k);return a.length?`<div class="card"><h2>${l}</h2>${a.map(h=>habitRow(h,true)).join('')}</div>`:''}).join('')}
  <div class="row"><button class="primary" data-act="habit">Neue Gewohnheit</button>${S.habits.length?`<button data-act="edit" aria-pressed="${habitEdit}">${habitEdit?'Fertig':'Bearbeiten'}</button>`:''}</div>
  <p class="muted">★ = auf der Startseite. Ausgelassene Tage sind völlig in Ordnung.</p>`},
 ampel:()=>{const c=S.checkins[iso()]||{},act=S.ampel.filter(p=>!p.paused);return `<h1>Achtsamkeitsampel</h1>
  <div class="card"><h2>Check-in</h2>${act.map(p=>rating(p,c[p.id])).join('')||'<p class="muted">Noch keine aktiven Punkte.</p>'}<label>Notiz (freiwillig)</label><textarea rows="2" data-field="checkin">${esc(c.note)}</textarea></div>
  <button data-act="manage" aria-expanded="${manageOpen}">${manageOpen?'Verwalten schließen':'Punkte verwalten'}</button><p></p>
  ${manageOpen?`<div class="card"><h2>Meine Punkte</h2>${S.ampel.map((p,i)=>`<div class="habit"><div class="item"><div class="grow">${esc(p.name)}${p.paused?'<div class="muted">pausiert</div>':''}</div><button data-act="move" data-id="${p.id}" data-v="-1" aria-label="${esc(p.name)} nach oben" ${i?'':'disabled'}>↑</button><button data-act="move" data-id="${p.id}" data-v="1" aria-label="${esc(p.name)} nach unten" ${i<S.ampel.length-1?'':'disabled'}>↓</button></div>${controls('ampel',p)}</div>`).join('')}<p class="muted">★ = im Check-in auf der Startseite. Mit ↑ ↓ änderst du die Reihenfolge. Löschen kannst du unter „Bearbeiten“.</p><button class="primary" data-act="point">Neuer Punkt</button></div>`:''}`},
 care:()=>{const d=day();return `<h1>Zeit für dich</h1>
  <div class="card"><h2>Bewusste Pause</h2><p>${esc(IMPULSE[Math.floor(Math.random()*IMPULSE.length)])}</p><button class="primary" data-act="breathe">Gemeinsam atmen</button></div>
  <div class="card"><h2>Was brauche ich gerade?</h2><div class="row">${['Ruhe','Bewegung','Nähe','Essen oder Trinken','Frische Luft','Abgrenzung','Freude'].map(n=>`<button class="${(d.needs||[]).includes(n)?'on':''}" data-act="need" data-v="${n}">${n}</button>`).join('')}</div></div>
  <div class="card"><h2>Abendreflexion</h2><textarea rows="3" data-field="evening" placeholder="Was nehme ich aus diesem Tag mit?">${esc(d.evening)}</textarea></div>
  <div class="card"><h2>Meine Selbstfürsorge-Ideen</h2>${S.selfcare.map(x=>`<div class="item"><div>${esc(x.text)}</div><button data-act="delCare" data-id="${x.id}" aria-label="löschen">✕</button></div>`).join('')}<button data-act="addCare">Hinzufügen</button></div>`},
 mood:()=>{const dates=[...Array(14)].map((_,i)=>iso(addDays(new Date(),i-13)));
  const line=(k,color,dash)=>{const p=dates.map((d,i)=>{const v=S.checkins[d]?.[k];return v?[20+i*23,110-v*20]:null}).filter(Boolean);return `<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-dasharray="${dash}" points="${p.join(' ')}"/>${p.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.5" fill="${color}"/>`).join('')}`};
  return `<h1>Energie & Stimmung</h1>${checkinCard()}<div class="card"><h2>Letzte 14 Tage</h2><svg viewBox="0 0 340 120" role="img" aria-label="Verlauf">${[1,2,3,4,5].map(n=>`<line x1="14" x2="325" y1="${110-n*20}" y2="${110-n*20}" stroke="var(--line)"/>`).join('')}${line('energy','var(--acc)','')}${line('mood','#b5653f','5 4')}</svg><div class="muted">━ Energie · <span style="color:#b5653f">┅ Stimmung</span></div></div>
  <div class="card"><h2>Momente</h2><button class="primary" data-act="event">Moment festhalten</button>${S.events.slice(-20).reverse().map(e=>`<div class="item"><div>${e.kind?(e.kind==='gibt'?'＋ ':'－ '):''}${esc(e.name||'Notiz')}<div class="muted">${nice(e.date)} ${esc(e.at)}${e.energy?' · Energie '+dots(+e.energy):''}${e.mood?' · Stimmung '+dots(+e.mood):''} ${esc(e.note)}</div></div><button data-act="delEvent" data-id="${e.id}" aria-label="löschen">✕</button></div>`).join('')}</div>
  <div class="card"><h2>Meine Aktivitäten</h2>${S.activities.map(a=>`<div class="item" data-act="activity" data-id="${a.id}"><div>${a.kind==='gibt'?'＋':'－'} ${esc(a.name)}<div class="muted">${esc(a.cat)}</div></div></div>`).join('')}<button data-act="activity">Hinzufügen</button></div>`},
 week:()=>{const from=iso(monday()),to=iso(addDays(monday(),6)),r=S.reviews[from]||{};
  const cs=Object.entries(S.checkins).filter(([d])=>d>=from&&d<=to).map(x=>x[1]);
  const avg=k=>{const v=cs.map(c=>+c[k]).filter(Boolean);return v.length?dots(v.reduce((a,b)=>a+b)/v.length):'–'};
  const top=kind=>{const c={};S.events.filter(e=>e.date>=from&&e.date<=to&&e.kind===kind).forEach(e=>c[e.name]=(c[e.name]||0)+1);return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,k])=>`${esc(n)} (${k}×)`).join(', ')||'–'};
  const q=[['good','Was hat mir diese Woche gutgetan?'],['drain','Was hat mir Energie geraubt?'],['proud','Worauf bin ich stolz?'],['next','Was möchte ich nächste Woche anders oder bewusster machen?']];
  const old=Object.keys(S.reviews).filter(k=>k!==from).sort().reverse();
  return `<h1>Wochenrückblick</h1><p class="muted">${nice(from)} – ${nice(to)} · freiwillig, so viel du magst</p><div class="card"><h2>Deine Woche</h2><p>Energie im Schnitt ${avg('energy')}<br>Stimmung im Schnitt ${avg('mood')}</p><p class="muted">Gab Energie: ${top('gibt')}<br>Raubte Energie: ${top('raubt')}</p><a href="#/mood">Verlauf ansehen</a></div>
  <div class="card">${q.map(([k,l])=>`<label>${l}</label><textarea rows="3" data-field="review" data-id="${k}">${esc(r[k])}</textarea>`).join('')}</div>
  ${old.map(k=>`<details class="card"><summary>Woche ab ${nice(k)}</summary>${q.map(([f,l])=>S.reviews[k][f]?`<div class="muted">${l}</div><p>${esc(S.reviews[k][f])}</p>`:'').join('')}</details>`).join('')}`},
 more:()=>`<h1>Mehr</h1><div class="card"><div class="item"><a href="#/themes">Lebensthemen</a></div><div class="item"><a href="#/care">Pause und Selbstfürsorge</a></div><div class="item"><a href="#/mantras">Mantras und Impulse</a></div><div class="item"><a href="#/week">Wochenrückblick</a></div></div>
  <div class="card"><h2>Erinnerungen</h2><p class="muted">${pushStatus()}</p><button class="primary" data-act="push">${S.push.on?'Auf diesem Gerät ausschalten':'Auf diesem Gerät aktivieren'}</button>
  ${S.reminders.map(r=>`<div class="item" data-act="reminder" data-id="${r.id}"><div>${r.title}<div class="muted">${r.on?esc(r.time)+' Uhr':'aus'}</div></div><span>›</span></div>`).join('')}
  <label class="row"><input type="checkbox" data-field="neutral" ${S.push.neutral?'checked':''}> Neutrale Texte (keine Namen von Gewohnheiten an den Server)</label>
  ${S.push.on?'<button data-act="test">Testnachricht senden</button>':''}<p class="muted">Gewohnheiten erinnerst du direkt in der jeweiligen Gewohnheit.</p></div>
  <div class="card"><h2>Meine Daten</h2><p class="muted">Alles liegt nur auf diesem Gerät. Sichere es ab und zu als Datei. So überträgst du es auch zwischen iPhone und Mac.</p><div class="row"><button data-act="export">Sichern</button><label class="btn">Wiederherstellen<input type="file" accept=".json" id="imp" hidden></label></div></div>`,
 mantras:()=>`<a href="#/more">‹ Mehr</a><h1>Mantras</h1><button class="primary" data-act="mantra">Eigenes hinzufügen</button><p></p>${CATS.map(c=>`<div class="card"><h2>${c}</h2>${S.mantras.filter(m=>m.cat===c).map(m=>`<div class="item"><div data-act="mantra" data-id="${m.id}">${esc(m.text)}${m.off?'<div class="muted">ausgeschlossen</div>':''}</div><button class="${m.fav?'on':''}" data-act="fav" data-id="${m.id}" aria-label="Favorit">★</button></div>`).join('')}</div>`).join('')}`
};

function render(){const [name='',id]=location.hash.slice(2).split('/');
 $('#view').innerHTML=(views[name]||views[''])(id);
 $('#nav').innerHTML=[['','⌂','Heute'],['habits','✓','Habits'],['ampel','<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="4"/><circle cx="12" cy="7" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="12" cy="17" r="1.800"/></svg>','Ampel'],['mood','◔','Energie'],['more','⋯','Mehr']].map(([k,i,l])=>`<a href="#/${k}" class="${(['themes','theme','care','mantras','week'].includes(name)?'more':name)===k?'on':''}"><span>${i}</span>${l}</a>`).join('');
 const imp=$('#imp');if(imp)imp.onchange=importData}

const actions={
 theme:id=>editTheme(id),habit:id=>editHabit(id),habitFor:id=>editHabit(null,id),mantra:id=>editMantra(id),activity:id=>editActivity(id),event:addEvent,reminder:editReminder,
 manage:()=>{manageOpen=!manageOpen},edit:()=>{habitEdit=!habitEdit},view:(_,v)=>{habitView=v;weekOffset=0},week:(_,v)=>{weekOffset=+v?Math.min(0,weekOffset+Number(v)):0},
 point:id=>editPoint(id),
 move:(id,step)=>{const i=S.ampel.findIndex(p=>p.id===id),j=i+Number(step);if(i>=0&&S.ampel[j])[S.ampel[i],S.ampel[j]]=[S.ampel[j],S.ampel[i]]},
 tick:id=>{const l=S.log[iso()]??={};l[id]?delete l[id]:l[id]='normal'},
 home:(id,list)=>{const x=S[list].find(x=>x.id===id);x.home=x.home===false},
 pause:(id,list)=>{const x=S[list].find(x=>x.id===id);x.paused=!x.paused},
 log:(id,v)=>{const l=S.log[iso()]??={};l[id]===v?delete l[id]:l[id]=v},
 score:(k,v)=>{const c=S.checkins[iso()]??={};c[k]=c[k]==v?null:+v},
 newMantra:()=>{const old=day().mantra;let m;for(let i=0;i<9;i++){m=pick();if(m?.id!==old)break}day().mantra=m?.id},
 need:(_,v)=>{const d=day();d.needs??=[];d.needs=d.needs.includes(v)?d.needs.filter(x=>x!==v):[...d.needs,v]},
 fav:id=>{const m=S.mantras.find(x=>x.id===id);m.fav=!m.fav},
 note:id=>{const text=$('#note').value.trim();if(text)(S.themes.find(t=>t.id===id).notes??=[]).push({date:iso(),text})},
 addCare:()=>{const text=prompt('Was tut dir gut?')?.trim();if(text)S.selfcare.push({id:uid(),text})},
 delCare:id=>{if(confirm('Löschen?'))remove('selfcare',id)},delEvent:id=>{if(confirm('Löschen?'))remove('events',id)},
 breathe:()=>{const d=$('#dlg');d.innerHTML='<div style="text-align:center"><div class="breath"></div><p>Wenn der Kreis wächst, atme ein.<br>Wenn er schrumpft, atme aus.</p><button id="x">Fertig</button></div>';d.querySelector('#x').onclick=()=>d.close();d.showModal()},
 export:()=>{const {push,...data}=S,a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download=`lebenskompass-${iso()}.json`;a.click()},
 push:togglePush,test:()=>api('test').then(()=>alert('Gesendet.')).catch(e=>alert(e.message))
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const {act,id,v}=el.dataset;
 if(['theme','habit','habitFor','mantra','activity','event','reminder','point','breathe','export','push','test'].includes(act))return actions[act](id,v);
 actions[act](id,v);save();render();if(act==='pause')syncPush()});
document.addEventListener('input',e=>{const f=e.target.dataset.field;if(!f)return;const v=e.target.value;
 if(f==='intention'||f==='evening')day()[f]=v;
 else if(f==='checkin')(S.checkins[iso()]??={}).note=v;
 else if(f==='review')(S.reviews[iso(monday())]??={})[e.target.dataset.id]=v;
 else if(f==='neutral')S.push.neutral=e.target.checked;
 save();if(f==='neutral')syncPush()});
async function importData(e){try{const d=JSON.parse(await e.target.files[0].text());
 if(d.v!==1||!Array.isArray(d.habits)||!Array.isArray(d.themes))throw 0;
 const ids=[d.themes,d.habits,d.mantras,d.activities,d.selfcare,d.events,d.reminders,d.ampel||[]].flat().map(x=>x?.id);
 if(!ids.every(i=>/^[\w-]+$/.test(i)))throw 0;
 if(!confirm('Aktuelle Daten auf diesem Gerät ersetzen?'))return;
 S=Object.assign(initial(),d,{push:S.push});addPoints();save();render();syncPush()}catch{alert('Diese Datei ist keine gültige Sicherung.')}}

/* ---------- Push ---------- */
const supported=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
function pushStatus(){if(!PUSH_URL)return 'Der Erinnerungsserver ist noch nicht eingerichtet.';
 if(!supported())return 'Auf dem iPhone: zuerst in Safari „Zum Home-Bildschirm“ wählen und die App von dort öffnen.';
 return S.push.on?'Auf diesem Gerät aktiv.':'Auf diesem Gerät noch nicht aktiv.'}
async function api(action,extra={}){const r=await fetch(PUSH_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,deviceId:S.push.deviceId,secret:S.push.secret,...extra})});
 if(!r.ok)throw new Error('Server nicht erreichbar ('+r.status+')');return r.json()}
function schedule(){const list=S.reminders.filter(r=>r.on).map(r=>({id:r.id,title:r.title,body:r.body,url:r.url,time:r.time,days:(r.days||[]).map(Number)}));
 for(const h of S.habits)if(h.remind&&h.time&&!h.paused)list.push({id:h.id,title:S.push.neutral?'Kleine Erinnerung':h.name,body:S.push.neutral?'Wenn es gerade passt.':(h.small?'Auch die kleine Variante zählt.':'Wenn es gerade passt.'),url:'#/habits',time:h.time,days:(h.days||[]).map(Number)});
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

addEventListener('hashchange',()=>{render();scrollTo(0,0)});
// Neuer Tag, während die App im Hintergrund war
let shown=iso();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&shown!==iso()){shown=iso();render()}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').then(syncPush);
navigator.storage?.persist?.();
render();
