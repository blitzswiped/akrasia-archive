// Entry points for the connected edition. The same listening surface also runs
// as a local proof without these exports or any network access.
export {A as media,ui,browse,player,library,selected,render,visit,start,stop,state,toggle,
         commands,drawer,takes,details,panel,menu,btn,ib,glyph,micro,esc,byId,cover,
         status,modal,routeQueue,painting,skin,prepareCollection,historyKey};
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
 mural.mount([]);$('#paper').replaceChildren();
 $('#mast').replaceChildren();main.innerHTML='<div class="empty">checking access…</div>';
 modal.replaceChildren()
}
