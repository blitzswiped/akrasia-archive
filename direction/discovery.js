// Derive the calendar and every route into a song from one set of takes.
const calendar=new Map(), years=[], historyKey='akrasia.ink.history.v1';
const browse={view:'discover',pair:0,month:'',group:'',year:'',routes:[],recent:[]};
let prints=[],pairs=[],homeIds=[];
function setHome(ids){homeIds=(ids||[]).filter(Boolean).slice(0,4)}
function prepareCollection(){
 calendar.clear();years.length=0;browse.pair=0;
 for(const song of library)for(const take of song.versions){
  if(!take.date)continue;
  const ym=take.date.slice(0,7);
  if(!calendar.has(ym))calendar.set(ym,{days:Array(31).fill(0),items:new Map(),count:0});
  const entry=calendar.get(ym);
  entry.count++;entry.days[Number(take.date.slice(-2))-1]++;
  if(!entry.items.has(song.id))entry.items.set(song.id,[]);
  entry.items.get(song.id).push(take)
 }
 years.push(...new Set([...calendar.keys()].map(y=>y.slice(0,4)).sort()));
 browse.year=years.at(-1);
 const existing=names=>names.map(originalName).filter(Boolean);
 refreshPrints();
 pairs=[...new Set([...existing(['a train let me down','unlock','leather from italy','homesick (negritos solo)','saving','ucla']),...library.filter(x=>x.versions.length>1).sort((a,b)=>b.versions.length-a.versions.length)])].filter(x=>x.versions.length>1);
 try{browse.recent=JSON.parse(localStorage.getItem(historyKey)||'[]').filter(r=>byId(r.id)?.versions.some(x=>takeKey(x)===String(r.n))).slice(0,6)}catch{browse.recent=[]}
}
function refreshPrints(){
 const chosen=homeIds.map(id=>library.find(item=>item.id===id||item.versions.some(v=>v.record.id===id))).filter(Boolean);
 if(chosen.length){prints=[...new Set(chosen)].slice(0,4);return}
 prints=['ucla','unlock','how much?','saving'].map(originalName).filter(Boolean);
 if(connected)prints=[...new Set([...prints,...library].filter(x=>x.cover).concat(library))].slice(0,4)
}
function heard(){
 if(!player.item)return;
 browse.recent=[{id:player.item.id,n:takeKey(player.v)},...browse.recent.filter(r=>r.id!==player.item.id)].slice(0,6);
 try{localStorage.setItem(historyKey,JSON.stringify(browse.recent))}catch{}
}
const number=n=>n.toLocaleString('en-US');
const monthName=(ym,long=false)=>new Date(ym+'-01T12:00:00').toLocaleString('en-US',{month:long?'long':'short'}).toLowerCase();
const sectionName=()=>({home:'archive',songs:'songs',era:'eras',playing:'music'})[ui.scene]||archive?.label(ui.scene)||'archive';
const signatureText=()=>'akrasia / '+sectionName();
let resolveTimer;
function resolveSection(el,next){
 const prior=el.textContent;
 if(next===prior)return;
 clearTimeout(resolveTimer);
 const width=el.offsetWidth;
 el.textContent=next;
 delete el.dataset.frame;
 if(!prior||still())return;
 // As in the original archive, settle the destination from left to right.
 // Keep a real, stable section label behind the transient glyphs.
 const glyphs='0123456789abcdefghijklmnopqrstuvwxyz._';
 const random=rng(73+next.charCodeAt(0));
 const end=el.offsetWidth;
 el.animate([{width:width+'px'},{width:end+'px'}],{duration:245,easing:'cubic-bezier(.2,.75,.2,1)'});
 let frame=0;
 function draw(){
  if(still()||++frame>=7){delete el.dataset.frame;return}
  const fixed=Math.ceil(next.length*frame/7);
  el.dataset.frame=next.slice(0,fixed)+Array.from(next.slice(fixed),()=>glyphs[Math.floor(random()*glyphs.length)]).join('');
  resolveTimer=setTimeout(draw,25)
 }
 draw()
}
function mast(){
 const root=ui.scene==='home',head=$('#mast');
 if(!$('.signature',head)){
  head.innerHTML=`<div class="signature">
  <button type="button" data-cmd="menu" class="brand" aria-haspopup="dialog"><span>akrasia <em>/</em> <span class="sectionName"></span></span>${glyph('down',16)}</button>
  ${ib('search','search songs','search','',20)}${btn('studio','leave editor','studio · on','','under')}</div>
  <nav aria-label="archive"><a class="under" href="#songs">songs ${glyph('out',16)}</a><a class="under" href="#era">eras ${glyph('out',16)}</a>${btn('search','search songs','search '+glyph('search',16),'','under')}</nav>`
 }
 if(connected){
  const eras=$('nav a:nth-child(2)',head);
  eras.href='#eras';
  const b=$('[data-cmd=studio]',head);
  b.textContent='studio';b.title='open studio';b.setAttribute('aria-label',b.title)
 }
 const brand=$('.brand',head);
 brand.setAttribute('aria-label',signatureText()+', archive menu');
 brand.title='archive menu';
 resolveSection($('.sectionName',brand),sectionName());
 $('nav',head).hidden=!root;
 $('.signature [data-cmd=search]',head).hidden=root;
 $('[data-cmd=studio]',head).hidden=!ui.admin;
}
function calendarStrip(){
 if(!years.length)return '';
 const months=[...calendar.keys()].filter(ym=>ym.startsWith(browse.year)).sort();
 const max=Math.max(1,...months.flatMap(m=>calendar.get(m).days));
 const year=years.length<2?browse.year:`<select id="year" aria-label="archive year">${years.map(y=>`<option ${browse.year===y?'selected':''}>${y}</option>`).join('')}</select>`;
 return `<div class="almanac">
 <div class="year${years.length>1?' chooseYear':''}">${year}</div>
 <div class="months" aria-label="Browse by recording month">${months.map(ym=>{
  const {days,count}=calendar.get(ym);
  const bars=days.slice(0,new Date(Number(ym.slice(0,4)),Number(ym.slice(-2)),0).getDate()).map((n,i)=>`<path stroke-opacity="${n?1:.34}" d="M${2+i*4} 43v-${n?6+34*Math.sqrt(n/max):2}"/>`).join('');
  return btn('month',monthName(ym,true)+' '+browse.year+', '+count+' recordings',`<svg viewBox="0 0 124 44" preserveAspectRatio="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${bars}</svg><span>${monthName(ym)}</span>`,ym,'month')
 }).join('')}</div></div>`
}
function scaleLabel(){return number(library.length)+' songs  /  '+number(total)+' recordings'}
function home(){
 return `<section class="portrait" aria-label="Explore the archive">
 <div class="anchors">${prints.map((s,i)=>btn('open','open '+title(s),`<i>${glyph('plus',15)}</i><span>${esc(title(s))}<small>${versions(s)}</small></span>`,s.id,'point point'+i)).join('')}</div>
 <div class="chronicle">
 <div class="legend"><h1>angel’s music archive</h1><span class="micro" id="measure">${scaleLabel()}</span></div>
 ${calendarStrip()}</div></section>`
}
function navigateCollection(view='discover',month=''){
 browse.month=month;browse.view=view;browse.group='';ui.limit=32;ui.filter='all';ui.search='';ui.order=view==='index'?'name':'recent';
 visit('songs');window.scrollTo(0,0)
}
function criteria(){
 const input=ui.search.trim().toLowerCase();
 const take=input.match(/(?:^|\s)(?:v(?:ersion)?\s*|#)(\d+)(?=\s|$)/);
 const terms=(take?input.replace(take[0],' '):input).trim().split(/\s+/);
 return {terms,rev:take?Number(take[1]):null}
}
function matchesFor(item,rev=criteria().rev){
 const all=browse.month?calendar.get(browse.month)?.items.get(item.id)||[]:item.versions;
 return rev===null?all:all.filter(v=>v.n===rev)
}
function filtered(){
 const {terms,rev}=criteria();
 const found=library.filter(item=>{
  const takes=matchesFor(item,rev);if(!takes.length)return false;
  if(ui.filter==='art'&&!skin(item).cover||ui.filter==='takes'&&item.versions.length<2||ui.filter==='early'&&!eraItems.includes(item))return false;
  const info=[item.name,title(item),proof(item).credits??item.credits,proof(item).context||'',item.search||'',...dateRange(item)].join(' ').toLowerCase();
  return terms.every(w=>info.includes(w)||takes.some(v=>v.date.includes(w)))
 });
 const name=x=>title(x).toLowerCase();
 const prioritize=x=>terms[0]?(name(x)===terms.join(' ')?0:name(x).startsWith(terms[0])?1:2):0;
 return found.sort((a,b)=>{
  const order=prioritize(a)-prioritize(b);if(order)return order;
  if(ui.order==='name')return name(a).localeCompare(name(b));
  const x=matchesFor(a,rev),y=matchesFor(b,rev);
  if(ui.order==='takes')return y.length-x.length;
  if(ui.order==='first')return x.at(-1).date.localeCompare(y.at(-1).date);
  return y[0].date.localeCompare(x[0].date)||title(a).localeCompare(title(b))
 })
}
const chosenPair=()=>pairs[browse.pair];
function pairView(){
 const item=chosenPair(),early=item.versions.at(-1),last=newest(item);
 const choice=(v,caption)=>btn('sample','play '+caption+' of '+title(item),`<i>${glyph('play',16)}</i><span>${caption}<small>${esc(takeName(v))} · ${when(v.date)}</small></span>`,item.id+':'+takeKey(v),'choice');
 return `<section class="compare" aria-label="Compare the first and latest recordings">
 <div class="pairArt">${btn('open','open '+title(item),cover(item),item.id)}</div>
 <div class="pairCopy">
 <div class="spread">${micro('first & latest')}<div class="pairArrows">${ib('pairPrev','previous comparison','left')}${ib('pairNext','next comparison','right')}</div></div>
 <h2>${esc(title(item))}</h2>
 <div class="compareTakes">${choice(early,'first take')}${choice(last,'latest take')}</div>
 ${btn('takes','choose a version',versions(item)+' '+glyph('down',15),item.id,'under')}
 </div></section>`
}
const splitKey=key=>{const [id,n]=key.split(':');const item=byId(id);return [item,item.versions.find(t=>takeKey(t)===n)]};
function line(item,i,version){
 const set=matchesFor(item);
 const exact=version||((browse.month||criteria().rev!==null)?set[0]:null);
 const v=exact||selected(item),key=exact?item.id+':'+takeKey(v):item.id;
 const n=browse.month?set.length+' '+monthName(browse.month)+' '+(set.length===1?'take':'takes'):versions(item);
 const sub=(exact?esc(takeName(v))+' · ':'')+when(v.date)+(held(v)?' · unavailable':'');
 return `<article class="row ${player.item===item?'active':''}" data-item="${item.id}">
 <small>${pad(i+1)}</small>${cover(item)}
 ${btn(exact?'inspect':'open',title(item)+(exact?' '+takeName(v):''),`<strong>${esc(title(item))}</strong><span>${sub}<span class="mobileCount"> · ${browse.month?set.length+(set.length===1?' take':' takes'):n}</span></span>`,key,'rowTitle')}
 ${btn(browse.month?'monthVersions':'takes',n,n+glyph('down',14),item.id,'count')}
 <span class="time">${lengthLabel(v.duration)}</span>
 ${held(v)?'':exact?ib('sample','play '+title(item)+' '+takeName(v),isPlaying(item)&&player.v===v?'pause':'play',key,16,'start minor'):listen(item,'minor')}
 ${ib('more','options for '+title(item),'more',item.id,19)}</article>`
}
function selections(){
 const recent=browse.recent.filter(r=>library.includes(byId(r.id))).map(r=>[byId(r.id),byId(r.id).versions.find(t=>takeKey(t)===String(r.n))]);
 return `<div id="comparison">${pairs.length?pairView():''}</div>
 ${recent.length?`<section class="shelf"><div class="spread"><h2>recently played</h2>${btn('forget','clear listening history','clear','','under')}</div>${recent.slice(0,4).map(([item,v],i)=>line(item,i,v)).join('')}</section>`:''}
 <section class="shelf"><div class="spread"><h2>last recorded</h2>${btn('collection','all songs','all songs '+glyph('out',17),'index','under')}</div>
 ${filtered().slice(0,5).map((x,i)=>line(x,i)).join('')}</section>
 ${archive?archive.door():`<a class="eraDoor" href="#era"><span>${micro('chapter 01   /   apr – may 2026')}<strong>before akrasia ${glyph('out',27)}</strong></span>${cover(eraItems[0])}</a>`}`
}
function shelfModes(){
 return [['discover','discover'],['index','all songs'],['calendar','by month']].map(([v,t])=>btn('collection',t,t,v,'under'+(browse.view===v&&!ui.search?' selected':''))).join('')
}
function indexTools(){
 return `<details class="refine" ${ui.filter!=='all'?'open':''}><summary>filter & sort ${glyph('down',16)}</summary><div class="filters"><div>${[['all','all'],['art','with artwork'],['takes','multiple versions'],['early',archive?.earlyName()||'before akrasia']].map(([k,t])=>btn('filter',t,esc(t),k,ui.filter===k?'under selected':'under')).join('')}</div>
 <select id="order" aria-label="song order">${[['recent','recent first'],['first','earliest drafts'],['name','a to z'],['takes','most versions']].map(([k,t])=>`<option value="${k}" ${k===ui.order?'selected':''}>${t}</option>`).join('')}</select></div></details>`
}
function results(){
 const box=$('#result');if(!box)return;
 const discover=browse.view==='discover'&&!ui.search;
 const modes=$('.shelfModes');modes.innerHTML=shelfModes();
 $$('.shelfModes button').forEach(el=>el.setAttribute('aria-pressed',el.classList.contains('selected')));
 const expanded=$('.refine')?.open;
 $('#options').innerHTML=discover?'':indexTools();
 if(!discover&&expanded)$('.refine').open=true;
 document.body.classList.toggle('discovering',discover);
 if(discover){
  box.innerHTML=selections();browse.routes=[chosenPair()?.id,...filtered().slice(0,5).map(x=>x.id)].filter(Boolean);
  if(chosenPair())painting.show(skin(chosenPair()));return
 }
 const list=filtered();
 const month=browse.month;
 const initial=it=>{const letter=title(it).trim().toUpperCase()[0];return /[A-Z]/.test(letter)?letter:'#'};
 const letters=ui.order==='name'&&!ui.search&&!month?[...new Set(list.map(initial))].sort():[];
 if(!letters.includes(browse.group))browse.group='';
 const visible=browse.group?list.filter(x=>initial(x)===browse.group):list;
 const count=visible.reduce((sum,x)=>sum+matchesFor(x).length,0);
 const exact=criteria().rev;
 const heading=month?monthName(month,true)+' '+month.slice(0,4):'';
 browse.routes=visible.map(x=>x.id);
 const resultsText=visible.length+' '+(visible.length===1?'song':'songs')+' / '+number(count)+' recording'+(count===1?'':'s');
 box.innerHTML=`${month?`<div class="monthIndex"><div class="spread"><h2>${heading}</h2>${btn('collection','leave month','all songs '+glyph('out',16),'index','under')}</div>${calendarStrip()}</div>`:''}
 ${letters.length?`<div class="letters">${['',...letters].map(l=>btn('letter',l||'every letter',l||'all',l,l===browse.group?'picked':'')).join('')}</div>`:''}
 <div class="resultSummary"><span class="micro" role="status">${resultsText}${exact!==null?'  ·  v'+exact:''}</span>${ui.search?btn('clear','clear search','clear '+glyph('cross',14),'','under'):''}</div>`+
 (visible.length?visible.slice(0,ui.limit).map((it,i)=>line(it,i)).join('')+(visible.length>ui.limit?btn('load','more recordings','show more '+glyph('down',16),'','moreRows'):''):empty('No recordings match this selection.',btn('clear','clear filters')));
 if(archive&&ui.search.trim())box.insertAdjacentHTML('beforeend',archive.related(ui.search));
 $$('.month',box).forEach(x=>x.classList.toggle('picked',x.dataset.key===month));
}
function songs(){
 return `<section class="catalog">
 <div class="sectionHead"><div>${micro(scaleLabel())}<h1>songs</h1></div>
 <label class="query">${glyph('search',21)}<input id="search" aria-label="search songs" type="search" placeholder="${connected?'search songs, notes, photos or eras':'search songs or try &quot;unlock v7&quot;'}" autocomplete="off" value="${esc(ui.search)}"></label></div>
 <div class="shelfModes"></div><div id="options"></div><div id="result"></div></section>`
}
