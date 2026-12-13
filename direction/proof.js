// Private backup study only. The connected build never includes this file.
function localStudy(){
const setting='akrasia.ink.proof.v1';
function prefs(){try{return JSON.parse(localStorage.getItem(setting)||'{}')}catch{return {}}}
const drafts=connected?{}:prefs();

function era(){
 const a=eraItems[0],b=eraItems[1];
 return `<article class="chapter">
 <div class="eraLead">
 <div>${micro('chapter 01   /   apr 28 — may 07, 2026')}
 <h1>before<br>akrasia</h1>
 <p>“${esc(a.name)}” and “${esc(b.name)}” both began here, before the idea for the album akrasia.</p>
 <div class="chapterActions">${btn('first','listen to the first draft',glyph('play',15)+' hear the first draft',a.id,'under')}${btn('scroll','explore recordings','recordings '+glyph('down',16),'','under')}</div>
 </div>
 </div>
 <section class="eraItems" id="eraItems"><div class="spread">${micro('first sessions')}${micro('02 songs')}</div>
 ${eraItems.map((item,i)=>{
  const first=item.versions.at(-1),last=newest(item),initial=item.versions.filter(v=>v.date&&v.date<='2026-05-07');
  return `<section class="session"><div>${btn('open',title(item),cover(item),item.id,'sessionArt')}</div><div>
  ${micro('first take   /   '+when(first.date))}
  <h2>${esc(title(item))}</h2>
  <p>${initial.length} ${initial.length===1?'take':'takes'} in this chapter. ${versions(item)} through ${when(last.date)}.</p>
  <div class="sessions">${initial.map(v=>btn('eraTake','play v'+v.n,`<span>v${v.n}</span>`,item.id+':'+v.n)).join('')}</div>
  ${btn('takes','all versions','explore all versions '+glyph('out',16),item.id,'under')}${ui.admin?ib('edit','edit recording','edit',item.id,17):''}</div></section>`
 }).join('')}</section></article>`
}

function details(item){
 const d=proof(item);
 panel('recording details',`<div class="identity">${cover(item)}<div><h3>${esc(title(item))}</h3>${micro(versions(item))}</div></div>
 <dl><dt>artist</dt><dd>angel</dd><dt>first take</dt><dd>${when(item.versions.at(-1).date)}</dd><dt>latest</dt><dd>${when(newest(item).date)}</dd>${d.credits||item.credits?`<dt>credits</dt><dd>${esc(d.credits??item.credits)}</dd>`:''}</dl>
 ${d.context?`<p class="copy">${esc(d.context)}</p>`:''}
 <div class="menu">${btn('takes','versions','versions '+glyph('right',17),item.id)}${btn('edit','edit recording','edit recording '+glyph('edit',17),item.id)}${!connected&&eraItems.includes(item)?'<a href="#era">before akrasia ↗</a>':''}</div>`)
}

function menu(){
 const doors=[['home','home'],['songs','songs'],['era','eras']];
 if(player.item)doors.push(['playing','now playing']);
 panel(signatureText(),`<div class="routes">${doors.map(([k,t],i)=>`<a href="#${k}" ${ui.scene===k?'aria-current="page"':''}>${micro(pad(i+1))} <span>${t}</span>${glyph('out',21)}</a>`).join('')}</div>
 <div class="options">${btn('search','search songs',glyph('search',18)+' search songs')}${btn('studio',ui.admin?'leave studio preview':'studio preview')}${btn('motion',still()?'motion reduced':'reduce motion')}</div>`,'map');
}

function editor(item){
 const d=proof(item);
 const form=`<form id="editor"><p class="hint">Studio preview · changes stay in this browser.</p>
 <div class="editorHero">${cover(item,'artPreview')}<div>${micro('recording / '+versions(item))}<h3>${esc(title(item))}</h3><label class="choose">choose artwork<input type="file" accept="image/png,image/jpeg,image/webp" name="art"></label></div></div>
 <label>title<input name="title" maxlength="120" required value="${esc(title(item))}"></label>
 <label>credits<input name="credits" maxlength="600" placeholder="name, role" value="${esc(d.credits??item.credits)}"></label>
 <label>recording notes<textarea name="context" rows="4" maxlength="8000" placeholder="what changed in the studio?">${esc(d.context)}</textarea></label>
 <details><summary>lyrics</summary><label>plain text or [mm:ss] lines<textarea name="lyrics" rows="6" maxlength="40000">${esc(d.lyrics)}</textarea></label></details>
 <p id="error" role="alert"></p><div class="saveBar">${drafts[item.id]?btn('discard','discard draft',undefined,item.id,'under'):btn('close','cancel',undefined,'','under')}<button class="save">save preview</button></div></form>`;
 panel('edit recording',form,'editor');
 const f=$('#editor'),out=$('#error');
 let art=d.art||'',valid=true;
 f.elements.title.oninput=()=>$('.editorHero h3').textContent=f.elements.title.value||item.name;
 f.elements.art.onchange=async()=>{
  const file=f.elements.art.files[0];if(!file)return;
  out.textContent='';valid=false;
  try{
   if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>1500000)throw Error('Choose a JPG, PNG or WebP under 1.5 MB.');
   const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read that file.'));reader.readAsDataURL(file)});
   const img=new Image();img.src=value;await img.decode();art=value;
   $('.artPreview',f).replaceChildren(img);valid=true
  }catch(e){out.textContent=e.message}
 };
 f.onsubmit=e=>{
  e.preventDefault();const {title,credits,context,lyrics}=Object.fromEntries(new FormData(f));
  if(!title.trim()||!valid){out.textContent='Check the title and artwork before saving.';return}
  const data={title:title.trim(),credits,context,lyrics,art};
  try{localStorage.setItem(setting,JSON.stringify({...drafts,[item.id]:data}))}catch{out.textContent='There is no room to save this draft. Try smaller artwork or allow site storage.';return}
  drafts[item.id]=data;modal.close();render();status('saved to this browser')
 }
}

return {era,drafts,handlers:{
 menu,edit:id=>editor(byId(id)),details:id=>details(byId(id)),
 notes(id){const item=byId(id);panel('recording notes',`<div class="copy">${esc(proof(item).context||'No recording notes in the local backup.')}</div>${btn('edit','edit notes','edit notes '+glyph('edit',16),id,'under')}`)},

 discard(id){panel('discard this draft?',`<p>The original title, cover and notes will return. Your audio stays intact.</p><div class="saveBar">${btn('edit','cancel',undefined,id)}${btn('reset','discard',undefined,id,'save')}</div>`)},
 reset(id){delete drafts[id];localStorage.setItem(setting,JSON.stringify(drafts));modal.close();render();status('draft discarded')},
 studio(){ui.admin=!ui.admin;modal.close();mast();if(ui.admin)editor(player.item&&ui.scene==='playing'?player.item:ui.scene==='era'?eraItems[0]:ui.scene==='songs'?chosenPair():current());else render()},
 motion(){if(osMotion.matches){modal.close();return status('Motion is reduced by your device settings.')}document.documentElement.classList.toggle('still');painting.settle();modal.close();status(still()?'motion reduced':'motion enabled')},
 first:id=>start(byId(id),byId(id).versions.at(-1),{queue:eraItems.map(x=>x.id)}),
 eraTake(key){const [id,n]=key.split(':'),item=byId(id);start(item,item.versions.find(v=>v.n===+n),{queue:eraItems.map(x=>x.id)})},
 scroll(){$('#eraItems').scrollIntoView({behavior:still()?'instant':'smooth'})},

}}
}