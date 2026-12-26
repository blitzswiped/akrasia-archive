// Entry points for the connected edition. The same listening surface also runs
// as a local proof without these exports or any network access.
export {A as media,ui,browse,player,library,selected,render,visit,start,stop,state,toggle,
         commands,drawer,takes,panel,btn,ib,glyph,micro,esc,byId,cover,
         status,modal,routeQueue,painting,skin,prepareCollection,historyKey,setHome};
export function showHome(ids){setHome(ids);refreshPrints();if(ui.scene==='home'&&archive?.ready())render()}
export function attach(controller,actions){
 archive=controller;
 Object.assign(commands,actions)
}
export function indexSongs(songs,early){
 library.splice(0,library.length,...songs);
 eraItems.splice(0,eraItems.length,...early);
 total=library.reduce((sum,x)=>sum+x.versions.length,0);
 selection.splice(0,selection.length,...names.map(originalName).filter(Boolean));
 selectionIDs.splice(0,selectionIDs.length,...selection.map(x=>x.id));
 prepareCollection();
 if(!calendar.has(browse.month))browse.month='';
 if(!years.length&&browse.view==='calendar')browse.view='index'
}
export function clearView(){
 stop();modal.close();ui.admin=false;
 ui.search='';ui.filter='all';ui.scene='home';ui.previous='home';browse.month='';browse.view='discover';
 indexSongs([],[]);
 mural.mount([]);painting.clear();
 $('#mast').replaceChildren();main.innerHTML='<div class="empty">checking access…</div>';
 modal.replaceChildren()
}

export function refreshArt(){
 // Reconcile signed artwork without replacing the audio, seeking or resetting a search.
 refreshPrints();
 if(!archive?.ready())return;
 for(const node of $$('.cover[data-work]')){
  const item=byId(node.dataset.work);
  if(!item||!skin(item).cover||$('img',node)?.getAttribute('src')===skin(item).cover)continue;
  const image=new Image();image.alt='';image.src=skin(item).cover;node.replaceChildren(image)
 }
 if(ui.scene==='home'){
  mural.mount(prints.map(skin));
  const frame=document.createElement('div');frame.innerHTML=home();
  const anchors=$('.anchors');
  if(anchors)anchors.replaceWith($('.anchors',frame))
 }else if(ui.scene==='playing'&&player.item){
  const item=player.item;
  const src=skin(item).cover;
  if(!src||$('.sleeve img')?.getAttribute('src')===src)return;
  painting.show(skin(item));
  const frame=document.createElement('div');frame.innerHTML=playing();
  $('.playerTop')?.replaceWith($('.playerTop',frame));$('.sleeve')?.remove();
  $('.controls')?.before($('.sleeve',frame));syncArtwork()
 }else if(ui.scene==='songs'&&$('.compare')&&chosenPair())painting.show(skin(chosenPair()));
 syncPigment()
}
