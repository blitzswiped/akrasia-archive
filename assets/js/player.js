  var archiveEndFadeFrame = 0;
  var archiveEndFadeAudio = null;
  var archiveEndFadeBaseVolume = 1;

  function stopArchiveEndFade(restoreVolume) {
    window.cancelAnimationFrame(archiveEndFadeFrame);
    archiveEndFadeFrame = 0;
    if(archiveEndFadeAudio && restoreVolume) archiveEndFadeAudio.volume = archiveEndFadeBaseVolume;
    archiveEndFadeAudio = null;
    archiveEndFadeBaseVolume = 1;
  }

  function updateArchiveEndFade(audio) {
    if(!audio || audio !== currentAudio || isLiveFollower || isLooping || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      if(archiveEndFadeAudio === audio) stopArchiveEndFade(true);
      return;
    }
    var fadeWindow = Math.min(2.8,Math.max(.8,audio.duration * .04));
    var remaining = audio.duration - audio.currentTime;
    if(audio.paused || remaining > fadeWindow) {
      if(archiveEndFadeAudio === audio) stopArchiveEndFade(true);
      return;
    }
    if(archiveEndFadeAudio !== audio) {
      stopArchiveEndFade(true);
      archiveEndFadeAudio = audio;
      archiveEndFadeBaseVolume = Math.max(.01,Number(audio.volume) || 1);
    }
    if(archiveEndFadeFrame) return;
    function fadeStep() {
      archiveEndFadeFrame = 0;
      if(audio !== currentAudio || audio.paused || audio.ended || isLiveFollower || isLooping) {
        stopArchiveEndFade(!audio.ended);
        return;
      }
      var secondsLeft = Math.max(0,audio.duration - audio.currentTime);
      if(secondsLeft > fadeWindow) {
        stopArchiveEndFade(true);
        return;
      }
      var ratio = Math.max(0,Math.min(1,secondsLeft / fadeWindow));
      var smoothRatio = ratio * ratio * (3 - 2 * ratio);
      audio.volume = archiveEndFadeBaseVolume * smoothRatio;
      if(secondsLeft > .02) archiveEndFadeFrame = window.requestAnimationFrame(fadeStep);
    }
    archiveEndFadeFrame = window.requestAnimationFrame(fadeStep);
  }

  function showMediaInNowPlaying(row, type) {
    if(!applyingLiveState) leaveLiveViewForArchivePlayback();
    toggleLyricsFocus(false);
    activeMediaType = type;
    activeVisualRow = row;
    clearInterval(window.mockTimer);
    if(type !== 'audio') {
      activeWaveformKey = '';
      activeWaveformPeaks = null;
    }
    if(currentAudio) { stopArchiveEndFade(true); currentAudio.pause(); setPlayIcon(true); }
    setPlayingState(false);
    document.querySelectorAll('.frow.playing').forEach(r => r.classList.remove('playing'));
    row.classList.add('playing');
    document.getElementById('fsPlayer').classList.add('media-mode', `${type}-mode`);
    closeNowInfo();
    document.getElementById('fsPlayer').classList.remove('audio-mode', type === 'image' ? 'video-mode' : 'image-mode');
    setModeLabel(`${type} viewer`);
    setAppSection(`${type} viewer`);

    var comboSub = `${row.getAttribute('data-sub')} / ${row.getAttribute('data-ver')} / ${type}`;
    document.getElementById('pbTitle').textContent = row.getAttribute('data-title');
    document.getElementById('pbSub').textContent = comboSub;
    document.getElementById('fsTitle').textContent = row.getAttribute('data-title');
    document.getElementById('fsSub').textContent = comboSub;
    syncMiniPlayerMediaMode(type);
    document.getElementById('playerBar').classList.add('active');
    document.getElementById('fsPlayer').classList.add('active');
    animateTrackSwap();
    updateNowPlayingDetails(row, type);
    renderFullscreenMedia(row, type);
    renderMeta(row);
    resizeCanvas();
    maybeBroadcastLiveRow(row, { playing: type === 'video', position: 0 });
  }

  function renderFullscreenMedia(row, type) {
    var stage = document.getElementById('fsMediaStage');
    var visualizer = document.getElementById('visualizerCanvas');
    var fsCover = document.getElementById('fsCover');
    stage.innerHTML = '';
    if(type === 'audio') {
      document.getElementById('fsPlayer').classList.remove('media-mode', 'image-mode', 'video-mode');
      document.getElementById('fsPlayer').classList.add('audio-mode');
      closeNowInfo();
      if(document.getElementById('fsPlayer').classList.contains('active')) setAppSection('now playing');
      stage.classList.remove('active');
      visualizer.classList.remove('hidden');
      return;
    }
    fsCover.src = '';
    fsCover.classList.remove('active');
    visualizer.classList.add('hidden');
    stage.classList.add('active');
    if(type === 'image') {
      var src = row.getAttribute('data-img-src') || row.getAttribute('data-cover') || '';
      var img = document.createElement('img');
      img.src = src;
      img.alt = row.getAttribute('data-title') || 'archive preview';
      img.loading = 'eager';
      stage.appendChild(img);
      readCoverColor(src, row.getAttribute('data-mood-color'), songAccentSeedForRow(row));
    } else if(type === 'video') {
      var video = document.createElement('video');
      video.src = row.getAttribute('data-video-src') || '';
      video.controls = true;
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.loop = true;
      stage.appendChild(video);
    }
    addGalleryControls(stage, type);
  }

  function addGalleryControls(stage, type) {
    var list = visualRows(type);
    if(list.length <= 1) return;
    var prev = document.createElement('button');
    prev.className = 'gallery-nav prev';
    prev.type = 'button';
    prev.textContent = '<';
    prev.onclick = (e) => { e.stopPropagation(); playVisualSibling(type, -1); };
    var next = document.createElement('button');
    next.className = 'gallery-nav next';
    next.type = 'button';
    next.textContent = '>';
    next.onclick = (e) => { e.stopPropagation(); playVisualSibling(type, 1); };
    var chip = document.createElement('div');
    var index = Math.max(0, list.findIndex(row => row === canonicalRow(activeVisualRow || list[0])));
    chip.className = 'gallery-chip';
    chip.textContent = `${index + 1}/${list.length}`;
    stage.appendChild(prev);
    stage.appendChild(next);
    stage.appendChild(chip);
  }

  function visualRows(type) {
    return baseRows().filter(row => row.getAttribute('data-type') === type);
  }

  function playVisualSibling(type, dir) {
    var list = visualRows(type);
    if(!list.length) return;
    var current = canonicalRow(activeVisualRow || list[0]);
    var index = list.findIndex(row => row === current);
    if(index === -1) index = 0;
    var nextIndex = (index + dir + list.length) % list.length;
    showMediaInNowPlaying(list[nextIndex], type);
  }

  function renderMeta(row) {
    var meta = document.getElementById('archiveMeta');
    if(!meta || !row) return;
    var links = [
      ['spotify', row.getAttribute('data-spotify')],
      ['apple music', row.getAttribute('data-apple')],
      ['youtube', row.getAttribute('data-youtube')],
      ['soundcloud', row.getAttribute('data-soundcloud')]
    ].map(item => [item[0], safeExternalUrl(item[1])]).filter(item => item[1]);
    var linkHtml = links.length ? links.map(item => `<a href="${escapeAttr(item[1])}" target="_blank" rel="noopener noreferrer">${escapeHtml(item[0])}</a>`).join('') : '<span>no links added</span>';
    meta.innerHTML = `
      <div class="meta-section-title">notes</div>
      ${isAdmin ? playerInlineEditorHtml(row) : ''}
      ${renderNotesHtml(row.getAttribute('data-notes') || '')}
      <div class="meta-section-title">time synced lyrics</div>
      <div class="lyrics-card">
        ${renderLyricsHtml(parseSyncedLyrics(row.getAttribute('data-lyrics') || ''))}

      </div>
      <div class="meta-section-title">dsp / content links</div>
      <div class="link-stack">${linkHtml}</div>
      <div class="meta-grid">
        <div class="meta-chip">version<strong>${escapeHtml(row.getAttribute('data-ver') || 'unknown')}</strong></div>
        <div class="meta-chip">folder<strong>${escapeHtml(row.getAttribute('data-sub') || 'unknown')}</strong></div>
        <div class="meta-chip">size<strong>${escapeHtml(row.getAttribute('data-size') || 'unknown')}</strong></div>
        <div class="meta-chip">file<strong>${escapeHtml(row.getAttribute('data-name') || 'unknown')}</strong></div>
      </div>
      ${typeof enrichmentMetadataHtml === 'function' ? enrichmentMetadataHtml(row,false) : ''}
    `;
    var inlineForm = meta.querySelector('.player-inline-editor form');
    if(inlineForm) inlineForm.archiveRow = canonicalRow(row);
    renderLyricsForRow(row);
  }

  function openPlayerInlineEditor() {
    toggleLyricsFocus(false);
    if(!document.getElementById('fsPlayer').classList.contains('info-open')) toggleNowInfo();
    var editor = document.querySelector('#archiveMeta .player-inline-editor');
    if(editor) { editor.open = true; editor.scrollIntoView({block:'nearest'}); editor.querySelector('input')?.focus({preventScroll:true}); }
  }

  function playerInlineEditorHtml(row) {
    var lines = parseSyncedLyrics(row.getAttribute('data-lyrics') || '');
    return `<details class="player-inline-editor"><summary>edit this recording</summary><form onsubmit="savePlayerInline(event,this)">
      <p>Changes belong to this version. Save to update what listeners see.</p>
      <label>title<input name="title" maxlength="120" required value="${escapeAttr(row.dataset.title || '')}"></label>
      <label>version<input name="version" maxlength="24" value="${escapeAttr(row.dataset.ver || '')}"></label>
      <label>notes<textarea name="notes" rows="6" maxlength="12000">${escapeHtml(row.dataset.notes || '')}</textarea></label>
      <fieldset><legend>lyrics · one line at a time</legend><div class="inline-lyric-list">${lines.map(line => inlineLyricEditorRow(line)).join('')}</div><button type="button" onclick="this.previousElementSibling.insertAdjacentHTML('beforeend',inlineLyricEditorRow())">add lyric line</button></fieldset>
      <details><summary>listening links</summary>${['spotify','apple','youtube','soundcloud'].map(key => `<label>${key}<input name="${key}" type="url" value="${escapeAttr(row.getAttribute('data-' + key) || '')}" placeholder="https://"></label>`).join('')}</details>
      <div class="inline-save"><button type="submit">save changes</button><span role="status"></span></div></form></details>`;
  }

  function inlineLyricEditorRow(line) {
    return `<div class="inline-lyric-row"><label>time<input data-inline-time value="${line ? escapeAttr(Math.floor(line.time / 60) + ':' + (line.time % 60).toFixed(3).padStart(6,'0')) : '00:00'}" placeholder="00:12.500" inputmode="decimal" required></label><label>lyric<textarea data-inline-text rows="2">${escapeHtml(line?.text || '')}</textarea></label><button type="button" aria-label="remove lyric line" onclick="this.parentElement.remove()">remove</button></div>`;
  }

  async function savePlayerInline(event,form) {
    event.preventDefault();
    if(!requireAdmin()) return;
    var row = form.archiveRow;
    if(!row || !row.dataset.id || !isRemoteReady) return showAppNotice('Connect to the archive before saving.','error');
    var fields = new FormData(form), cues = [];
    for(var cue of form.querySelectorAll('.inline-lyric-row')) {
      var timestamp = cue.querySelector('[data-inline-time]').value.trim();
      var time = parseLyricTime(timestamp);
      if(time === null) return showAppNotice('Use minutes:seconds for each lyric time.','error');
      cues.push({time:time,text:cue.querySelector('[data-inline-text]').value.replace(/\r?\n/g,' ').trim(),stamp:timestamp});
    }
    cues.sort((a,b) => a.time-b.time);
    var lyrics = cleanSyncedLyrics(cues.filter(cue => cue.text).map(cue => `[${cue.stamp}] ${cue.text}`).join('\n'));
    var payload = {title:cleanSingleLine(fields.get('title'),120),version:normalizeVersionLabel(fields.get('version'),'v1'),notes:cleanMultiline(fields.get('notes'),12000),synced_lyrics:lyrics};
    for(var key of ['spotify','apple','youtube','soundcloud']) {
      var value = String(fields.get(key) || '').trim();
      if(value && !safeExternalUrl(value)) return showAppNotice('Listening links must use https.','error');
      payload[key + '_url'] = safeExternalUrl(value);
    }
    var button = form.querySelector('[type=submit]'), status = form.querySelector('[role=status]');
    button.disabled = true; status.textContent = 'saving…';
    try {
      var result = await supabaseClient.from('archive_assets').update(payload).eq('id',row.dataset.id).select('id').single();
      if(result.error) throw result.error;
      Object.entries({title:payload.title,ver:payload.version,notes:payload.notes,lyrics:lyrics,spotify:payload.spotify_url,apple:payload.apple_url,youtube:payload.youtube_url,soundcloud:payload.soundcloud_url}).forEach(([key,value]) => row.setAttribute('data-' + key,value || ''));
      var activeRow = activeMediaType === 'audio' ? audioQueue[queueIndex] : activeVisualRow;
      if(activeRow && canonicalRow(activeRow) === row) {
        renderMeta(row);
        updateNowPlayingDetails(row,row.dataset.type || 'audio');
        document.getElementById('pbTitle').textContent = payload.title;
        document.getElementById('fsTitle').textContent = payload.title;
      }
      status.textContent = 'saved';
      if(form.closest('.record-room')) {
        var room = form.closest('.record-room');
        var heading = room.querySelector('.world-title-heading h2');
        if(heading) heading.textContent = payload.title;
        var group = worldGroups().find(group => group.rows.some(item => canonicalRow(item) === row));
        if(group) room.querySelector('.record-panel').innerHTML = worldTabContent(group,activeWorldTab,group.audio.at(-1) || group.rows[0]);
      }
      showAppNotice('Recording saved.');
    } catch(error) { status.textContent = error.message || 'Could not save. Your edits are still here.'; }
    finally { button.disabled = false; }
  }

  async function saveLyricsFromPlayer() {
    if(!requireAdmin()) return;
    var row = activeMediaType === 'audio' && queueIndex >= 0 ? audioQueue[queueIndex] : currentBroadcastRow();
    var input = document.getElementById('lyricsQuickEdit');
    if(!row || !input) return;
    row = canonicalRow(row);
    var lyrics = cleanSyncedLyrics(input.value);
    row.setAttribute('data-lyrics', lyrics);
    var assetId = row.getAttribute('data-id');
    if(isRemoteReady && assetId) {
      var result = await supabaseClient.from('archive_assets').update({ synced_lyrics: lyrics }).eq('id', assetId);
      if(result.error && /synced_lyrics|schema cache|column/i.test(result.error.message || '')) {
        var status = document.getElementById('authStatus');
        if(status) status.textContent = 'add synced_lyrics column in supabase';
      } else if(result.error) {
        return alert(result.error.message);
      }
    }
    renderMeta(row);
    updateNowPlayingDetails(row, row.getAttribute('data-type') || activeMediaType);
  }

  function renderNotesHtml(notes) {
    var clean = String(notes || '').trim();
    if(!clean) return '<div class="notes-card notes-empty">no notes yet</div>';
    var paragraphs = clean.split(/\n{2,}/).map(part => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`).join('');
    return `<div class="notes-card">${paragraphs}</div>`;
  }

  function parseLyricTime(value) {
    var match = String(value || '').trim().match(/^(?:(\d+):)?(\d{1,2})(?:[.:](\d{1,3}))?$/);
    if(!match) return null;
    var minutes = Number(match[1] || 0);
    var seconds = Number(match[2] || 0);
    var fraction = match[3] ? Number('0.' + match[3].padEnd(3, '0').slice(0, 3)) : 0;
    return minutes * 60 + seconds + fraction;
  }

  function normalizeLyricGlow(value,lane) {
    var normalized = String(value || '').trim().toLowerCase();
    if(normalized === 'none') normalized = 'off';
    if(normalized === 'medium') normalized = 'normal';
    if(['off','soft','normal','high'].includes(normalized)) return normalized;
    return lane === 'effect' ? 'normal' : 'soft';
  }

  function normalizeLyricSpeed(value) {
    var normalized = String(value || '').trim().toLowerCase();
    if(normalized === 'none') normalized = 'still';
    if(['still','slow','normal','fast'].includes(normalized)) return normalized;
    return 'slow';
  }

  function normalizeLyricWordSpeed(value) {
    var normalized = String(value ?? '').trim().toLowerCase();
    if(['still','hold','0','0x'].includes(normalized)) return 0;
    var numeric = Number.parseFloat(normalized.replace(/x$/,''));
    if(!Number.isFinite(numeric)) return 1;
    return Math.round(Math.max(.35,Math.min(3,numeric)) * 100) / 100;
  }

  function lyricWordSpeedLabel(value) {
    var speed = normalizeLyricWordSpeed(value);
    if(speed === 0) return 'still';
    return `${String(speed).replace(/\.0+$/,'')}x`;
  }

  function parseLyricWordSpeeds(value) {
    var words = [];
    var pendingSpeed = 1;
    String(value || '').trim().split(/\s+/).filter(Boolean).forEach(token => {
      var word = token;
      var marker = word.match(/^\[(?:word|ws|word-speed)\s*:\s*(still|hold|(?:\d+(?:\.\d+)?|\.\d+)x?)\](.*)$/i);
      if(marker) {
        pendingSpeed = normalizeLyricWordSpeed(marker[1]);
        word = marker[2];
      }
      if(!word) return;
      words.push({ text:word,speed:pendingSpeed });
      pendingSpeed = 1;
    });
    return {
      text:words.map(word => word.text).join(' '),
      words
    };
  }

  function serializeLyricWordSpeeds(value,wordSettings) {
    var parsed = parseLyricWordSpeeds(value);
    var settings = Array.isArray(wordSettings) ? wordSettings : parsed.words;
    return parsed.words.map((word,index) => {
      var speed = normalizeLyricWordSpeed(settings[index]?.speed ?? word.speed);
      var marker = speed === 1 ? '' : `[word:${lyricWordSpeedLabel(speed)}]`;
      return `${marker}${word.text}`;
    }).join(' ');
  }

  function parseLyricDirectives(value,defaultLane) {
    var raw = String(value || '').trim();
    var lane = defaultLane || 'main';
    var glow = '';
    var speed = '';
    for(var index = 0; index < 8; index++) {
      var match = raw.match(/^\[([^\]]+)\]\s*/);
      if(!match) break;
      var directive = match[1].trim().toLowerCase();
      if(['adlib','bg','background','lead','main','effect'].includes(directive)) {
        lane = directive === 'background' ? 'bg' : directive;
      } else if(/^glow\s*:/.test(directive)) {
        glow = directive.split(':').slice(1).join(':').trim();
      } else if(/^(?:speed|motion)\s*:/.test(directive)) {
        speed = directive.split(':').slice(1).join(':').trim();
      } else {
        break;
      }
      raw = raw.slice(match[0].length).trim();
    }
    return {
      text:raw,
      lane,
      glow:normalizeLyricGlow(glow,lane),
      speed:normalizeLyricSpeed(speed)
    };
  }

  function parseSyncedLyrics(text) {
    var entries = [];
    cleanSyncedLyrics(text).split('\n').forEach(line => {
      var clean = line.trim();
      if(!clean) return;
      var bracket = clean.match(/^\[([^\]]+)\]\s*(.+)$/);
      var loose = clean.match(/^((?:(?:\d+:)?\d{1,2})(?:[.:]\d{1,3})?)\s+(.+)$/);
      var time = bracket ? parseLyricTime(bracket[1]) : (loose ? parseLyricTime(loose[1]) : null);
      var lyric = bracket ? bracket[2] : (loose ? loose[2] : clean);
      if(time === null || !lyric) return;
      lyric.split(/\s*\|\|\s*/).forEach((part, splitIndex) => {
        var raw = cleanSingleLine(part, 500);
        if(!raw) return;
        var directives = parseLyricDirectives(raw,splitIndex ? 'adlib' : 'main');
        raw = directives.text;
        if(!raw) return;
        var wordTiming = parseLyricWordSpeeds(raw);
        raw = wordTiming.text;
        if(!raw) return;
        var isPause = /^(\.{3,}|pause|instrumental)$/i.test(raw);
        entries.push({
          time,
          text:isPause ? '...' : raw,
          lane:directives.lane,
          glow:directives.glow,
          speed:directives.speed,
          words:isPause ? [] : wordTiming.words,
          isPause
        });
      });
    });
    return entries.sort((a, b) => a.time - b.time);
  }

  function groupSyncedLyrics(entries) {
    var groups = [];
    entries.forEach(entry => {
      var last = groups[groups.length - 1];
      if(last && Math.abs(last.time - entry.time) < 0.03) {
        last.lines.push(entry);
        last.isPause = last.isPause && entry.isPause;
      } else {
        groups.push({ time: entry.time, lines: [entry], isPause: entry.isPause });
      }
    });
    return groups;
  }

  function lyricDotsHtml() {
    return '<span class="lyric-dots" aria-label="instrumental pause"><i></i><i></i><i></i></span>';
  }

  function lyricWordTimingSchedule(line,startTime,nextTime) {
    var words = Array.isArray(line?.words) && line.words.length
      ? line.words.map(word => ({ text:String(word.text || ''),speed:normalizeLyricWordSpeed(word.speed) })).filter(word => word.text)
      : parseLyricWordSpeeds(line?.text || '').words;
    if(!words.length) return { duration:0,words:[] };
    var start = Math.max(0,Number(startTime) || 0);
    var available = Number.isFinite(Number(nextTime))
      ? Math.max(.7,Number(nextTime) - start - .08)
      : Math.max(1.4,Math.min(6,words.length * .42));
    var speedScale = { still:1,slow:1,normal:.86,fast:.68 }[normalizeLyricSpeed(line?.speed)] || 1;
    var duration = Math.max(.35,Math.min(available,Math.max(1.2,Math.min(6,words.length * .42))) * speedScale);
    var weights = words.map(word => {
      var base = Math.max(.72,Math.min(1.65,String(word.text).replace(/[^\p{L}\p{N}]/gu,'').length / 4 || .72));
      return base / (word.speed > 0 ? word.speed : 1);
    });
    var weightTotal = weights.reduce((sum,value) => sum + value,0) || 1;
    var elapsed = 0;
    return {
      duration,
      words:words.map((word,index) => {
        var wordStart = start + duration * (elapsed / weightTotal);
        elapsed += weights[index];
        var wordEnd = start + duration * (elapsed / weightTotal);
        return Object.assign({},word,{ start:wordStart,end:wordEnd,duration:wordEnd - wordStart,share:weights[index] / weightTotal });
      })
    };
  }

  function lyricFocusLineHtml(line,groupIndex,lineIndex) {
    return `<span class="lyrics-focus-line" data-lane="${escapeAttr(line.lane)}">${escapeHtml(line.text)}</span>`;
    /*
    var glow = normalizeLyricGlow(line.glow,line.lane);
    var speed = normalizeLyricSpeed(line.speed);
    var group = activeLyricGroups[groupIndex];
    var next = activeLyricGroups[groupIndex + 1];
    var schedule = lyricWordTimingSchedule(line,group.time,next?.time);
    if(!schedule.words.length) return '';
    var markup = schedule.words.map((word,index) => {
      var floatX = ((index + lineIndex * 2) % 5 - 2) * 2;
      var floatY = -6 - ((index + lineIndex) % 3) * 3;
      var motionScale = word.speed > 0 ? 1 / word.speed : 1;
      return `<span class="lyrics-focus-word" data-word-start="${word.start.toFixed(3)}" data-word-end="${word.end.toFixed(3)}" data-word-speed="${word.speed}" style="--word-order:${index};--word-float-x:${floatX}px;--word-float-y:${floatY}px;--word-duration:${(2.6 + index % 4 * .34).toFixed(2)}s;--word-speed-scale:${motionScale.toFixed(3)}">${escapeHtml(word.text)}</span>`;
    }).join('');
    return `<span class="lyrics-focus-line" data-lane="${escapeAttr(line.lane)}" data-glow="${escapeAttr(glow)}" data-speed="${escapeAttr(speed)}">${markup}</span>`;
    */
  }

  var lyricCenterFrame = 0;
  var lyricMotionFrame = 0;
  var lyricMotionLastFrame = 0;

  function centerActiveLyricGroup(index,immediate) {
    window.cancelAnimationFrame(lyricCenterFrame);
    lyricCenterFrame = window.requestAnimationFrame(function(){
      var panel = document.getElementById('lyricsFocusLines');
      var groups = panel ? panel.children : [];
      var target = groups[Math.max(0,Math.min(groups.length - 1,index))];
      if(!panel || !target || !panel.clientHeight) return;
      panel.style.setProperty('--rail-half', Math.ceil(panel.clientHeight / 2) + 'px');
      var top = Math.max(0,panel.scrollTop + target.getBoundingClientRect().top - panel.getBoundingClientRect().top - (panel.clientHeight - target.offsetHeight) / 2);
      var reduced = archiveSettings?.motion === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollTo({ top,behavior:immediate || reduced ? 'instant' : 'smooth' });
    });
  }

  function updateActiveLyricWordProgress(time) {
    var group = document.querySelector('.lyrics-focus-group.active');
    if(!group) return;
    group.querySelectorAll('.lyrics-focus-word').forEach(word => {
      var start = Number(word.getAttribute('data-word-start')) || 0;
      var end = Math.max(start + .08,Number(word.getAttribute('data-word-end')) || start + .2);
      var progress = Math.max(0,Math.min(1,(time - start) / (end - start)));
      var value = progress.toFixed(3);
      if(word.style.getPropertyValue('--word-progress') === value) return;
      word.style.setProperty('--word-progress',value);
      word.classList.toggle('is-sung',progress >= 1);
      word.classList.toggle('is-current',progress > 0 && progress < 1);
    });
  }

  function runLyricMotion(frameTime) {
    lyricMotionFrame = 0;
    var fs = document.getElementById('fsPlayer');
    if(document.hidden || !fs?.classList.contains('active') || !fs.classList.contains('lyrics-focus') || !currentAudio) return;
    var interval = archiveSettings?.motion === 'off' ? 80 : (isCompactVisual ? 52 : 36);
    if(frameTime - lyricMotionLastFrame >= interval) {
      lyricMotionLastFrame = frameTime;
      updateLyricsDisplay(currentAudio.currentTime);
      updateActiveLyricWordProgress(currentAudio.currentTime);
    }
    if(!currentAudio.paused && !currentAudio.ended) lyricMotionFrame = window.requestAnimationFrame(runLyricMotion);
  }

  function scheduleLyricMotion() {
    if(!lyricMotionFrame) lyricMotionFrame = window.requestAnimationFrame(runLyricMotion);
  }

  document.addEventListener('visibilitychange',function(){
    if(!document.hidden) { scheduleLyricMotion(); scheduleVisualizer(); }
  });

  function renderLyricsHtml(lyrics) {
    var groups = groupSyncedLyrics(lyrics);
    if(!groups.length) return '<div class="notes-card notes-empty">no synced lyrics yet. add lines like [0:12.30] lyric line.</div>';
    return '<div class="lyrics-mini" id="lyricsMiniList">' + groups.map((group, index) =>
      `<button class="lyrics-line${group.isPause ? ' pause' : ''}" type="button" data-lyric-index="${index}" onclick="seekToLyricGroup(${index})"><time>${fmt(group.time)}</time><span class="lyrics-mini-text">${group.isPause ? lyricDotsHtml() : group.lines.map(line => `<span data-lane="${escapeAttr(line.lane)}">${escapeHtml(line.text)}</span>`).join('')}</span></button>`
    ).join('') + '</div>';
  }

  function renderLyricsForRow(row) {
    activeLyrics = parseSyncedLyrics(row ? row.getAttribute('data-lyrics') : '');
    activeLyricGroups = groupSyncedLyrics(activeLyrics);
    activeLyricIndex = -1;
    updateLyricsArtwork(row);
    var panel = document.getElementById('lyricsFocusLines');
    if(panel) {
      panel.innerHTML = activeLyricGroups.length
        ? activeLyricGroups.map((group, index) => `<button class="lyrics-focus-group${group.isPause ? ' pause' : ''}" type="button" data-lyric-index="${index}" onclick="seekToLyricGroup(${index})">${group.isPause ? lyricDotsHtml() : group.lines.map((line,lineIndex) => lyricFocusLineHtml(line,index,lineIndex)).join('')}</button>`).join('')
        : '<div class="lyrics-empty-focus">no synced lyrics for this track yet.</div>';
    }
    var editButton = document.getElementById('lyricsInlineEditButton');
    if(editButton) editButton.remove();
    if(panel && row && isAdmin) panel.insertAdjacentHTML('afterend','<button id="lyricsInlineEditButton" class="inline-lyrics-edit" type="button" onclick="openPlayerInlineEditor()">edit lyrics &amp; notes</button>');
    document.querySelectorAll('.lyrics-toggle').forEach(btn => btn.classList.toggle('has-lyrics', Boolean(activeLyricGroups.length)));
    updateLyricsDisplay(currentAudio ? currentAudio.currentTime : 0, true);
  }

  function updateLyricsDisplay(time, force) {
    if(!activeLyricGroups.length) {
      activeLyricIndex = -1;
      document.querySelectorAll('.lyrics-line.active,.lyrics-focus-group.active').forEach(line => line.classList.remove('active'));
      return;
    }
    var low = 0, high = activeLyricGroups.length;
    while(low < high) {
      var mid = (low + high) >>> 1;
      if(activeLyricGroups[mid].time <= time + .04) low = mid + 1;
      else high = mid;
    }
    var index = low - 1;
    if(index === activeLyricIndex && !force) return;
    var previous = activeLyricIndex;
    activeLyricIndex = index;
    var mini = document.getElementById('lyricsMiniList');
    mini?.children[previous]?.classList.remove('active');
    mini?.children[index]?.classList.add('active');
    var groups = document.getElementById('lyricsFocusLines')?.children || [];
    var first = force ? 0 : Math.max(0,Math.min(previous,index));
    var last = force ? groups.length - 1 : Math.max(previous,index);
    for(var i = first; i <= last && i < groups.length; i++) {
      var group = groups[i];
      group.classList.toggle('active', i === index);
      group.classList.toggle('past', i < index);
      group.classList.toggle('future', i > index);
      group.querySelectorAll('.lyrics-focus-word').forEach(word => {
        if(i < index) word.style.setProperty('--word-progress','1');
        else if(i > index || index < 0) word.style.setProperty('--word-progress','0');
      });
    }
    var activeMini = mini?.children[index];
    if(activeMini && mini.clientHeight && !document.getElementById('fsPlayer')?.classList.contains('lyrics-focus')) {
      mini.scrollTop += activeMini.getBoundingClientRect().top - mini.getBoundingClientRect().top - (mini.clientHeight-activeMini.offsetHeight)/2;
    }
    centerActiveLyricGroup(index < 0 ? 0 : index,Boolean(force));
    updateActiveLyricWordProgress(time);
  }

  function seekToLyricGroup(index) {
    var group = activeLyricGroups[index];
    if(!group || !currentAudio || !currentAudio.duration) return;
    currentAudio.currentTime = Math.max(0, group.time);
    updateTime();
    if(currentAudio.paused) syncCurrentAudioState();
  }

  function updateLyricsArtwork(row) {
    var wrap = document.querySelector('.listening-cover');
    var img = document.getElementById('lyricsFocusArt');
    var title = document.getElementById('lyricsFocusTitle');
    var sub = document.getElementById('lyricsFocusSub');
    if(!wrap || !img) return;
    var src = row ? (row.getAttribute('data-cover') || row.getAttribute('data-img-src') || '') : '';
    if(title) title.textContent = row ? (row.getAttribute('data-title') || 'untitled') : '--';
    if(sub) sub.textContent = row ? `${row.getAttribute('data-sub') || 'archive'} / ${row.getAttribute('data-ver') || 'version'}` : 'angel / akrasia archive';
    if(src) {
      img.src = src;
      wrap.classList.add('has-art');
    } else {
      img.removeAttribute('src');
      wrap.classList.remove('has-art');
    }
  }

  function toggleLyricsFocus(force) {
    if(activeMediaType !== 'audio') return;
    var fs = document.getElementById('fsPlayer');
    var next = force === undefined ? !fs.classList.contains('lyrics-focus') : Boolean(force);
    fs.classList.toggle('lyrics-focus', next);
    document.querySelectorAll('.lyrics-toggle').forEach(btn => btn.classList.toggle('active', next));
    if(next) {
      closeNowInfo();
      fs.classList.add('active');
      setAppSection('lyrics');
      updateLyricsDisplay(currentAudio ? currentAudio.currentTime : 0, true);
      scheduleLyricMotion();
      resizeCanvas();
    } else if(fs.classList.contains('active')) {
      setAppSection('now playing');
    }
  }

  function openLyricsFullscreen() {
    if(activeMediaType !== 'audio') return openMiniPlayerFullscreen();
    document.getElementById('fsPlayer').classList.add('active');
    toggleLyricsFocus(true);
  }

  function updateNowPlayingDetails(row, type) {
    var title = row.getAttribute('data-title') || 'untitled';
    var mood = row.getAttribute('data-mood') || 'raw';
    var moodColor = songAccentForRow(row);
    applySongAccent(moodColor);
    var source = row.getAttribute('data-file-url') || row.getAttribute('data-file') || row.getAttribute('data-img-src') || row.getAttribute('data-video-src') ? 'indexed' : 'placeholder';
    var qText = '--';
    var nextText = 'none';
    if(type === 'audio') {
      var pos = audioQueue.findIndex(item => item === row);
      if(pos !== -1) {
        qText = `${pos + 1}/${audioQueue.length}`;
        if(audioQueue[pos + 1]) nextText = audioQueue[pos + 1].getAttribute('data-title') || 'next';
      }
    } else {
      qText = type;
    }
    document.getElementById('fsStateBadge').textContent = type === 'audio' ? 'playing' : (type === 'image' ? 'viewing' : 'previewing');
    document.getElementById('fsTypeBadge').textContent = type;
    document.getElementById('fsMoodBadge').textContent = mood;
    document.documentElement.style.setProperty('--active-mood-color', moodColor);
    document.getElementById('fsQueuePos').textContent = qText;
    document.getElementById('fsSource').textContent = source;
    document.getElementById('fsNextUp').textContent = nextText;
    document.getElementById('fsTitle').title = title;
    updateMiniPlayerArtwork(row, type);
    updateMiniPlayerNotes(row);
  }

  function updateMiniPlayerNotes(row) {
    var notesText = document.getElementById('pbNotesText');
    if(!notesText || !row) return;
    var notes = String(row.getAttribute('data-notes') || '').trim().replace(/\s+/g, ' ');
    notesText.textContent = notes || 'no notes yet';
    notesText.parentElement.classList.toggle('has-notes', Boolean(notes));
    notesText.parentElement.title = notes || 'Open notes and metadata';
  }

  function updateMiniPlayerArtwork(row, type) {
    var artwork = document.getElementById('pbCover');
    var placeholder = document.getElementById('pbCoverPlaceholder');
    var bar = document.getElementById('playerBar');
    if(!artwork || !placeholder || !bar || !row) return;
    var title = String(row.getAttribute('data-title') || type || 'akrasia').trim();
    var initials = title.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word.charAt(0)).join('').toLowerCase() || 'ak';
    placeholder.textContent = initials;
    var source = type === 'image'
      ? (row.getAttribute('data-img-src') || row.getAttribute('data-cover') || '')
      : (row.getAttribute('data-cover') || '');
    var identity = row.getAttribute('data-id') || row.getAttribute('data-name') || title;
    var token = `${type}:${identity}:${source}`;
    bar.setAttribute('data-artwork-token', token);
    artwork.classList.remove('active');
    artwork.onload = function() {
      if(bar.getAttribute('data-artwork-token') !== token) return;
      artwork.classList.add('active');
    };
    artwork.onerror = function() {
      if(bar.getAttribute('data-artwork-token') !== token) return;
      artwork.classList.remove('active');
      artwork.removeAttribute('src');
      refreshMiniPlayerArtwork(row, type, source, token);
    };
    if(!source) {
      artwork.removeAttribute('src');
      return;
    }
    artwork.src = source;
  }

  async function refreshMiniPlayerArtwork(row, type, failedSource, token) {
    if(!row || !supabaseClient || !isRemoteReady) return;
    var path = type === 'image'
      ? row.getAttribute('data-storage-path')
      : row.getAttribute('data-cover-storage-path');
    if(!path || row.getAttribute('data-player-art-failed-source') === failedSource) return;
    row.setAttribute('data-player-art-failed-source', failedSource);
    var result;
    try {
      result = await supabaseClient.storage.from(STORAGE_BUCKET).createSignedUrl(path, 21600);
    } catch(error) {
      return;
    }
    var source = result && !result.error && result.data ? result.data.signedUrl : '';
    if(!source || document.getElementById('playerBar')?.getAttribute('data-artwork-token') !== token) return;
    var id = row.getAttribute('data-id');
    var matches = id
      ? Array.from(document.querySelectorAll(`.frow[data-id="${cssEscape(id)}"]`))
      : [row];
    matches.forEach(item => {
      item.removeAttribute('data-player-art-failed-source');
      if(type === 'image') {
        item.setAttribute('data-img-src', source);
        item.setAttribute('data-file-url', source);
      } else {
        item.setAttribute('data-cover', source);
        item.setAttribute('data-cover-url', source);
      }
    });
    if(type === 'image') {
      var stageImage = document.querySelector('#fsMediaStage > img');
      if(stageImage) stageImage.src = source;
    }
    updateMiniPlayerArtwork(row, type);
  }

  function syncMiniPlayerMediaMode(type) {
    var bar = document.getElementById('playerBar');
    if(!bar) return;
    var visual = type === 'image' || type === 'video';
    bar.classList.toggle('media-preview', visual);
    bar.classList.toggle('image-preview', type === 'image');
    bar.classList.toggle('video-preview', type === 'video');
    bar.setAttribute('data-media-type', type || 'audio');
    var expand = bar.querySelector('.fs-toggle');
    var close = document.getElementById('pbClose');
    if(expand) {
      expand.title = visual ? `Open ${type} viewer` : 'Expand';
      expand.setAttribute('aria-label', expand.title);
    }
    if(close) {
      close.title = visual ? `Close ${type} preview` : 'Close player';
      close.setAttribute('aria-label', close.title);
    }
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, '&#96;');
  }

  function cssEscape(value) {
    if(window.CSS && CSS.escape) return CSS.escape(value);
    return String(value || '').replace(/["\\]/g, '\\$&');
  }

  function moodColorFor(mood) {
    var key = String(mood || '').toLowerCase();
    var defaults = { ambient:'#8fb7ff', aggressive:'#ff4f4f', raw:'#d8d8d8', text:'#ffffff' };
    return defaults[key] || '#ffffff';
  }

  function buildQueue(requestedRow) {
    var scope = (activeFilter === 'all') ? document.querySelectorAll('[data-batch-target] .frow[data-type="audio"], [data-root-target] > .frow[data-type="audio"]') : document.querySelectorAll('#smartFilterList .frow[data-type="audio"]');
    audioQueue = activeFilter === 'all' ? Array.from(scope) : Array.from(scope,canonicalRow);
    if(requestedRow && !audioQueue.includes(requestedRow)) audioQueue = baseRows().filter(row => row.dataset.type === 'audio');
    renderQueueList();
  }

  function renderQueueList() {
    var qList = document.getElementById('queueList'); qList.innerHTML = '';
    audioQueue.forEach((row, i) => {
      var el = document.createElement('div');
      el.className = 'queue-item' + (i === queueIndex ? ' active' : '');
      el.innerHTML = `<span>${i+1}. ${escapeHtml(row.getAttribute('data-title') || 'untitled')}</span> <span style="opacity:0.5">${escapeHtml(row.getAttribute('data-sub') || 'root')} / ${escapeHtml(row.getAttribute('data-ver') || 'v1')}</span>`;
      el.onclick = () => playTrackFromQueue(i);
      qList.appendChild(el);
    });
  }

  function playTrackFromQueue(index) {
    if(index < 0 || index >= audioQueue.length) return;
    if(!applyingLiveState) leaveLiveViewForArchivePlayback();
    activeMediaType = 'audio';
    activeVisualRow = null;
    syncMiniPlayerMediaMode('audio');
    document.getElementById('fsPlayer').classList.remove('media-mode', 'image-mode', 'video-mode');
    document.getElementById('fsPlayer').classList.add('audio-mode');
    closeNowInfo();
    if(document.getElementById('fsPlayer').classList.contains('active')) setAppSection('now playing');
    else restoreUnderlyingSection();
    queueIndex = index; var row = audioQueue[queueIndex];
    animateTrackSwap();
    document.querySelectorAll('.frow.playing').forEach(r => r.classList.remove('playing'));
    row.classList.add('playing');
    
    var comboSub = `${row.getAttribute('data-sub')} / ${row.getAttribute('data-ver')}`;

    document.getElementById('pbTitle').textContent = row.getAttribute('data-title'); 
    document.getElementById('fsTitle').textContent = row.getAttribute('data-title');
    document.getElementById('pbSub').textContent = comboSub; 
    document.getElementById('fsSub').textContent = comboSub;
    document.getElementById('playerBar').classList.add('active');
    renderFullscreenMedia(row, 'audio');
    renderLyricsForRow(row);
    resetAudioProgress();
    
    var cover = row.getAttribute('data-cover');
    var fsCover = document.getElementById('fsCover');
    if(cover) { fsCover.src = cover; fsCover.classList.add('active'); } 
    else { fsCover.src = ''; fsCover.classList.remove('active'); }
    readCoverColor(cover, row.getAttribute('data-mood-color'), songAccentSeedForRow(row));

    renderQueueList();
    updateNowPlayingDetails(row, 'audio');
    renderMeta(row);

    if(currentAudio) {
      stopArchiveEndFade(true);
      currentAudio.pause();
      currentAudio.removeAttribute('src');
    }

    var file = rowMediaUrl(row);
    loadWaveformForAudio(file, row.getAttribute('data-id') || row.getAttribute('data-name') || file || row.getAttribute('data-title'));
    if(file) {
      var historyResumeApplied = false;
      function startRecording(direct) {
        var trackAudio = createArchiveAudio(file, direct);
        currentAudio = trackAudio;
        trackAudio.loop = isLooping;
        syncCurrentAudioState();
        if(!direct) setupWebAudio(trackAudio);
        trackAudio.addEventListener('loadedmetadata', () => { if(currentAudio === trackAudio) { if(!historyResumeApplied) { resumeListeningPosition(row,trackAudio); historyResumeApplied = true; } updateTime(); } }, { once: true });
        trackAudio.addEventListener('timeupdate', () => { if(currentAudio === trackAudio) { updateTime(); updateArchiveEndFade(trackAudio); recordListeningState(row); } });
        trackAudio.addEventListener('ended', () => { if(currentAudio === trackAudio) { stopArchiveEndFade(true); handleTrackEnd(); } });
        trackAudio.addEventListener('play', () => { if(currentAudio === trackAudio) { syncCurrentAudioState(); updateArchiveEndFade(trackAudio); } });
        trackAudio.addEventListener('pause', () => { if(currentAudio === trackAudio) { stopArchiveEndFade(true); syncCurrentAudioState(); } });
        if(trackAudio.readyState >= 1 && !historyResumeApplied) { resumeListeningPosition(row,trackAudio); historyResumeApplied = true; }
        if(!direct && audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        trackAudio.play().then(() => {
          if(currentAudio !== trackAudio) { trackAudio.pause(); return; }
          syncCurrentAudioState();
          try { trackPlayCount(row); maybeBroadcastLiveRow(row); } catch(error) { console.error('Playback bookkeeping failed:', error); }
        }, e => {
          if(currentAudio !== trackAudio) return;
          if(!direct && e.name !== 'NotAllowedError' && e.name !== 'AbortError') {
            trackAudio.pause();
            trackAudio.removeAttribute('src');
            trackAudio.load();
            startRecording(true);
            return;
          }
          syncCurrentAudioState(); showAppNotice('Unable to play this recording. Check the media connection.','error'); maybeBroadcastLiveRow(row, { playing: false });
        });
      }
      startRecording(false);
    } else {
      currentAudio = null; setPlayIcon(true); setPlayingState(false); showAppNotice('This recording has no audio file available.','error');
    }
    resizeCanvas();
  }

  function handleTrackEnd() {
    stopArchiveEndFade(true);
    if(isLooping) return;
    if(queueIndex < audioQueue.length - 1) playTrackFromQueue(queueIndex + 1);
    else { setPlayIcon(true); setPlayingState(false); }
  }

  function playNextTrack() { if(queueIndex < audioQueue.length - 1) playTrackFromQueue(queueIndex + 1); }
  function playPrevTrack() { if(queueIndex > 0) playTrackFromQueue(queueIndex - 1); }
  function createArchiveAudio(url, direct) {
    var audio = new Audio();
    if(!direct) audio.crossOrigin = 'anonymous';
    audio.preload = 'metadata';
    if(url) audio.src = url;
    return audio;
  }
  function toggleCurrentPlayback() {
    if(isLiveFollower && document.getElementById('liveRoom').classList.contains('active')) return;
    if(activeMediaType !== 'audio' || !currentAudio) return;
    if(currentAudio.paused) {
      if(audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      setPlayIcon(false);
      setPlayingState(true);
      currentAudio.play()
        .then(() => { syncCurrentAudioState(); maybeBroadcastLiveRow(audioQueue[queueIndex]); })
        .catch(() => { syncCurrentAudioState(); maybeBroadcastLiveRow(audioQueue[queueIndex], { playing: false }); });
    } else {
      setPlayIcon(true);
      setPlayingState(false);
      currentAudio.pause();
      syncCurrentAudioState();
      maybeBroadcastLiveRow(audioQueue[queueIndex], { playing: false });
    }
  }

  document.getElementById('pbNext').onclick = playNextTrack;
  document.getElementById('pbPrev').onclick = playPrevTrack;
  document.getElementById('fsNext').onclick = playNextTrack;
  document.getElementById('fsPrev').onclick = playPrevTrack;
  
  var btnLoop = document.getElementById('pbLoop');
  btnLoop.onclick = () => { isLooping = !isLooping; btnLoop.classList.toggle('active', isLooping); if(currentAudio) currentAudio.loop = isLooping; };
  
  document.getElementById('pbPlay').onclick = toggleCurrentPlayback;
  document.getElementById('fsPlay').onclick = toggleCurrentPlayback;

  document.addEventListener('keydown', function(e) {
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if(['input','textarea','select'].includes(tag) || (e.target && e.target.isContentEditable)) return;
    var fsActive = document.getElementById('fsPlayer').classList.contains('active');
    var timelineActive = document.getElementById('timelinePanel').classList.contains('active');
    if(e.key === 'Escape') {
      if(fsActive) {
        var fs = document.getElementById('fsPlayer');
        if(fs.classList.contains('lyrics-focus')) { toggleLyricsFocus(false); return; }
        if(fs.classList.contains('info-open')) { closeNowInfo(); return; }
        toggleFullscreen();
        return;
      }
      var activeViewport = document.querySelector('.viewport-overlay.active');
      if(activeViewport) {
        closeViewport(activeViewport.id);
        return;
      }
      if(timelineActive) { closeTimelineView(); return; }
    }
    if(!fsActive) return;
    if(isLiveFollower && [' ','Space','ArrowRight','ArrowLeft'].includes(e.key) || (isLiveFollower && e.code === 'Space')) {
      e.preventDefault();
      return;
    }
    if(e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      toggleCurrentPlayback();
    } else if(e.key === 'ArrowRight') {
      e.preventDefault();
      if(activeMediaType === 'audio') playNextTrack();
    } else if(e.key === 'ArrowLeft') {
      e.preventDefault();
      if(activeMediaType === 'audio') playPrevTrack();
    }
  });

  document.getElementById('pbClose').onclick = () => {
    exitLiveFollowerMode();
    toggleLyricsFocus(false);
    document.getElementById('playerBar').classList.remove('active'); document.getElementById('fsPlayer').classList.remove('active');
    stopArchiveEndFade(true);
    if(currentAudio) currentAudio.pause();
    setPlayingState(false);
    document.getElementById('fsMediaStage').innerHTML = '';
    document.getElementById('fsMediaStage').classList.remove('active');
    document.getElementById('visualizerCanvas').classList.remove('hidden');
    document.getElementById('pbFill').style.width = '0%';
    document.getElementById('fsFill').style.width = '0%';
    document.getElementById('pbTime').textContent = '00:00 / 00:00';
    document.getElementById('fsTime').textContent = '00:00 / 00:00';
    document.querySelectorAll('.frow.playing').forEach(r => r.classList.remove('playing'));
    activeLyrics = []; activeLyricGroups = []; activeLyricIndex = -1; renderLyricsForRow(null);
    currentAudio = null; queueIndex = -1; activeMediaType = 'audio'; syncMiniPlayerMediaMode('audio'); document.documentElement.style.setProperty('--reactive-pulse', '0'); setReactiveColor(reactiveBase); restoreUnderlyingSection(); viewerOrigin = 'archive'; syncViewerExitControl();
  };

  var miniPlayerTouchStartY = null;
  var miniPlayerSwipeHandled = false;
  function openMiniPlayerFullscreen() {
    if(isLiveFollower) {
      openLiveRoom();
      return;
    }
    exitLiveFollowerMode();
    var fs = document.getElementById('fsPlayer');
    if(fs.classList.contains('active')) return;
    openAnimatedSurface(fs);
    setAppSection(activeMediaType === 'audio' ? 'now playing' : `${activeMediaType} viewer`);
    resizeCanvas();
  }
  document.getElementById('playerBar').addEventListener('touchstart', function(event) {
    if(!window.matchMedia('(max-width: 980px)').matches) return;
    miniPlayerTouchStartY = event.touches && event.touches[0] ? event.touches[0].clientY : null;
    miniPlayerSwipeHandled = false;
  }, { passive:true });
  document.getElementById('playerBar').addEventListener('touchend', function(event) {
    if(miniPlayerTouchStartY === null || !event.changedTouches || !event.changedTouches[0]) return;
    var distance = event.changedTouches[0].clientY - miniPlayerTouchStartY;
    miniPlayerTouchStartY = null;
    if(distance < -30) {
      miniPlayerSwipeHandled = true;
      openMiniPlayerFullscreen();
    }
  }, { passive:true });
  document.getElementById('playerBar').addEventListener('click', function(event) {
    if(!window.matchMedia('(max-width: 980px)').matches) return;
    if(miniPlayerSwipeHandled) { miniPlayerSwipeHandled = false; return; }
    if(event.target.closest('button,.pb-progress-container')) return;
    openMiniPlayerFullscreen();
  });

  function setPlayIcon(isPaused) {
    var icon = isPaused
      ? '<path d="M9 7l7 5-7 5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path d="M9 5v14M15 5v14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>';
    document.getElementById('pbIcon').innerHTML = icon;
    document.getElementById('fsIcon').innerHTML = icon;
  }

  function syncCurrentAudioState() {
    var isPlaying = Boolean(currentAudio && !currentAudio.paused && !currentAudio.ended);
    setPlayIcon(!isPlaying);
    setPlayingState(isPlaying);
    if(isPlaying) { scheduleLyricMotion(); scheduleVisualizer(); }
  }

  function setPlayingState(isPlaying) {
    document.getElementById('fsPlayer').classList.toggle('is-playing', isPlaying);
    if(activeMediaType === 'audio') {
      document.getElementById('fsStateBadge').textContent = isPlaying ? 'playing' : 'paused';
    }
  }

  function animateTrackSwap() {
    var fs = document.getElementById('fsPlayer');
    fs.classList.remove('track-swap');
    void fs.offsetWidth;
    fs.classList.add('track-swap');
  }
  function fmt(time) { if(isNaN(time)) return "00:00"; var m = Math.floor(time/60), s = Math.floor(time%60); return (m<10?'0':'')+m+':'+(s<10?'0':'')+s; }

  function setProgressDisplay(percent, text) {
    var safeNumber = Math.max(0, Math.min(100, Number(percent) || 0));
    activeProgressPercent = safeNumber;
    var safePercent = safeNumber + '%';
    var pbFill = document.getElementById('pbFill');
    var fsFill = document.getElementById('fsFill');
    pbFill.style.width = safePercent;
    fsFill.style.width = safePercent;
    [pbFill, fsFill].forEach(fill => {
      fill.style.setProperty('--progress-percent', safePercent);
      var track = fill.closest('.pb-progress');
      if(track) track.style.setProperty('--progress-percent', safePercent);
    });
    document.getElementById('pbTime').textContent = text;
    document.getElementById('fsTime').textContent = text;
    if(activeMediaType === 'audio') drawActiveWaveforms();
  }

  function resetAudioProgress() {
    clearInterval(window.mockTimer);
    setProgressDisplay(0, '00:00 / 00:00');
  }

  function loadWaveformForAudio(url, key) {
    key = key || url || 'unknown';
    activeWaveformKey = key;
    if(waveformCache.has(key)) {
      activeWaveformPeaks = waveformCache.get(key);
      drawActiveWaveforms();
      return;
    }
    var fallback = fallbackWaveformPeaks(key);
    waveformCache.set(key, fallback);
    if(activeWaveformKey === key) {
      activeWaveformPeaks = fallback;
      drawActiveWaveforms();
    }
  }

  function normalizePeaks(peaks) {
    var max = Math.max(0.1, ...peaks);
    return peaks.map(value => Math.max(0.055, Math.min(1, value / max)));
  }

  function fallbackWaveformPeaks(seed) {
    var text = String(seed || 'akrasia');
    var hash = 2166136261;
    for(var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    var peaks = [];
    var value = hash >>> 0;
    for(var index = 0; index < 180; index++) {
      value = Math.imul(value ^ (value >>> 15), 2246822507) >>> 0;
      var noise = (value % 1000) / 1000;
      var envelope = Math.sin((index / 179) * Math.PI);
      var wave = 0.24 + Math.abs(Math.sin(index * 0.19 + (hash % 19))) * 0.46 + noise * 0.34;
      peaks.push(Math.max(0.06, wave * (0.36 + envelope * 0.82)));
    }
    return normalizePeaks(peaks);
  }

  function drawActiveWaveforms() {
    if(activeMediaType !== 'audio') return;
    var peaks = activeWaveformPeaks || fallbackWaveformPeaks(activeWaveformKey || 'empty');
    drawWaveformCanvas(document.getElementById('pbWaveform'), peaks, activeProgressPercent);
    drawWaveformCanvas(document.getElementById('fsWaveform'), peaks, activeProgressPercent);
    if(typeof updateEnrichmentLyricFlow === 'function') updateEnrichmentLyricFlow();
  }

  function drawWaveformCanvas(canvasEl, peaks, progress) {
    if(!canvasEl || !peaks || !peaks.length) return;
    var rect = canvasEl.getBoundingClientRect();
    var width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio));
    var height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio));
    if(canvasEl.width !== width || canvasEl.height !== height) {
      canvasEl.width = width;
      canvasEl.height = height;
    }
    var ctx = canvasEl.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    var playedX = width * Math.max(0, Math.min(100, progress || 0)) / 100;
    var gap = Math.max(1, Math.floor(width / peaks.length * 0.35));
    var barW = Math.max(1, Math.floor(width / peaks.length) - gap);
    var center = height / 2;
    for(var i = 0; i < peaks.length; i++) {
      var x = Math.floor(i * width / peaks.length);
      var h = Math.max(2, peaks[i] * height * 0.82);
      ctx.fillStyle = x <= playedX ? '#ffffff' : 'rgba(255,255,255,0.34)';
      roundRect(ctx, x, center - h / 2, barW, h, Math.min(barW, 3));
      ctx.fill();
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function updateTime() {
    if(!currentAudio || !currentAudio.duration) return;
    var c = currentAudio.currentTime, d = currentAudio.duration;
    setProgressDisplay(c / d * 100, fmt(c) + ' / ' + fmt(d));
    updateLyricsDisplay(c);
  }

  function updateTimeMock() {
    var c = 0, d = 180; clearInterval(window.mockTimer);
    var tick = 0;
    window.mockTimer = setInterval(() => {
      if(!currentAudio || currentAudio.paused) return;
      tick++;
      if(tick % 4 === 0) c++;
      if(c>d) handleTrackEnd();
      setProgressDisplay(c / d * 100, fmt(c) + ' / ' + fmt(d));
      updateLyricsDisplay(c);
      var pulse = 0.14 + Math.abs(Math.sin(tick * 0.36)) * (isCompactVisual ? 0.22 : 0.18);
      document.documentElement.style.setProperty('--reactive-pulse', pulse.toFixed(3));
    }, 250);
  }

  function applyScrubPosition(e, scrubberId) {
    if(!currentAudio || !currentAudio.duration) return;
    var scrubber = document.getElementById(scrubberId || 'pbScrubber');
    if(!scrubber) return;
    var rect = scrubber.getBoundingClientRect();
    var clientX = e.clientX;
    if(clientX === undefined && e.touches && e.touches[0]) clientX = e.touches[0].clientX;
    var ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    currentAudio.currentTime = ratio * currentAudio.duration;
    updateTime();
    updateArchiveEndFade(currentAudio);
  }

  function setupScrubberDrag(scrubberId) {
    var scrubber = document.getElementById(scrubberId);
    if(!scrubber) return;
    scrubber.addEventListener('pointerdown', function(e) {
      if(isLiveFollower) return;
      if(!currentAudio || !currentAudio.duration) return;
      e.preventDefault();
      scrubber.classList.add('dragging');
      scrubber.setPointerCapture(e.pointerId);
      applyScrubPosition(e, scrubberId);
    });
    scrubber.addEventListener('pointermove', function(e) {
      if(!scrubber.classList.contains('dragging')) return;
      e.preventDefault();
      applyScrubPosition(e, scrubberId);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
      scrubber.addEventListener(type, function() {
        scrubber.classList.remove('dragging');
      });
    });
  }

  setupScrubberDrag('pbScrubber');
  setupScrubberDrag('fsScrubber');

  function setupWebAudio(audio) {
    if(!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var lowPowerVisual = isCompactVisual || document.documentElement.dataset.interfacePerformance === 'lite';
      analyser = audioCtx.createAnalyser(); analyser.fftSize = lowPowerVisual ? 128 : 256;
      analyser.smoothingTimeConstant = 0.88;
      dataArray = new Uint8Array(analyser.frequencyBinCount); scheduleVisualizer();
    }
    if(sourceNode) {
      try { sourceNode.disconnect(); } catch(error) {}
    }
    try {
      sourceNode = audioSourceNodes.get(audio);
      if(!sourceNode) {
        sourceNode = audioCtx.createMediaElementSource(audio);
        audioSourceNodes.set(audio, sourceNode);
      }
      sourceNode.connect(analyser);
      if(!analyserConnected) {
        analyser.connect(audioCtx.destination);
        analyserConnected = true;
      }
    } catch(error) {
      sourceNode = null;
      setPlayIcon(true);
      setPlayingState(false);
    }
  }

  var visualFrameHandle = 0;
  function scheduleVisualizer() {
    if(!visualFrameHandle && !document.hidden && analyser && currentAudio && (!currentAudio.paused || visualFade > 0)) {
      visualFrameHandle = requestAnimationFrame(drawVisualizer);
    }
  }
  function drawVisualizer(frameTime) {
    visualFrameHandle = 0;
    if(document.hidden) return;
    scheduleVisualizer();
    if(document.body.classList.contains('settings-open')) return;
    if(!analyser || !currentAudio) return;
    var visualPlayer = document.getElementById('fsPlayer');
    var visualizerVisible = visualPlayer?.classList.contains('active') && !visualPlayer.classList.contains('lyrics-focus') && !canvas.classList.contains('hidden');
    var lowPowerVisual = isCompactVisual || document.documentElement.dataset.interfacePerformance === 'lite';
    var visualFrameInterval = visualizerVisible ? (lowPowerVisual ? 80 : 50) : 180;
    if(frameTime && frameTime - visualLastFrame < visualFrameInterval) return;
    if(frameTime) visualLastFrame = frameTime;
    if(currentAudio.paused) {
      if(visualFade <= 0) return;
      var fadeRate = isCompactVisual ? 0.965 : 0.982;
      visualFade *= fadeRate;
      reactivePulseLevel *= fadeRate;
      visualEnergy *= 0.965;
      visualBass *= 0.965;
      visualBeat *= 0.94;
      if(visualizerVisible) {
        canvasCtx.save();
        canvasCtx.globalCompositeOperation = 'destination-in';
        canvasCtx.fillStyle = `rgba(0,0,0,${fadeRate})`;
        canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
        canvasCtx.restore();
      }
      applyReactiveCssFrame(reactivePulseLevel, null, frameTime);
      if(visualFade < 0.012) {
        visualFade = 0;
        reactivePulseLevel = 0;
        visualEnergy = 0;
        visualBass = 0;
        visualBeat = 0;
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
        applyReactiveCssFrame(0, reactiveBase, frameTime, true);
      }
      return;
    }
    visualFrame++;
    analyser.getByteFrequencyData(dataArray);
    
    var sum = 0, low = 0, mid = 0, high = 0;
    dataArray.forEach((v, i) => {
      sum += v;
      if(i < dataArray.length * 0.18) low += v;
      else if(i < dataArray.length * 0.58) mid += v;
      else high += v;
    });
    low = low / Math.max(1, Math.floor(dataArray.length * 0.18));
    mid = mid / Math.max(1, Math.floor(dataArray.length * 0.40));
    high = high / Math.max(1, Math.ceil(dataArray.length * 0.42));
    var energy = (sum / dataArray.length) / 255;
    var bass = low / 255;
    var treble = high / 255;
    visualEnergy += (energy - visualEnergy) * 0.075;
    visualBass += (bass - visualBass) * 0.11;
    visualBeatCooldown = Math.max(0, visualBeatCooldown - 1);
    var beatThreshold = Math.max(0.18, visualBass * 1.18 + 0.04);
    if(bass > beatThreshold && bass > visualBass + 0.055 && visualBeatCooldown === 0) {
      visualBeat = Math.min(1, visualBeat + 0.34 + bass * 0.26);
      visualBeatCooldown = isCompactVisual ? 14 : 11;
    }
    visualBeat *= 0.90;
    var hype = Math.max(0, Math.min(1, (visualEnergy - 0.20) * 2.6 + visualBass * 0.72 + visualBeat * 0.42));
    var tempoPulse = Math.min(0.92, visualEnergy * (0.62 + hype * 0.72) + visualBeat * (0.34 + hype * 0.28));
    var activeColor = reactiveBandColor(low, mid, high, energy);
    visualFade = 1;
    reactivePulseLevel = tempoPulse;
    applyReactiveCssFrame(tempoPulse, activeColor, frameTime);
    if(!visualizerVisible) return;

    canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    var w = canvas.width;
    var h = canvas.height;
    var glow = `rgba(${Math.round(activeColor.r)},${Math.round(activeColor.g)},${Math.round(activeColor.b)},`;
    var centerX = w * 0.5;
    var centerY = h * (lowPowerVisual ? 0.38 : 0.43);
    canvasCtx.globalCompositeOperation = lowPowerVisual ? 'source-over' : 'lighter';

    if(!lowPowerVisual) {
      var haloRadius = Math.min(w, h) * (0.24 + visualBass * 0.15 + visualBeat * 0.06);
      var halo = canvasCtx.createRadialGradient(centerX, centerY, 0, centerX, centerY, haloRadius * 1.8);
      halo.addColorStop(0, `${glow}${0.10 + visualEnergy * 0.24})`);
      halo.addColorStop(0.42, `${glow}${0.05 + visualBass * 0.14})`);
      halo.addColorStop(1, `${glow}0)`);
      canvasCtx.fillStyle = halo;
      canvasCtx.fillRect(0, 0, w, h);

      for(var ring = 0; ring < 3; ring++) {
        var ringRadius = haloRadius * (0.62 + ring * 0.34) + visualBeat * (18 + ring * 9);
        canvasCtx.beginPath();
        canvasCtx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
        canvasCtx.lineWidth = 1 + (ring === 0 ? visualBeat * 2.2 : visualEnergy * 0.8);
        canvasCtx.strokeStyle = `${glow}${Math.max(0.035,0.16 - ring * 0.04 + visualBeat * 0.13)})`;
        canvasCtx.stroke();
      }
    }

    var ribbonY = h * (lowPowerVisual ? 0.72 : 0.70);
    var ribbonStep = lowPowerVisual ? 32 : 16;
    canvasCtx.beginPath();
    for(var x = 0; x <= w; x += ribbonStep) {
      var ribbonIndex = Math.min(dataArray.length - 1,Math.floor((x / w) * dataArray.length * 0.72));
      var sample = dataArray[ribbonIndex] / 255;
      var envelope = Math.sin((x / w) * Math.PI);
      var y = ribbonY - sample * h * (0.055 + hype * 0.045) * envelope + Math.sin(x * 0.008 + reactiveHueShift * 5) * (3 + visualEnergy * 8);
      if(x === 0) canvasCtx.moveTo(x,y); else canvasCtx.lineTo(x,y);
    }
    canvasCtx.lineWidth = 1.2 + visualBeat * 1.8;
    canvasCtx.strokeStyle = `${glow}${0.22 + visualEnergy * 0.34})`;
    canvasCtx.stroke();

    var barCount = lowPowerVisual ? 10 : 24;
    var barW = w / barCount;
    for(var i = 0; i < barCount; i++) {
      var barIndex = Math.floor((i / barCount) * dataArray.length * 0.68);
      var nextIndex = Math.min(dataArray.length - 1,barIndex + 2);
      var value = ((dataArray[barIndex] + dataArray[nextIndex]) / 510) * (0.62 + hype * 0.24) + visualEnergy * 0.16;
      var barH = Math.max(2,value * h * (0.10 + hype * 0.06));
      canvasCtx.fillStyle = `${glow}${0.07 + value * 0.22})`;
      canvasCtx.fillRect(i * barW + 2,h - barH,Math.max(2,barW - 6),barH);
    }
    canvasCtx.globalCompositeOperation = 'source-over';
  }
