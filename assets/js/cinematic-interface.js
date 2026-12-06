(function(){
  var cinematicState = {
    initialized:false,
    pointerX:0,
    pointerY:0,
    targetX:0,
    targetY:0,
    scroll:0,
    targetScroll:0,
    frame:0,
    travelTimer:0,
    dataTimer:0,
    resizeTimer:0,
    mutationObserver:null
  };

  var CINEMATIC_SECTION_ORDER = ['archive','music','lyrics','visuals','notes','timeline','worlds','live','settings'];

  function cinematicMotionIsOff() {
    return document.documentElement.dataset.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function cinematicSectionName(label) {
    var raw = String(label || 'archive').trim().toLowerCase();
    if(raw === 'now playing' || raw === 'audio' || raw === 'player') return 'music';
    if(raw === 'image viewer' || raw === 'video viewer' || raw === 'image' || raw === 'video') return 'visuals';
    if(raw === 'text viewer' || raw === 'text' || raw === 'note') return 'notes';
    if(raw.indexOf('lyric') >= 0) return 'lyrics';
    return raw.replace(/\s+/g,'-');
  }

  function cinematicHash(value) {
    var hash = 2166136261;
    var text = String(value || 'archive');
    for(var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash,16777619);
    }
    return hash >>> 0;
  }

  function cinematicHex(value, length) {
    var base = cinematicHash(value).toString(16).toUpperCase().padStart(8,'0');
    return (base + cinematicHash(base + value).toString(16).toUpperCase()).slice(0,length || 8);
  }

  function cinematicCleanFragment(value, fallback) {
    var text = String(value || fallback || '')
      .replace(/[\u0000-\u001f\u007f]/g,' ')
      .replace(/\s+/g,' ')
      .trim();
    return text.slice(0,34) || String(fallback || 'untitled');
  }

  function cinematicInterfaceProfile() {
    var compact = window.matchMedia('(max-width: 980px)').matches;
    var lowMemory = Number(navigator.deviceMemory || 8) <= 8;
    var lowCpu = Number(navigator.hardwareConcurrency || 8) <= 6;
    var saveData = Boolean(navigator.connection && navigator.connection.saveData);
    var profile = compact || lowMemory || lowCpu || saveData ? 'lite' : 'full';
    if(cinematicMotionIsOff()) profile = 'still';
    document.documentElement.dataset.interfacePerformance = profile;
    return profile;
  }

  function cinematicDataLines() {
    var lines = [
      'archive.state / listening',
      'memory index / preserved',
      'wave 01:14.28 / 44.1 khz',
      'lyric line:037 / awaiting voice',
      'timeline / sessions resolving',
      'ref ' + cinematicHex('akrasia-reference',8) + ' / intact',
      'axis +12.4 / -08.2 / depth 03',
      'signal 001101 / archive awake',
      'artifact / visual memory',
      'notes / revision context'
    ];
    if(typeof baseRows !== 'function') return lines;
    var rows = [];
    try { rows = baseRows().filter(function(row){ return row && row.getAttribute; }); }
    catch(error) { rows = []; }
    if(!rows.length) return lines;
    var wanted = Math.min(12,rows.length);
    var stride = Math.max(1,Math.floor(rows.length / wanted));
    for(var index = 0; index < rows.length && lines.length < 22; index += stride) {
      var row = rows[index];
      var title = cinematicCleanFragment(row.getAttribute('data-title'),'untitled');
      var version = cinematicCleanFragment(row.getAttribute('data-ver'),'v1');
      var type = cinematicCleanFragment(row.getAttribute('data-type'),'file');
      var date = cinematicCleanFragment(row.getAttribute('data-date') || row.getAttribute('data-sort-date'),'undated');
      var ref = cinematicHex(title + '|' + version + '|' + index,8);
      lines.push('mem.' + String(index + 1).padStart(4,'0') + ' / ' + title + ' / ' + version);
      lines.push(type + ' / ' + date + ' / ref ' + ref);
    }
    return lines;
  }

  function cinematicBuildDataField() {
    var field = document.getElementById('archiveDataField');
    if(!field) return;
    var profile = cinematicInterfaceProfile();
    var count = profile === 'full' ? 6 : (profile === 'lite' ? 3 : 0);
    try {
      if(typeof baseRows === 'function' && baseRows().length > 240) count = Math.min(count,6);
    } catch(error) {}
    var lines = cinematicDataLines();
    var fragment = document.createDocumentFragment();
    for(var i = 0; i < count; i++) {
      var seed = cinematicHash(lines[i % lines.length] + '|' + i);
      var item = document.createElement('span');
      item.className = 'archive-data-thread archive-data-thread-' + (i % 4);
      item.textContent = lines[i % lines.length];
      item.style.setProperty('--data-x',(5 + (seed % 89)) + '%');
      item.style.setProperty('--data-y',(4 + ((seed >>> 7) % 91)) + '%');
      item.style.setProperty('--data-depth',(0.35 + ((seed >>> 12) % 65) / 100).toFixed(2));
      item.style.setProperty('--data-delay',(-((seed >>> 5) % 180) / 10).toFixed(1) + 's');
      item.style.setProperty('--data-duration',(22 + (seed % 22)) + 's');
      fragment.appendChild(item);
    }
    field.replaceChildren(fragment);
  }

  function cinematicQueueDataRefresh() {
    window.clearTimeout(cinematicState.dataTimer);
    cinematicState.dataTimer = window.setTimeout(cinematicBuildDataField,900);
  }

  function cinematicResolveText(element, finalText) {
    if(!element) return;
    var finalValue = String(finalText || 'archive');
    var prior = element.dataset.resolveTarget || element.textContent;
    if(prior === finalValue && element.textContent === finalValue) return;
    element.dataset.resolveTarget = finalValue;
    element.setAttribute('aria-label',finalValue);
    if(cinematicMotionIsOff() || document.documentElement.dataset.interfacePerformance === 'still') {
      element.textContent = finalValue;
      return;
    }
    var token = String(Date.now()) + String(Math.random());
    var glyphs = '0123456789abcdefghijklmnopqrstuvwxyz._';
    var frame = 0;
    var total = document.documentElement.dataset.motion === 'calm' ? 4 : 7;
    element.dataset.resolveToken = token;
    function draw() {
      if(element.dataset.resolveToken !== token) return;
      frame++;
      var resolved = Math.ceil((frame / total) * finalValue.length);
      var output = '';
      for(var i = 0; i < finalValue.length; i++) {
        var character = finalValue.charAt(i);
        if(character === ' ' || character === '/') output += character;
        else if(i < resolved || frame >= total) output += character;
        else output += glyphs.charAt((cinematicHash(finalValue + frame + i) + frame) % glyphs.length);
      }
      element.textContent = output;
      if(frame < total) window.setTimeout(draw,24);
      else {
        element.textContent = finalValue;
        element.classList.remove('is-resolving');
      }
    }
    element.classList.add('is-resolving');
    draw();
  }

  function cinematicTravel(previousSection, nextSection, requestedLabel) {
    var previous = cinematicSectionName(previousSection);
    var next = cinematicSectionName(requestedLabel || nextSection);
    if(!next) next = 'archive';
    document.body.dataset.cinematicSection = next;
    if(previous === next || cinematicMotionIsOff() || [previous,next].some(section => ['settings','worlds','eras','songs'].includes(section))) return;
    var previousIndex = CINEMATIC_SECTION_ORDER.indexOf(previous);
    var nextIndex = CINEMATIC_SECTION_ORDER.indexOf(next);
    var direction = previousIndex < 0 || nextIndex < 0 || nextIndex >= previousIndex ? 'forward' : 'back';
    document.body.dataset.travelDirection = direction;
    document.body.classList.add('interface-traveling');
    window.clearTimeout(cinematicState.travelTimer);
    cinematicState.travelTimer = window.setTimeout(function(){
      document.body.classList.remove('interface-traveling');
    },520);
  }

  function cinematicScheduleFrame() {
    if(cinematicState.frame) return;
    cinematicState.frame = window.requestAnimationFrame(cinematicRenderFrame);
  }

  function cinematicRenderFrame() {
    cinematicState.frame = 0;
    if(document.hidden || document.body.classList.contains('settings-open')) return;
    cinematicState.pointerX += (cinematicState.targetX - cinematicState.pointerX) * 0.085;
    cinematicState.pointerY += (cinematicState.targetY - cinematicState.pointerY) * 0.085;
    cinematicState.scroll += (cinematicState.targetScroll - cinematicState.scroll) * 0.075;
    var root = document.documentElement;
    root.style.setProperty('--environment-x',(cinematicState.pointerX * 9).toFixed(2) + 'px');
    root.style.setProperty('--environment-y',(cinematicState.pointerY * 7).toFixed(2) + 'px');
    root.style.setProperty('--environment-rx',(cinematicState.pointerY * -0.45).toFixed(3) + 'deg');
    root.style.setProperty('--environment-ry',(cinematicState.pointerX * 0.55).toFixed(3) + 'deg');
    root.style.setProperty('--archive-light-x',(50 + cinematicState.pointerX * 25).toFixed(2) + '%');
    root.style.setProperty('--archive-light-y',(34 + cinematicState.pointerY * 18).toFixed(2) + '%');
    root.style.setProperty('--archive-scroll-drift',(cinematicState.scroll * -18).toFixed(2) + 'px');
    var unsettled = Math.abs(cinematicState.targetX - cinematicState.pointerX) > 0.002 ||
      Math.abs(cinematicState.targetY - cinematicState.pointerY) > 0.002 ||
      Math.abs(cinematicState.targetScroll - cinematicState.scroll) > 0.002;
    if(unsettled) cinematicScheduleFrame();
  }

  function cinematicHandlePointer(event) {
    if(document.hidden || document.body.classList.contains('settings-open') || document.documentElement.dataset.interfacePerformance !== 'full' || cinematicMotionIsOff()) return;
    cinematicState.targetX = (event.clientX / Math.max(1,window.innerWidth) - 0.5) * 2;
    cinematicState.targetY = (event.clientY / Math.max(1,window.innerHeight) - 0.5) * 2;
    cinematicScheduleFrame();
  }

  function cinematicResetPointer() {
    cinematicState.targetX = 0;
    cinematicState.targetY = 0;
    cinematicScheduleFrame();
  }

  function cinematicHandleScroll(event) {
    if(document.body.classList.contains('settings-open')) return;
    var target = event.target === document ? document.scrollingElement : event.target;
    var top = Number(target && target.scrollTop);
    if(!Number.isFinite(top)) top = window.scrollY || 0;
    cinematicState.targetScroll = Math.max(-1,Math.min(1,top / 900));
    cinematicScheduleFrame();
  }

  function cinematicMarkSurfaces(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('.viewport-overlay,.timeline-panel,.live-room,.control-panel,.fs-player').forEach(function(surface){
      surface.setAttribute('data-cinematic-surface','');
    });
  }

  function cinematicObserveInterface() {
    cinematicState.mutationObserver = new MutationObserver(function(mutations){
      var refreshData = false;
      mutations.forEach(function(mutation){
        if(mutation.type === 'childList') {
          var mutationElement = mutation.target && mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
          if(mutationElement && mutationElement.closest && mutationElement.closest('#archiveDataField')) return;
          if(mutationElement && mutationElement.closest && mutationElement.closest('#directoryContainer,#archiveEraShelf')) refreshData = true;
          mutation.addedNodes.forEach(function(node){ if(node.nodeType === 1) cinematicMarkSurfaces(node); });
        }
      });
      if(refreshData) cinematicQueueDataRefresh();
    });
    cinematicState.mutationObserver.observe(document.body,{subtree:true,childList:true});
  }

  function cinematicRefreshInterface() {
    cinematicInterfaceProfile();
    cinematicBuildDataField();
    cinematicMarkSurfaces(document);
  }

  function cinematicQueueRefresh() {
    window.clearTimeout(cinematicState.resizeTimer);
    cinematicState.resizeTimer = window.setTimeout(cinematicRefreshInterface,140);
  }

  function initCinematicInterface() {
    if(cinematicState.initialized) return;
    cinematicState.initialized = true;
    cinematicRefreshInterface();
    document.body.dataset.cinematicSection = cinematicSectionName(document.body.dataset.section || 'archive');
    if(window.matchMedia('(pointer:fine)').matches) {
      document.addEventListener('pointermove',cinematicHandlePointer,{passive:true});
      document.documentElement.addEventListener('pointerleave',cinematicResetPointer,{passive:true});
    }
    document.addEventListener('scroll',cinematicHandleScroll,{capture:true,passive:true});
    window.addEventListener('resize',cinematicQueueRefresh,{passive:true});
    document.addEventListener('visibilitychange',function(){
      document.documentElement.classList.toggle('archive-tab-hidden',document.hidden);
      if(!document.hidden) cinematicScheduleFrame();
    });
    cinematicObserveInterface();
    cinematicScheduleFrame();
  }

  window.initCinematicInterface = initCinematicInterface;
  window.refreshCinematicInterface = cinematicRefreshInterface;
  window.resolveCinematicText = cinematicResolveText;
  window.transitionCinematicSection = cinematicTravel;
  window.cinematicSectionName = cinematicSectionName;
})();
