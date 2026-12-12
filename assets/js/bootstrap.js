  // Init
  document.addEventListener('input', function(event){
    if(event.target && event.target.matches && event.target.matches('input[type="range"]')) syncRangeControl(event.target);
  });
  initRangeControls(document);
  var liveChatNameEl = document.getElementById('liveChatUsername');
  if(liveChatNameEl) {
    var savedLiveChatName = localStorage.getItem('akrasia_chat_name') || sessionStorage.getItem('akrasia_chat_name') || '';
    if(savedLiveChatName) lockLiveChatName(savedLiveChatName);
  }
  var liveChatInputEl = document.getElementById('liveChatInput');
  if(liveChatInputEl) {
    liveChatInputEl.addEventListener('keydown', function(event) {
      if(event.key !== 'Enter') return;
      event.preventDefault();
      sendLiveChat();
    });
  }
  var statsSearchEl = document.getElementById('statsSearch');
  if(statsSearchEl) statsSearchEl.addEventListener('input', () => loadPlayStats());
  var worldsSearchEl = document.getElementById('worldsSearch');
  if(worldsSearchEl) worldsSearchEl.addEventListener('input', event => renderWorldSearch(event.target.value));
  loadArchiveSettings();
  if(typeof initCinematicInterface === 'function') initCinematicInterface();
  document.querySelectorAll('.folder-block[data-standard-folder]').forEach(folder => setFolderCollapsed(folder,folderShouldStartCollapsed(folder.getAttribute('data-standard-folder')),false));
  toggleCoverInput();
  setDefaultAssetDate();
  updateDirectoryDropdown();
  toggleRootPlacement(false);
  updateCounts();
  initExplorerDrag();
  initBandlabImporter();
  if(typeof initArchiveRules === 'function') initArchiveRules();
  if(typeof initAdminWorkspace === 'function') initAdminWorkspace();
  var mobileExitObserver = new MutationObserver(syncMobileExitControl);
  ['controlPanel','liveAdminDrawer','liveRoom','timelinePanel','fsPlayer'].forEach(id => {
    var element = document.getElementById(id);
    if(element) mobileExitObserver.observe(element, { attributes:true, attributeFilter:['class'] });
  });
  document.querySelectorAll('.viewport-overlay').forEach(viewport => mobileExitObserver.observe(viewport, { attributes:true, attributeFilter:['class'] }));
  window.addEventListener('resize', syncMobileExitControl, { passive:true });
  syncMobileExitControl();
  var archiveFilmFinaleTimer = 0;
  var archiveFilmLogoTimer = 0;
  var archiveFilmScrambleFrame = 0;
  var archiveFilmFinaleStarted = false;
  var archiveFilmHandoff = null;
  var ARCHIVE_FILM_FINALE_LEAD = 0.2;

  function revealArchiveShell(delay) {
    setTimeout(() => {
      document.body.classList.remove('shell-loading');
      document.body.classList.add('archive-ready');
    }, delay || 0);
    setTimeout(() => document.documentElement.classList.remove('intro-running'),Math.max(1300,(delay || 0) + 1050));
  }

  function archiveFilmVideo() {
    return document.getElementById('archiveIntroVideo');
  }

  async function playArchiveFilm() {
    var intro = document.getElementById('archiveIntro');
    var video = archiveFilmVideo();
    if(!intro || !video) return finishArchiveIntro(true);
    cancelAnimationFrame(archiveFilmScrambleFrame);
    window.clearTimeout(archiveFilmFinaleTimer);
    window.clearTimeout(archiveFilmLogoTimer);
    archiveFilmFinaleStarted = false;
    if(archiveFilmHandoff) archiveFilmHandoff.cancel();
    archiveFilmHandoff = null;
    intro.classList.remove('is-autostarting','is-awaiting-entry','is-finale-visible','is-logo-ready','is-entry-ready','is-handing-off');
    var finale = document.getElementById('archiveIntroFinale');
    if(finale) finale.setAttribute('aria-hidden','true');
    var finalWord = document.getElementById('archiveIntroFinalWord');
    if(finalWord) finalWord.textContent = 'archive';
    var entry = document.getElementById('archiveIntroEntry');
    if(entry) entry.setAttribute('aria-hidden','true');
    if(video.ended) video.currentTime = 0;
    video.muted = false;
    video.defaultMuted = false;
    video.volume = 1;
    intro.classList.add('is-playing');
    try {
      await video.play();
    } catch(error) {
      intro.classList.remove('is-playing','is-autostarting');
      if(entry) entry.setAttribute('aria-hidden','false');
      if(error && error.name === 'NotAllowedError') return;
      intro.classList.add('has-error');
    }
  }

  function scrambleArchiveFinaleWord() {
    var word = document.getElementById('archiveIntroFinalWord');
    if(!word) return;
    var target = 'archive';
    var glyphs = '0123456789abcdefghijklmnopqrstuvwxyz._';
    var startedAt = performance.now();
    var duration = 1050;
    cancelAnimationFrame(archiveFilmScrambleFrame);
    function resolveFrame(now) {
      var progress = Math.min(1,(now - startedAt) / duration);
      var resolved = Math.min(target.length,Math.floor(progress * (target.length + 2)));
      var output = '';
      for(var index = 0;index < target.length;index += 1) {
        output += index < resolved ? target[index] : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      word.textContent = progress >= 1 ? target : output;
      if(progress < 1) archiveFilmScrambleFrame = requestAnimationFrame(resolveFrame);
    }
    archiveFilmScrambleFrame = requestAnimationFrame(resolveFrame);
  }

  function beginArchiveIntroFinale() {
    var intro = document.getElementById('archiveIntro');
    var finale = document.getElementById('archiveIntroFinale');
    if(!intro || !finale || intro.classList.contains('is-leaving')) return;
    if(archiveFilmFinaleStarted) return;
    archiveFilmFinaleStarted = true;
    intro.classList.add('is-awaiting-entry','is-finale-visible');
    finale.setAttribute('aria-hidden','false');
    window.clearTimeout(archiveFilmLogoTimer);
    archiveFilmLogoTimer = window.setTimeout(function(){
      if(!document.body.contains(intro)) return;
      intro.classList.add('is-logo-ready');
      scrambleArchiveFinaleWord();
    },220);
  }

  function showArchiveIntroFinale() {
    var intro = document.getElementById('archiveIntro');
    if(!intro || intro.classList.contains('is-leaving')) return;
    beginArchiveIntroFinale();
    window.clearTimeout(archiveFilmFinaleTimer);
    archiveFilmFinaleTimer = window.setTimeout(function(){
      if(!document.body.contains(intro)) return;
      intro.classList.add('is-entry-ready');
    },850);
  }

  async function enterArchiveFromFinale() {
    var intro = document.getElementById('archiveIntro');
    var identity = document.getElementById('archiveIntroFinalIdentity');
    var target = document.getElementById('appModeLabel');
    if(!intro || intro.classList.contains('is-leaving') || intro.classList.contains('is-handing-off')) return;
    intro.classList.add('is-handing-off');
    document.body.classList.remove('shell-loading');
    document.body.classList.add('archive-ready','intro-logo-handoff','intro-handoff-complete');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduceMotion || !identity || !target || typeof identity.animate !== 'function') {
      window.setTimeout(function(){ finishArchiveIntro(false,true); },180);
      return;
    }
    await new Promise(function(resolve){ requestAnimationFrame(function(){ requestAnimationFrame(resolve); }); });
    var sourceRect = identity.getBoundingClientRect();
    var targetParts = Array.from(target.querySelectorAll('.identity-root,.identity-slash,.mode-word')).map(function(part){ return part.getBoundingClientRect(); }).filter(function(rect){ return rect.width > 0 && rect.height > 0; });
    var targetRect = targetParts.length ? {
      left:Math.min.apply(null,targetParts.map(function(rect){ return rect.left; })),
      right:Math.max.apply(null,targetParts.map(function(rect){ return rect.right; })),
      top:Math.min.apply(null,targetParts.map(function(rect){ return rect.top; })),
      bottom:Math.max.apply(null,targetParts.map(function(rect){ return rect.bottom; }))
    } : target.getBoundingClientRect();
    targetRect.width = targetRect.right - targetRect.left;
    targetRect.height = targetRect.bottom - targetRect.top;
    var deltaX = targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2);
    var deltaY = targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2);
    var scale = Math.max(.12,Math.min(1,targetRect.width / Math.max(1,sourceRect.width)));
    archiveFilmHandoff = identity.animate([
      { transform:'translate3d(0,0,0) scale(1)',opacity:1,offset:0 },
      { transform:`translate3d(${deltaX * .12}px,${deltaY * .05}px,0) scale(1.018)`,opacity:1,offset:.18 },
      { transform:`translate3d(${deltaX}px,${deltaY}px,0) scale(${scale})`,opacity:1,offset:1 }
    ],{ duration:1180,easing:'cubic-bezier(.16,1,.3,1)',fill:'forwards' });
    archiveFilmHandoff.addEventListener('finish',function(){
      archiveFilmHandoff = null;
      finishArchiveIntro(false,true);
    },{ once:true });
  }

  function finishArchiveIntro(skipped,handoffComplete) {
    var intro = document.getElementById('archiveIntro');
    if(!intro || intro.classList.contains('is-leaving')) return;
    cancelAnimationFrame(archiveFilmScrambleFrame);
    window.clearTimeout(archiveFilmFinaleTimer);
    window.clearTimeout(archiveFilmLogoTimer);
    if(archiveFilmHandoff) archiveFilmHandoff.cancel();
    archiveFilmHandoff = null;
    var video = archiveFilmVideo();
    if(video) video.pause();
    intro.classList.add('is-leaving');
    document.body.classList.remove('intro-active','intro-logo-handoff');
    if(handoffComplete) {
      document.body.classList.remove('shell-loading');
      document.body.classList.add('archive-ready','intro-handoff-complete');
    } else {
      document.body.classList.remove('intro-handoff-complete');
      revealArchiveShell(skipped ? 60 : 180);
    }
    try { localStorage.setItem('akrasia_cinematic_intro_seen_v3','1'); } catch(error) {}
    setTimeout(() => {
      intro.remove();
      document.documentElement.classList.remove('intro-running');
    }, handoffComplete ? 520 : (skipped ? 480 : 1250));
  }

  function startArchiveIntro() {
    var drawer = document.getElementById('liveAdminDrawer');
    if(drawer && drawer.parentElement !== document.body) document.body.appendChild(drawer);
    var alreadySeen = false;
    try { alreadySeen = localStorage.getItem('akrasia_cinematic_intro_seen_v3') === '1'; } catch(error) {}
    if(alreadySeen || document.documentElement.hasAttribute('data-intro-unavailable')) {
      var intro = document.getElementById('archiveIntro');
      if(intro) intro.remove();
      document.documentElement.classList.remove('intro-running');
      document.body.classList.remove('intro-active');
      revealArchiveShell(90);
      return;
    }
    document.documentElement.classList.add('intro-running');
    var intro = document.getElementById('archiveIntro');
    var video = archiveFilmVideo();
    if(!intro || !video) return finishArchiveIntro(true);
    intro.classList.add('is-autostarting');
    if(window.matchMedia && window.matchMedia('(max-aspect-ratio: 3/4)').matches) video.poster = 'assets/video/akrasia-intro-mobile-poster.jpg?v=20260804-outro1';
    video.addEventListener('ended',showArchiveIntroFinale,{ once:true });
    video.addEventListener('timeupdate',function(){
      var duration = Number.isFinite(video.duration) ? video.duration : 66;
      if(!archiveFilmFinaleStarted && duration - video.currentTime <= ARCHIVE_FILM_FINALE_LEAD) beginArchiveIntroFinale();
    });
    video.addEventListener('error',() => intro.classList.add('has-error'),{ once:true });
    playArchiveFilm();
  }

  startArchiveIntro();
  initSupabase();
