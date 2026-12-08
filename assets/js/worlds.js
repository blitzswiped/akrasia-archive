  // ---- ARCHIVE WORLDS ----------------------------------------------------
  function localDateTimeInputValue(value) {
    if(!value) return '';
    var date = new Date(value);
    if(!Number.isFinite(date.getTime())) return '';
    var local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function rowCredits(row) {
    try {
      var value = JSON.parse(row && row.getAttribute('data-credits') || '[]');
      return Array.isArray(value) ? value.filter(item => item && item.role && item.name) : [];
    } catch(error) { return []; }
  }

  function normalizedWorldKey(value) {
    return cleanSingleLine(value, 100).toLowerCase().replace(/\b(v(?:er(?:sion)?)?\s*\d+|demo|mix|master|rough|final|bounce)\b/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  }

  function projectKeyForRow(row) {
    var explicit = normalizedWorldKey(row && row.getAttribute('data-project-key'));
    if(explicit) return explicit;
    var folderParts = normalizeFolderPath(row && row.getAttribute('data-sub')).split('/').filter(Boolean);
    if(folderParts.length > 1) {
      var leaf = folderParts[folderParts.length - 1];
      if(/^(visuals?|images?|video|notes?|artwork)$/i.test(leaf) && folderParts.length > 1) leaf = folderParts[folderParts.length - 2];
      var folderProject = normalizedWorldKey(leaf);
      if(folderProject) return folderProject;
    }
    var title = normalizedWorldKey(row && row.getAttribute('data-title'));
    if(title) return title;
    return normalizedWorldKey(row && row.getAttribute('data-sub')) || 'unclassified';
  }

  function worldTitleForRow(row) {
    var explicit = cleanSingleLine(row && row.getAttribute('data-project-key'), 100);
    if(explicit) return explicit.replace(/[-_]+/g, ' ');
    var title = cleanSingleLine(row && row.getAttribute('data-title'), 120);
    return title.replace(/\b(v(?:er(?:sion)?)?\s*\d+|demo|mix|master|rough|final|bounce)\b/gi, '').replace(/[\s_-]+$/g, '').trim() || title || 'unclassified';
  }

  function worldRowKey(row) {
    return row && (row.getAttribute('data-id') || row.getAttribute('data-name') || row.getAttribute('data-title')) || '';
  }

  function rowMediaUrl(row) {
    if(!row) return '';
    return row.getAttribute('data-file') || row.getAttribute('data-img-src') || row.getAttribute('data-video-src') || row.getAttribute('data-file-url') || '';
  }

  function worldCoverForRows(rows) {
    var withCover = rows.find(row => row.getAttribute('data-cover'));
    if(withCover) return withCover.getAttribute('data-cover');
    var image = rows.find(row => row.getAttribute('data-type') === 'image' && row.getAttribute('data-img-src'));
    return image ? image.getAttribute('data-img-src') : '';
  }

  function worldGroups() {
    var groups = new Map();
    var rows = baseRows();
    var recordings = new Map(rows.filter(row => row.dataset.type === 'audio' && row.dataset.id).map(row => [row.dataset.id,row]));
    rows.forEach(row => {
      var key = projectKeyForRow(recordings.get(row.dataset.recordingId) || row);
      if(!groups.has(key)) groups.set(key, { key, title:worldTitleForRow(row), rows:[], moodColor:'#ffffff' });
      var group = groups.get(key);
      group.rows.push(row);
      if(!group.worldTitle && row.getAttribute('data-world-title')) group.worldTitle = row.getAttribute('data-world-title');
      if(!group.summary && row.getAttribute('data-world-summary')) group.summary = row.getAttribute('data-world-summary');
      if(!group.objectStyle && row.getAttribute('data-object-style')) group.objectStyle = row.getAttribute('data-object-style');
    });
    return Array.from(groups.values()).map(group => {
      group.rows.sort((a,b) => (a.getAttribute('data-date') || '').localeCompare(b.getAttribute('data-date') || ''));
      group.cover = worldCoverForRows(group.rows);
      group.audio = group.rows.filter(row => row.getAttribute('data-type') === 'audio');
      group.visuals = group.rows.filter(row => ['image','video'].includes(row.getAttribute('data-type')) || row.getAttribute('data-asset-role') === 'visual');
      group.notes = group.rows.filter(row => row.getAttribute('data-type') === 'text' || row.getAttribute('data-asset-role') === 'note');
      group.latestDate = group.rows.reduce((max,row) => row.getAttribute('data-asset-date') > max ? row.getAttribute('data-asset-date') : max,'');
      group.credits = group.rows.flatMap(rowCredits).filter((item,index,list) => list.findIndex(other => other.role.toLowerCase() === item.role.toLowerCase() && other.name.toLowerCase() === item.name.toLowerCase()) === index);
      var explicitName = cleanSingleLine((group.audio.find(row => row.dataset.projectKey) || group.rows.find(row => !row.dataset.recordingId && row.dataset.projectKey))?.dataset.projectKey,100);
      group.title = cleanSingleLine(group.worldTitle,120) || (explicitName ? explicitName.replace(/[-_]+/g,' ') : worldTitleForRow(group.audio[0] || group.rows[0]));
      var explicitAccentRow = group.rows.find(row => explicitSongAccent(row.getAttribute('data-mood-color')));
      group.moodColor = explicitAccentRow
        ? explicitSongAccent(explicitAccentRow.getAttribute('data-mood-color'))
        : deterministicSongAccent(group.key || group.title);
      return group;
    }).sort((a,b) => {
      var aDate = a.rows.reduce((max,row) => row.getAttribute('data-date') > max ? row.getAttribute('data-date') : max, '');
      var bDate = b.rows.reduce((max,row) => row.getAttribute('data-date') > max ? row.getAttribute('data-date') : max, '');
      return bDate.localeCompare(aDate);
    });
  }

  function getWorld(key) {
    return worldGroups().find(group => group.key === key) || null;
  }

  function rowByWorldKey(key) {
    return baseRows().find(row => worldRowKey(row) === key) || null;
  }

  function worldColorChannels(color) {
    var rgb = hexToRgb(color || '#ffffff');
    return `${Math.round(rgb.r)},${Math.round(rgb.g)},${Math.round(rgb.b)}`;
  }

  var songWorldOrigin = null;

  function openWorldsHub(view, eraId) {
    songWorldOrigin = null;
    var timeline = document.getElementById('timelinePanel');
    if(timeline?.classList.contains('active')) closeAnimatedSurface(timeline);
    var player = document.getElementById('fsPlayer');
    if(player?.classList.contains('active')) toggleFullscreen();
    if(document.getElementById('liveRoom')?.classList.contains('active')) closeLiveRoom();
    if(document.getElementById('settingsViewport')?.classList.contains('active')) closeSettings(false);
    var viewport = document.getElementById('worldsViewport');
    openAnimatedSurface(viewport);
    viewport.setAttribute('aria-hidden', 'false');
    var requestedView = view || worldsCurrentView || 'worlds';
    if(requestedView === 'worlds') worldsRenderLimit = 48;
    var body = document.getElementById('worldsBody');
    window.clearTimeout(worldsRenderTimer);
    if(requestedView === 'eras' && eraId) openCreativeEraWorld(eraId);
    else {
      setAppSection(requestedView === 'eras' ? 'eras' : 'worlds');
      renderWorldsView(requestedView);
    }
    if(body) body.scrollTop = 0;
    syncMobileExitControl();
  }

  function closeWorldsHub(restore) {
    destroyWorldAudioTools();
    window.clearTimeout(worldsRenderTimer);
    var viewport = document.getElementById('worldsViewport');
    var body = document.getElementById('worldsBody');
    if(restore !== false && songWorldOrigin && body.querySelector('.song-world')) {
      var origin = songWorldOrigin;
      songWorldOrigin = null;
      body.replaceChildren(origin.content);
      worldsCurrentView = origin.view;
      setWorldNav(origin.view);
      setAppSection(origin.view === 'eras' ? 'eras' : 'worlds');
      viewport.scrollTop = origin.top;
      body.scrollTop = origin.bodyTop;
      origin.focus?.focus({preventScroll:true});
      return;
    }
    songWorldOrigin = null;
    if(viewport) viewport.setAttribute('aria-hidden', 'true');
    var search = document.getElementById('worldsSearch');
    if(search) search.value = '';
    closeAnimatedSurface(viewport, syncMobileExitControl);
    if(restore !== false) restoreUnderlyingSection();
  }

  function setWorldNav(view) {
    document.querySelectorAll('[data-world-view]').forEach(button => button.classList.toggle('active', button.getAttribute('data-world-view') === view));
  }

  function renderWorldsView(view) {
    songWorldOrigin = null;
    worldsCurrentView = view || 'worlds';
    destroyWorldAudioTools();
    setWorldNav(worldsCurrentView);
    if(worldsCurrentView === 'eras' && typeof renderCreativeErasWorlds === 'function') return renderCreativeErasWorlds();
    if(worldsCurrentView === 'premieres') return renderPremieres();
    if(worldsCurrentView === 'history') return renderListeningHistory();
    if(worldsCurrentView === 'stats') return renderWorldStats();
    if(worldsCurrentView === 'changelog') return renderArchiveChangelog();
    setAppSection('worlds');
    renderWorldsLanding();
  }

  function renderWorldsLanding() {
    var groups = worldGroups().filter(group => group.audio.length);
    var body = document.getElementById('worldsBody');
    if(!groups.length) {
      body.innerHTML = '<div class="world-empty">Songs are loading or have not been added yet.</div>';
      return;
    }
    var versionCount = groups.reduce((sum,group) => sum + group.audio.length, 0);

    var visibleGroups = groups.slice(0, worldsRenderLimit);
    var remaining = Math.max(0, groups.length - visibleGroups.length);
    body.innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">akrasia / archive</div><h1 class="worlds-title">songs</h1><p class="worlds-copy">Pick a song to hear its recordings and explore how it changed.</p></div><div class="world-summary"><div>songs<strong>${groups.length}</strong></div><div>recordings<strong>${versionCount}</strong></div></div></section><section class="world-grid">${visibleGroups.map((group,index) => {
      var rgb = worldColorChannels(group.moodColor);
      var art = group.cover ? `<img class="world-card-art" src="${escapeAttr(group.cover)}" alt="" loading="lazy" onerror="this.style.display='none'">` : '<div class="world-card-art"></div>';
      return `<button class="world-card" type="button" style="--world-delay:${Math.min(index,10) * 45}ms;--card-r:${rgb.split(',')[0]};--card-g:${rgb.split(',')[1]};--card-b:${rgb.split(',')[2]}" onclick="openSongWorld(decodeURIComponent('${encodeURIComponent(group.key)}'),'overview')"><span class="world-card-index">${String(index + 1).padStart(2,'0')}</span>${art}<span class="world-card-shade"></span><span class="world-card-copy"><small>${escapeHtml(group.latestDate || 'undated')}</small><strong>${escapeHtml(group.title)}</strong><span class="world-card-meta"><span>${group.audio.length} versions</span><span>${group.rows.length} files</span><span>${group.visuals.length} visuals</span></span></span><span class="world-card-open">open song &rarr;</span></button>`;
    }).join('')}</section>${remaining ? `<button class="worlds-more" type="button" onclick="showMoreWorlds()">show ${Math.min(24,remaining)} more songs</button>` : ''}`;
  }

  function showMoreWorlds() {
    var viewport = document.getElementById('worldsBody');
    var previousScroll = viewport ? viewport.scrollTop : 0;
    worldsRenderLimit += 24;
    renderWorldsLanding();
    if(viewport) viewport.scrollTop = previousScroll;
  }

  function renderWorldStats() {
    statsRenderLimits.worlds = 120;
    var body = document.getElementById('worldsBody');
    body.innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">play stats / device + archive cloud</div><h1 class="worlds-title">every file leaves a count.</h1><p class="worlds-copy">Search a title, folder, version, or file type. Device plays appear immediately; signed-in archive plays resolve from Supabase when it is available.</p></div></section><section class="world-stats"><div class="stats-head"><span>all indexed files</span><button class="mini-btn" onclick="loadPlayStats(true,'worlds')" type="button">refresh cloud</button></div><div class="stats-tools"><input type="search" id="worldStatsSearch" placeholder="search title, folder, version" oninput="renderPlayStats(remotePlayStatsCache,'worlds')"><select id="worldStatsSort" onchange="renderPlayStats(remotePlayStatsCache,'worlds')"><option value="plays">most played</option><option value="recent">recent plays</option><option value="title">title</option><option value="folder">folder</option></select></div><div class="stats-summary" id="worldStatsTotalPlays"><div>library files<strong>--</strong></div><div>played files<strong>--</strong></div><div>total plays<strong>--</strong></div><div>last played<strong>--</strong></div></div><div class="stats-source"><span id="worldStatsSourceState">device stats ready</span><span>select any row to open it</span></div><div class="stats-list" id="worldStatsPlayList"></div></section>`;
    loadPlayStats(false,'worlds');
  }

  function renderWorldSearch(query) {
    var clean = cleanSingleLine(query, 120).toLowerCase();
    if(!clean) return renderWorldsView('worlds');
    destroyWorldAudioTools();
    setWorldNav('');
    var terms = clean.split(/\s+/).filter(Boolean);
    var results = baseRows().filter(row => {
      return typeof archiveRowMatchesStructuredSearch === 'function' ? archiveRowMatchesStructuredSearch(row,clean) : terms.every(term => archiveSearchText(row).includes(term));
    });
    var body = document.getElementById('worldsBody');
    body.innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">archive search / ${results.length} signals</div><h1 class="worlds-title">${escapeHtml(query)}</h1><p class="worlds-copy">Searching filenames, titles, lyrics, notes, credits, versions, dates, moods and folders together.</p></div></section>${results.length ? `<div class="world-file-list">${results.map((row,index) => worldFileHtml(row,index)).join('')}</div>` : '<div class="world-empty">Nothing in the archive matches that signal.</div>'}`;
  }

  function worldFileHtml(row, index, endLabel) {
    return `<button class="world-file" type="button" style="--file-index:${index}" onclick="openWorldAsset(decodeURIComponent('${encodeURIComponent(worldRowKey(row))}'))"><span class="world-file-index">${String(index + 1).padStart(2,'0')}</span><span class="world-file-main"><strong>${escapeHtml(row.getAttribute('data-title') || 'untitled')}</strong><span>${escapeHtml(row.getAttribute('data-sub') || 'root')} / ${escapeHtml(row.getAttribute('data-ver') || 'v1')} / ${escapeHtml(row.getAttribute('data-mood') || 'raw')}</span></span><span class="world-file-end">${escapeHtml(endLabel || row.getAttribute('data-type') || 'asset')}</span></button>`;
  }

  function openWorldAsset(key) {
    var row = rowByWorldKey(key);
    if(!row) return;
    handleRowClick({ target:row, fromWorlds:true }, row);
    if(row.getAttribute('data-type') === 'audio') openWorldPlayer();
  }

  function openWorldPlayer() {
    viewerOrigin = 'worlds';
    openMiniPlayerFullscreen();
    syncViewerExitControl();
  }

  function worldReadableNoteText(row) {
    if(!row) return '';
    var type = row.getAttribute('data-type');
    var role = row.getAttribute('data-asset-role');
    if(type === 'text' || role === 'note') return String(row.getAttribute('data-text-content') || row.getAttribute('data-notes') || '').trim();
    return String(row.getAttribute('data-notes') || '').trim();
  }

  function worldNoteEntries(group) {
    return (group?.rows || []).map(row => {
      var text = worldReadableNoteText(row);
      if(!text) return null;
      var folderNote = typeof isFolderNoteRow === 'function' && isFolderNoteRow(row);
      var type = row.getAttribute('data-type') || 'file';
      var version = row.getAttribute('data-ver') || '';
      return {
        row,
        key:worldRowKey(row),
        text,
        folderNote,
        title:folderNote ? `${folderDisplayName(row.getAttribute('data-sub') || group.title)} journal` : (type === 'text' ? row.getAttribute('data-title') || 'archive note' : `${version || row.getAttribute('data-title') || 'song'} notes`),
        source:type === 'audio' ? `recording · ${version || 'version'}` : (row.dataset.recordingId ? `recording · ${group.audio.find(audio => audio.dataset.id === row.dataset.recordingId)?.dataset.ver || 'version'}` : 'song note'),
        date:row.getAttribute('data-asset-date') || '',
        type
      };
    }).filter(Boolean).sort((a,b) => b.date.localeCompare(a.date));
  }

  function worldArtifactRows(group) {
    return group.rows.filter(row => row.getAttribute('data-type') !== 'audio' || ['visual','artifact'].includes(row.getAttribute('data-asset-role')));
  }

  function openWorldNoteSource(key) {
    var row = rowByWorldKey(key);
    if(row) openWorldAsset(key);
  }

  function editWorldNote(key) {
    if(!requireAdmin()) return;
    var row = rowByWorldKey(key);
    if(!row) return;
    if(typeof isFolderNoteRow === 'function' && isFolderNoteRow(row)) {
      adminOpenFolderEditor(row.getAttribute('data-sub') || '');
      return;
    }
    openEditAsset(row);
  }

  function editWorldFolderNote(key) {
    if(!requireAdmin()) return;
    var group = getWorld(key);
    if(!group) return;
    var note = worldNoteEntries(group).find(entry => entry.folderNote);
    var path = note?.row?.getAttribute('data-sub') || group.audio[0]?.getAttribute('data-sub') || group.rows[0]?.getAttribute('data-sub') || '';
    if(path && findFolderBlock(path)) {
      adminOpenFolderEditor(path);
      return;
    }
    var lead = group.audio[group.audio.length - 1] || group.rows[0];
    if(lead) openEditAsset(lead);
  }

  function worldNoteCardHtml(entry,index,featured) {
    var display = featured && entry.text.length > 1800 ? `${entry.text.slice(0,1800).trim()}...` : entry.text;
    var editable = isAdmin && (entry.folderNote || entry.type !== 'text');
    return `<article class="world-note-card${featured ? ' featured' : ''}" style="--note-index:${index}">
      <header><small>${escapeHtml(entry.source)}${entry.date ? ` / ${escapeHtml(displayDateFromISO(entry.date))}` : ''}</small><span>${String(index + 1).padStart(2,'0')}</span></header>
      <h3>${escapeHtml(entry.title)}</h3>
      <div class="world-note-body">${escapeHtml(display).replace(/\n{2,}/g,'</p><p>').replace(/\n/g,'<br>').replace(/^/,'<p>').replace(/$/,'</p>')}</div>
      <footer><button type="button" onclick="openWorldNoteSource(decodeURIComponent('${encodeURIComponent(entry.key)}'))">open source</button>${editable ? `<button type="button" onclick="editWorldNote(decodeURIComponent('${encodeURIComponent(entry.key)}'))">edit note</button>` : ''}</footer>
    </article>`;
  }

  function worldNotesHtml(group,featured) {
    var notes = worldNoteEntries(group);
    if(!notes.length) return `<div class="world-empty compact">No note has been written for this Song World yet.${isAdmin ? `<br><button class="world-action" type="button" onclick="editWorldFolderNote(decodeURIComponent('${encodeURIComponent(group.key)}'))">write the first note</button>` : ''}</div>`;
    if(featured) {
      return `<section class="world-note-feature"><div class="world-section-head"><h3>from the archive journal</h3><span>${notes.length} note${notes.length === 1 ? '' : 's'} connected</span></div>${worldNoteCardHtml(notes[0],0,true)}<div class="world-note-feature-actions"><button class="world-action" type="button" onclick="switchSongWorldTab('notes')">read every note</button>${isAdmin ? `<button class="world-action" type="button" onclick="editWorldFolderNote(decodeURIComponent('${encodeURIComponent(group.key)}'))">edit folder note</button>` : ''}</div></section>`;
    }
    return `<div class="world-notes-grid">${notes.map((entry,index) => worldNoteCardHtml(entry,index,false)).join('')}</div>${isAdmin ? `<button class="world-action world-note-add" type="button" onclick="editWorldFolderNote(decodeURIComponent('${encodeURIComponent(group.key)}'))">write or edit the song folder note</button>` : ''}`;
  }

  function storyMediaHtml(row) {
    var src = row.dataset.type === 'image' ? rowMediaUrl(row) : row.dataset.cover;
    return `<button class="story-media" data-asset="${escapeAttr(worldRowKey(row))}" onclick="openWorldAsset(this.dataset.asset)">${src ? `<img loading="lazy" src="${escapeAttr(src)}" alt="">` : '<span aria-hidden="true">▷</span>'}<strong>${escapeHtml(row.dataset.title || row.dataset.type)}</strong></button>`;
  }

  function worldOverviewHtml(group,lead) {
    var entries = worldNoteEntries(group);
    var notes = entries.filter(entry => entry.type !== 'audio' && !entry.row.dataset.recordingId);
    var visuals = group.visuals.filter(row => !row.dataset.recordingId);
    var featured = notes.length ? notes : entries.filter(entry => entry.type === 'audio').slice(0,1);
    var story = featured.map(entry => `<article class="era-paper"><small>${escapeHtml(entry.source)}</small><p>${escapeHtml(entry.text)}</p></article>`).join('');
    return `<section class="song-story"><div class="song-at-a-glance"><span><strong>${group.audio.length}</strong> recordings</span><span><strong>${entries.length}</strong> notes</span><span><strong>${group.visuals.length}</strong> media</span></div>${group.summary ? `<p class="song-introduction">${escapeHtml(group.summary)}</p>` : ''}${story}${visuals.length ? `<section class="song-media-preview"><h3>images &amp; footage</h3><div class="story-gallery">${visuals.map(storyMediaHtml).join('')}</div></section>` : ''}<section class="record-history"><h3>how the song changed</h3><ol>${group.audio.slice().reverse().map(row => worldRecordingHistoryItem(row,group)).join('')}</ol></section>${entries.length ? `<button class="story-link" type="button" onclick="switchSongWorldTab('notes')">read all notes &rarr;</button>` : ''}</section>`;
  }

  function worldLyricsRows(group) {
    return group.audio.filter(row => String(row.getAttribute('data-lyrics') || '').trim());
  }

  function worldLyricsHtml(group) {
    var rows = worldLyricsRows(group);
    if(!rows.length) return '<div class="world-empty compact">No accepted synced lyrics in this world yet.</div>';
    return rows.map((row,index) => {
      var lines = parseSyncedLyrics(row.getAttribute('data-lyrics') || '');
      var preview = lines.filter(line => !line.isPause).slice(0,3).map(line => line.text).join(' / ');
      return `<button class="world-lyrics-entry" type="button" onclick="openWorldLyrics(decodeURIComponent('${encodeURIComponent(worldRowKey(row))}'))"><span>${String(index + 1).padStart(2,'0')}</span><div><strong>${escapeHtml(row.getAttribute('data-ver') || 'version')}</strong><small>${lines.length} timed lines</small><p>${escapeHtml(preview || 'instrumental passages')}</p></div><i>open lyrics</i></button>`;
    }).join('');
  }

  function openWorldLyrics(key) {
    var row = rowByWorldKey(key);
    if(!row) return;
    handleRowClick({ target:row,fromWorlds:true },row);
    window.setTimeout(() => openLyricsFullscreen(),80);
  }

  function worldRecordingHistoryItem(row,group) {
    var attachments = group.rows.filter(item => item.dataset.recordingId && item.dataset.recordingId === row.dataset.id);
    var media = attachments.filter(item => ['image','video'].includes(item.dataset.type));
    var written = attachments.filter(item => item.dataset.type === 'text');
    var note = (row.getAttribute('data-notes') || '').trim();
    var links = ['youtube','soundcloud','spotify','apple'].map(name => {
      var href = row.getAttribute('data-' + name);
      if(!href || !/^https:\/\//i.test(href)) return '';
      return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">${name}</a>`;
    }).filter(Boolean);
    return `<li><time>${escapeHtml(row.getAttribute('data-asset-date') || 'undated')}</time><strong>${escapeHtml(row.getAttribute('data-ver'))}</strong><button class="world-action" onclick="openWorldAsset(decodeURIComponent('${encodeURIComponent(worldRowKey(row))}'))">play</button>${note || written.length || links.length || media.length ? `<div class="recording-story">${note ? `<p>${escapeHtml(note)}</p>` : ''}${written.map(item => `<p>${escapeHtml(worldReadableNoteText(item))}</p>`).join('')}${media.length ? `<div class="story-gallery">${media.map(storyMediaHtml).join('')}</div>` : ''}${links.join(' &middot; ')}</div>` : ''}</li>`;
  }

  function worldTabContent(group, tab, lead) {
    var artifacts = worldArtifactRows(group);
    var credits = group.credits.length ? group.credits.map(item => `<div class="credit-item"><small>${escapeHtml(item.role)}</small><strong>${escapeHtml(item.name)}</strong></div>`).join('') : '<div class="world-empty compact">No credits added yet.</div>';
    var adminPass = isAdmin && lead && lead.getAttribute('data-storage-path') ? `<section class="world-section"><div class="world-section-head"><h3>temporary access link</h3><span>admin / signed media url</span></div><div class="access-pass"><select id="passAsset">${group.rows.filter(row => row.getAttribute('data-storage-path')).map(row => `<option value="${escapeAttr(worldRowKey(row))}">${escapeHtml(row.getAttribute('data-title'))}</option>`).join('')}</select><select id="passDuration"><option value="3600">1 hour</option><option value="21600">6 hours</option><option value="86400">24 hours</option><option value="604800">7 days</option></select><button class="world-action" type="button" onclick="createTemporaryAccessLink()">create link</button></div><div class="access-result" id="accessPassResult">The generated link expires automatically.</div></section>` : '';
    if(tab === 'versions') return `<section class="record-history"><h3>recording history</h3><ol>${group.audio.map(row => worldRecordingHistoryItem(row,group)).join('') || '<li>no recordings yet</li>'}</ol></section>${group.audio.length > 1 ? `<details class="record-metadata"><summary>compare two versions</summary>${comparisonHtml(group)}</details>` : ''}`;
    if(tab === 'artifacts') return `<div class="story-gallery">${group.visuals.map(storyMediaHtml).join('') || '<p>No media yet.</p>'}</div>`;
    if(tab === 'notes') {
      var noteCount = worldNoteEntries(group).length;
      return `<section class="world-section world-notes-room"><div class="world-section-head"><h3>archive journal</h3><span>${noteCount} readable note${noteCount === 1 ? '' : 's'}</span></div>${worldNotesHtml(group,false)}</section>`;
    }
    if(tab === 'lyrics') return `<section class="world-section"><div class="world-section-head"><h3>lyrics</h3><span>${worldLyricsRows(group).length} accepted revisions</span></div><div class="world-lyrics-list">${worldLyricsHtml(group)}</div></section>`;
    if(tab === 'credits') return `<section class="world-section"><div class="world-section-head"><h3>credits</h3><span>shared across this world</span></div><div class="credits-grid">${credits}</div></section>${adminPass}`;
    return worldOverviewHtml(group, lead);
  }

  function switchSongWorldTab(tab) {
    if(!['overview','versions','artifacts','notes','lyrics','credits'].includes(tab) || tab === activeWorldTab) return;
    var room = document.querySelector('.record-room'), group = getWorld(activeWorldKey);
    if(!room || !group) return;
    destroyWorldAudioTools();
    room.dataset.worldTab = activeWorldTab = tab;
    room.querySelectorAll('[role=tab]').forEach(button => {
      var active = button.dataset.tab === tab;
      button.classList.toggle('active',active);
      button.setAttribute('aria-selected',String(active));
    });
    room.querySelector('.record-panel').innerHTML = worldTabContent(group,tab,group.audio.at(-1) || group.rows[0]);
    if(tab === 'versions' && group.audio.length > 1) setupComparison(group);
  }

  function toggleWorldTitleEditor(force) {
    var editor = document.getElementById('worldTitleEditor');
    if(!editor) return;
    editor.hidden = typeof force === 'boolean' ? !force : !editor.hidden;
    if(!editor.hidden) document.getElementById('worldTitleInput')?.focus();
  }

  async function saveWorldTitle(key) {
    if(!requireAdmin()) return;
    var group = getWorld(key);
    var input = document.getElementById('worldTitleInput');
    var button = document.getElementById('worldTitleSave');
    var title = cleanSingleLine(input?.value,120);
    if(!group || !title) return showAppNotice('enter a world title.','error');
    if(button) { button.disabled = true; button.textContent = 'saving...'; }
    var legacyProjectTitle = false;
    try {
      var ids = group.rows.map(row => row.getAttribute('data-id')).filter(Boolean);
      if(isRemoteReady && supabaseClient && ids.length) {
        for(var offset = 0; offset < ids.length; offset += 100) {
          var result = await supabaseClient.from('archive_assets').update({ world_title:title }).in('id',ids.slice(offset,offset + 100));
          if(result.error && /world_title|schema cache|column/i.test(result.error.message || '')) {
            legacyProjectTitle = true;
            result = await supabaseClient.from('archive_assets').update({ project_key:title.toLowerCase() }).in('id',ids.slice(offset,offset + 100));
          }
          if(result.error) throw result.error;
        }
      }
      group.rows.forEach(row => {
        row.setAttribute('data-world-title',title);
        if(legacyProjectTitle) row.setAttribute('data-project-key',title.toLowerCase());
      });
      activeWorldKey = legacyProjectTitle ? normalizedWorldKey(title) : group.key;
      openSongWorld(activeWorldKey,activeWorldTab);
      showAppNotice('world title updated.');
    } catch(error) {
      showAppNotice(error.message || 'world title could not be updated.','error');
      if(button) { button.disabled = false; button.textContent = 'save title'; }
    }
  }

  async function updateWorldCover(input, key) {
    if(!requireAdmin()) return;
    var group = getWorld(key);
    var file = input?.files?.[0];
    if(!group || !file) return;
    if(validateAssetFile(file,'image') || file.size > 26214400) {
      input.value = '';
      return showAppNotice('cover art must be a valid image under 25mb.','error');
    }
    var picker = input.closest('.world-cover-picker');
    if(picker) picker.firstChild.textContent = 'updating...';
    var coverPath = '';
    var coverUrl = '';
    var uploadedPath = '';
    var committed = false;
    var oldCoverPaths = group.rows.map(row => row.getAttribute('data-cover-storage-path')).filter(Boolean);
    try {
      var ids = group.rows.map(row => row.getAttribute('data-id')).filter(Boolean);
      if(isRemoteReady && supabaseClient && ids.length) {
        var safeName = file.name.replace(/[^a-z0-9._-]+/gi,'-');
        coverPath = `covers/worlds/${Date.now()}-${safeName}`;
        var upload = await supabaseClient.storage.from(STORAGE_BUCKET).upload(coverPath,file,{ upsert:false,contentType:file.type || undefined,cacheControl:'3600' });
        if(upload.error) throw upload.error;
        uploadedPath = coverPath;
        var signed = await supabaseClient.storage.from(STORAGE_BUCKET).createSignedUrl(coverPath,21600);
        if(signed.error || !signed.data?.signedUrl) throw signed.error || new Error('could not prepare the cover.');
        coverUrl = signed.data.signedUrl;
        for(var offset = 0; offset < ids.length; offset += 100) {
          var result = await supabaseClient.from('archive_assets').update({ cover_storage_path:coverPath,cover_url:'' }).in('id',ids.slice(offset,offset + 100));
          if(result.error) throw result.error;
        }
        committed = true;
      } else coverUrl = URL.createObjectURL(file);
      group.rows.forEach(row => applyBulkMetadataToRow(row,{ coverChanged:true,coverPath,coverUrl }));
      if(isRemoteReady && supabaseClient && oldCoverPaths.length) {
        var unused = storagePathsUnusedAfterRows(oldCoverPaths,group.rows);
        if(unused.length) await supabaseClient.storage.from(STORAGE_BUCKET).remove(unused);
      }
      var playing = group.rows.find(row => row.classList.contains('playing'));
      if(playing) {
        updateNowPlayingDetails(playing,playing.getAttribute('data-type') || activeMediaType);
        var fsCover = document.getElementById('fsCover');
        if(fsCover) { fsCover.src = coverUrl; fsCover.classList.toggle('active',Boolean(coverUrl)); }
      }
      openSongWorld(group.key,activeWorldTab);
      showAppNotice('world cover updated.');
    } catch(error) {
      if(uploadedPath && !committed && supabaseClient) await supabaseClient.storage.from(STORAGE_BUCKET).remove([uploadedPath]).catch(() => {});
      if(picker) picker.firstChild.textContent = 'change cover';
      showAppNotice(error.message || 'world cover could not be updated.','error');
    }
  }

  async function updateWorldAccent(input, key) {
    if(!requireAdmin()) return;
    var group = getWorld(key);
    var color = normalizedSongAccent(input?.value);
    if(!group || !color) return showAppNotice('choose a valid song accent.','error');
    if(input) input.disabled = true;
    try {
      var ids = group.rows.map(row => row.getAttribute('data-id')).filter(Boolean);
      if(isRemoteReady && supabaseClient && ids.length) {
        for(var offset = 0; offset < ids.length; offset += 100) {
          var result = await supabaseClient.from('archive_assets').update({ mood_color:color }).in('id',ids.slice(offset,offset + 100));
          if(result.error) throw result.error;
        }
      }
      group.rows.forEach(row => {
        row.setAttribute('data-mood-color',color);
        row.style.setProperty('--mood-color',color);
      });
      var playing = group.rows.find(row => row.classList.contains('playing'));
      if(playing) {
        var cover = playing.getAttribute('data-cover') || playing.getAttribute('data-img-src') || '';
        readCoverColor(cover,color,songAccentSeedForRow(playing));
        updateNowPlayingDetails(playing,playing.getAttribute('data-type') || activeMediaType);
      }
      openSongWorld(group.key,activeWorldTab);
      showAppNotice('song accent updated across this world.');
    } catch(error) {
      showAppNotice(error.message || 'song accent could not be updated.','error');
      if(input) input.disabled = false;
    }
  }

  function openSongWorld(key, tab) {
    var group = getWorld(key);
    if(!group) return;
    if(!group.audio.length) return openWorldAsset(worldRowKey(group.rows[0]));
    if(document.getElementById('settingsViewport')?.classList.contains('active')) closeSettings(false);
    window.clearTimeout(worldsRenderTimer);
    var viewport = document.getElementById('worldsViewport');
    var listBody = document.getElementById('worldsBody');
    if(viewport?.classList.contains('active') && listBody && !listBody.querySelector('.song-world') && listBody.querySelector('.world-grid,.era-library,.era-feature,.world-file-list')) {
      var content = document.createDocumentFragment();
      songWorldOrigin = {content,view:worldsCurrentView,top:viewport.scrollTop,bodyTop:listBody.scrollTop,
        focus:listBody.contains(document.activeElement) ? document.activeElement : null};
      while(listBody.firstChild) content.append(listBody.firstChild);
    }
    openAnimatedSurface(viewport);
    viewport?.setAttribute('aria-hidden','false');
    var sameWorld = activeWorldKey === key;
    activeWorldKey = key;
    activeWorldTab = ['overview','versions','artifacts','notes','lyrics','credits'].includes(tab) ? tab : (sameWorld ? activeWorldTab : 'overview');
    worldsCurrentView = 'worlds';
    setWorldNav('worlds');
    destroyWorldAudioTools();
    var body = document.getElementById('worldsBody');
    var lead = group.audio[group.audio.length - 1] || group.rows[0];
    var fallback = `<div class="song-world-art-fallback"><span>${escapeHtml(group.title.slice(0,2).toLowerCase())}</span><small>akrasia / archive</small></div>`;
    var art = group.cover ? `${fallback}<img src="${escapeAttr(group.cover)}" alt="${escapeAttr(group.title)} cover" onerror="this.style.display='none'">` : fallback;
    var coverPicker = isAdmin ? `<label class="world-cover-picker">upload artwork / GIF<input type="file" accept="image/*,.gif" onchange="updateWorldCover(this,decodeURIComponent('${encodeURIComponent(group.key)}'))"></label>` : '';
    var accentPicker = isAdmin ? `<label class="world-accent-picker"><span>song accent</span><input type="color" value="${escapeAttr(group.moodColor)}" aria-label="song accent" title="Set one accent for every version in this Song World" onchange="updateWorldAccent(this,decodeURIComponent('${encodeURIComponent(group.key)}'))"></label>` : '';
    var tabs = [
      ['overview','story',1],
      ['versions','versions',group.audio.length],
      ['artifacts','media',group.visuals.length],
      ['notes','notes',worldNoteEntries(group).length],
      ['lyrics','lyrics',worldLyricsRows(group).length],
      ['credits','credits',group.credits.length]
    ].filter(item => item[2] || isAdmin || ['overview','versions','notes'].includes(item[0]) || item[0] === activeWorldTab).map(item => `<button class="${item[0] === activeWorldTab ? 'active' : ''}" data-tab="${item[0]}" type="button" role="tab" aria-selected="${item[0] === activeWorldTab ? 'true' : 'false'}" onclick="switchSongWorldTab('${item[0]}')"><span>${item[1]}</span></button>`).join('');
    body.innerHTML = `<article class="song-world record-room" data-world-tab="${escapeAttr(activeWorldTab)}"><nav class="era-breadcrumb"><button type="button" onclick="closeWorldsHub()">← ${songWorldOrigin?.view === 'eras' ? 'back to eras' : songWorldOrigin ? 'back to songs' : 'back'}</button></nav><div class="song-spread" data-world-tab="${escapeAttr(activeWorldTab)}" style="--world-color:${escapeAttr(group.moodColor)}"><aside class="record-sleeve"><div class="song-world-art">${art}</div><div class="record-copy"><div class="song-world-id"><div class="worlds-kicker">${escapeHtml(lead.getAttribute('data-era-names') || 'song world')}</div><div class="world-title-heading"><h2>${escapeHtml(group.title)}</h2></div><div class="world-title-editor" id="worldTitleEditor" hidden><input id="worldTitleInput" type="text" maxlength="120" value="${escapeAttr(group.title)}" aria-label="world title"><button class="world-action" id="worldTitleSave" type="button" onclick="saveWorldTitle(decodeURIComponent('${encodeURIComponent(group.key)}'))">save title</button></div><p>${escapeHtml(/^bandlab project preserved/i.test(group.summary || '') ? '' : group.summary || '')}</p></div><div class="song-world-controls"><button class="world-action primary" type="button" onclick="openWorldAsset(decodeURIComponent('${encodeURIComponent(worldRowKey(lead))}'))">${group.audio.length ? 'play ' + escapeHtml(lead.getAttribute('data-ver') || 'featured recording') : 'open artifact'}</button><details class="world-more-actions"><summary class="world-action">more</summary><div>${isAdmin ? '<button type="button" class="world-action" onclick="toggleWorldTitleEditor()">rename world</button>' : ''}${accentPicker}${coverPicker.replace('world-cover-picker','world-action')}${isAdmin ? `<button class="world-action" type="button" onclick="queueWorldForLive(decodeURIComponent('${encodeURIComponent(group.key)}'))">queue live</button>` : ''}</div></details></div></div></aside><div class="record-sections">${isAdmin ? playerInlineEditorHtml(lead) : ''}<nav class="record-tabs" role="tablist" aria-label="song world sections">${tabs}</nav><div class="record-panel" role="tabpanel">${worldTabContent(group,activeWorldTab,lead)}</div></div></div></article>`;
    var songEditForm = body.querySelector('.player-inline-editor form');
    if(songEditForm) songEditForm.archiveRow = canonicalRow(lead);
    body.scrollTo({ top:0,left:0,behavior:'auto' });
    if(activeWorldTab === 'versions' && group.audio.length > 1) setupComparison(group);
    setAppSection('worlds');
    syncMobileExitControl();
  }

  function openSongWorldForRow(row) {
    row = canonicalRow(row);
    if(row) openSongWorld(projectKeyForRow(row),'overview');
  }

  function comparisonHtml(group) {
    var options = group.audio.map(row => `<option value="${escapeAttr(worldRowKey(row))}">${escapeHtml((row.getAttribute('data-ver') || 'v1') + ' / ' + (row.getAttribute('data-title') || 'untitled'))}</option>`).join('');
    return `<section class="world-section compare-section"><div class="world-section-head"><h3>A / B version comparison</h3><span>two versions / one timestamp</span></div><div class="compare-stage"><div class="compare-side"><small>version A</small><select id="compareSelectA" onchange="loadComparisonSources()">${options}</select><strong id="compareTitleA">version A</strong></div><div class="compare-center">versus</div><div class="compare-side"><small>version B</small><select id="compareSelectB" onchange="loadComparisonSources()">${options}</select><strong id="compareTitleB">version B</strong></div></div><div class="compare-transport"><button class="world-action compare-play" id="comparePlay" type="button" onclick="toggleComparisonPlayback()">play comparison</button><div class="compare-listen" role="group" aria-label="choose which version to hear"><span>listen</span><button type="button" data-compare-mix="0" onclick="setComparisonMix(0,this)">A</button><button class="active" type="button" data-compare-mix="50" onclick="setComparisonMix(50,this)">both</button><button type="button" data-compare-mix="100" onclick="setComparisonMix(100,this)">B</button></div><span class="compare-time" id="compareTime">00:00 / 00:00</span></div><label class="compare-position" for="compareSeek"><span>position</span><input type="range" id="compareSeek" min="0" max="1000" value="0" aria-label="comparison position" oninput="seekComparison(this.value)"></label></section>`;
  }

  function setupComparison(group) {
    var aSelect = document.getElementById('compareSelectA');
    var bSelect = document.getElementById('compareSelectB');
    if(!aSelect || !bSelect || group.audio.length < 2) return;
    aSelect.value = worldRowKey(group.audio[0]);
    bSelect.value = worldRowKey(group.audio[group.audio.length - 1]);
    loadComparisonSources();
    initRangeControls(document.getElementById('worldsBody'));
  }

  function loadComparisonSources() {
    destroyComparison();
    var rowA = rowByWorldKey(document.getElementById('compareSelectA')?.value);
    var rowB = rowByWorldKey(document.getElementById('compareSelectB')?.value);
    if(!rowA || !rowB) return;
    compareState.a = createArchiveAudio(rowMediaUrl(rowA));
    compareState.b = createArchiveAudio(rowMediaUrl(rowB));
    compareState.a.preload = 'metadata';
    compareState.b.preload = 'metadata';
    compareState.a.load(); compareState.b.load();
    var titleA = document.getElementById('compareTitleA');
    var titleB = document.getElementById('compareTitleB');
    if(titleA) titleA.textContent = rowA.getAttribute('data-ver') || rowA.getAttribute('data-title');
    if(titleB) titleB.textContent = rowB.getAttribute('data-ver') || rowB.getAttribute('data-title');
    updateComparisonMix(Number.isFinite(compareState.mix) ? compareState.mix : 50);
    compareState.timer = window.setInterval(updateComparisonDisplay, 120);
  }

  function updateComparisonMix(value) {
    compareState.mix = Math.max(0,Math.min(100,Number(value) || 0));
    var mix = compareState.mix / 100;
    if(compareState.a) compareState.a.volume = Math.cos(mix * Math.PI / 2);
    if(compareState.b) compareState.b.volume = Math.sin(mix * Math.PI / 2);
    document.querySelectorAll('[data-compare-mix]').forEach(button => button.classList.toggle('active',Number(button.dataset.compareMix) === compareState.mix));
  }

  function setComparisonMix(value,button) {
    updateComparisonMix(value);
    if(button) button.blur();
  }

  async function toggleComparisonPlayback() {
    if(!compareState.a || !compareState.b) return;
    if(currentAudio && !currentAudio.paused) currentAudio.pause();
    if(compareState.playing) {
      compareState.a.pause(); compareState.b.pause(); compareState.playing = false;
    } else {
      var start = Math.min(compareState.a.currentTime || 0, compareState.b.currentTime || 0);
      var shortest = Math.min(compareState.a.duration || Infinity,compareState.b.duration || Infinity);
      if(!Number.isFinite(shortest) || start >= shortest - .12) start = 0;
      compareState.a.currentTime = start; compareState.b.currentTime = start;
      var results = await Promise.allSettled([compareState.a.play(),compareState.b.play()]);
      compareState.playing = results.some(result => result.status === 'fulfilled');
    }
    var button = document.getElementById('comparePlay');
    if(button) button.textContent = compareState.playing ? 'pause comparison' : 'play comparison';
  }

  function updateComparisonDisplay() {
    if(!compareState.a || !compareState.b) return;
    if(compareState.playing && Math.abs(compareState.a.currentTime - compareState.b.currentTime) > .12) compareState.b.currentTime = compareState.a.currentTime;
    var duration = Math.max(compareState.a.duration || 0, compareState.b.duration || 0);
    var current = Math.max(compareState.a.currentTime || 0, compareState.b.currentTime || 0);
    var seek = document.getElementById('compareSeek');
    if(seek && duration) seek.value = Math.round(current / duration * 1000);
    var time = document.getElementById('compareTime');
    if(time) time.textContent = `${fmt(current)} / ${fmt(duration)}`;
    if(duration && current >= duration - .08) {
      compareState.playing = false;
      var button = document.getElementById('comparePlay');
      if(button) button.textContent = 'play comparison';
    }
  }

  function seekComparison(value) {
    if(!compareState.a || !compareState.b) return;
    var duration = Math.max(compareState.a.duration || 0,compareState.b.duration || 0);
    var time = duration * Math.max(0,Math.min(1,(Number(value) || 0) / 1000));
    compareState.a.currentTime = Math.min(time,compareState.a.duration || time);
    compareState.b.currentTime = Math.min(time,compareState.b.duration || time);
    updateComparisonDisplay();
  }

  function destroyComparison() {
    window.clearInterval(compareState.timer);
    ['a','b'].forEach(side => {
      if(compareState[side]) { compareState[side].pause(); compareState[side].removeAttribute('src'); }
    });
    compareState = { a:null,b:null,timer:null,playing:false,mix:50 };
  }

  function destroyWorldAudioTools() { destroyComparison(); }


  function listeningHistory() {
    try { var value = JSON.parse(localStorage.getItem('akrasia_listening_history') || '[]'); return Array.isArray(value) ? value : []; }
    catch(error) { return []; }
  }

  function recordListeningState(row) {
    if(!archiveSettings?.rememberHistory || !row || !currentAudio || !Number.isFinite(currentAudio.currentTime)) return;
    if(Date.now() - historyWriteAt < 4500) return;
    historyWriteAt = Date.now();
    var key = worldRowKey(row);
    var history = listeningHistory().filter(item => item.key !== key);
    history.unshift({ key, title:row.getAttribute('data-title') || 'untitled', folder:row.getAttribute('data-sub') || 'root', version:row.getAttribute('data-ver') || 'v1', cover:row.getAttribute('data-cover') || '', position:Math.floor(currentAudio.currentTime), duration:Math.floor(currentAudio.duration || 0), playedAt:new Date().toISOString() });
    try { localStorage.setItem('akrasia_listening_history',JSON.stringify(history.slice(0,60))); } catch(error) {}
  }

  function resumeListeningPosition(row,audio) {
    if(!archiveSettings?.resumePlayback || !row || !audio) return;
    var requested = pendingHistoryResume && pendingHistoryResume.key === worldRowKey(row) ? pendingHistoryResume.position : null;
    pendingHistoryResume = null;
    var item = listeningHistory().find(entry => entry.key === worldRowKey(row));
    var position = Number(requested != null ? requested : item?.position) || 0;
    if(position > 5 && audio.duration && position < audio.duration * .94) audio.currentTime = position;
  }

  function renderListeningHistory() {
    var history = listeningHistory();
    document.getElementById('worldsBody').innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">listening history / this device</div><h1 class="worlds-title">return to where it stopped.</h1><p class="worlds-copy">Playback positions stay local to this device and can be disabled or cleared in settings.</p></div></section>${history.length ? `<div class="history-list">${history.map(item => `<article class="history-item"><div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.folder + ' / ' + item.version)} / ${fmt(item.position)} of ${fmt(item.duration)}</span></div><button class="world-action" type="button" onclick="resumeHistoryItem(decodeURIComponent('${encodeURIComponent(item.key)}'),${Number(item.position)||0})">resume</button></article>`).join('')}</div>` : '<div class="world-empty">Listening history is empty.</div>'}`;
  }

  function resumeHistoryItem(key,position) {
    var row = rowByWorldKey(key);
    if(!row) return showAppNotice('that file is no longer available.','error');
    pendingHistoryResume = { key,position };
    buildQueue();
    var index = audioQueue.indexOf(row);
    if(index >= 0) {
      viewerOrigin = 'worlds';
      playTrackFromQueue(index);
      openWorldPlayer();
    }
  }

  function clearListeningHistory() {
    localStorage.removeItem('akrasia_listening_history');
    showAppNotice('listening history cleared.');
    if(worldsCurrentView === 'history') renderListeningHistory();
  }

  function renderArchiveChangelog() {
    var entries = archiveChangelog.length ? archiveChangelog : baseRows().slice().sort((a,b) => (b.getAttribute('data-date') || '').localeCompare(a.getAttribute('data-date') || '')).slice(0,40).map(row => ({ action:'indexed',title:row.getAttribute('data-title'),changed_fields:[row.getAttribute('data-type'),row.getAttribute('data-ver')],happened_at:row.getAttribute('data-asset-date') }));
    document.getElementById('worldsBody').innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">archive changes / visible provenance</div><h1 class="worlds-title">the archive remembers its own edits.</h1><p class="worlds-copy">New files, metadata changes and removals resolve into a readable history instead of disappearing silently.</p></div></section>${entries.length ? `<div class="changelog-list">${entries.map(entry => `<article class="change-item"><div><strong>${escapeHtml((entry.action || 'changed') + ' / ' + (entry.title || 'archive item'))}</strong><span>${escapeHtml((entry.changed_fields || []).join(', ') || 'metadata')} </span></div><span>${escapeHtml(entry.happened_at ? new Date(entry.happened_at).toLocaleString() : '')}</span></article>`).join('')}</div>` : '<div class="world-empty">No archive changes recorded yet.</div>'}`;
  }

  function defaultArchiveSettings() {
    return { motion:window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'calm' : 'full', blur:true, contrast:'standard', lyricScale:1, glowScale:1, rememberHistory:true, resumePlayback:true };
  }

  function loadArchiveSettings() {
    var stored = {};
    try { stored = JSON.parse(localStorage.getItem('akrasia_settings') || '{}') || {}; } catch(error) {}
    archiveSettings = Object.assign(defaultArchiveSettings(),stored);
    archiveSettings.motion = ['full','calm','off'].includes(archiveSettings.motion) ? archiveSettings.motion : 'full';
    archiveSettings.contrast = ['standard','high'].includes(archiveSettings.contrast) ? archiveSettings.contrast : 'standard';
    archiveSettings.lyricScale = Math.max(.75,Math.min(1.45,Number(archiveSettings.lyricScale) || 1));
    archiveSettings.glowScale = Math.max(0,Math.min(1.5,Number(archiveSettings.glowScale) || 1));
    applyArchiveSettings();
  }

  function syncRangeControl(input) {
    if(!input || input.type !== 'range') return;
    var min = Number(input.min || 0);
    var max = Number(input.max || 100);
    var value = Number(input.value || min);
    var progress = max > min ? Math.max(0,Math.min(100,(value - min) / (max - min) * 100)) : 0;
    input.style.setProperty('--range-progress',progress.toFixed(2) + '%');
  }

  function initRangeControls(root) {
    (root || document).querySelectorAll('input[type="range"]').forEach(syncRangeControl);
  }

  function saveArchiveSettings() {
    if(!archiveSettings) return;
    try { localStorage.setItem('akrasia_settings',JSON.stringify(archiveSettings)); } catch(error) {}
    applyArchiveSettings();
  }

  function applyArchiveSettings() {
    if(!archiveSettings) return;
    applyArchiveSettingValue('motion');
    applyArchiveSettingValue('blur');
    applyArchiveSettingValue('contrast');
    applyArchiveSettingValue('lyricScale');
    applyArchiveSettingValue('glowScale');
  }

  function applyArchiveSettingValue(key) {
    if(!archiveSettings) return;
    var root = document.documentElement;
    if(key === 'motion') root.dataset.motion = archiveSettings.motion;
    if(key === 'blur') root.dataset.blur = archiveSettings.blur ? 'on' : 'off';
    if(key === 'contrast') root.dataset.contrast = archiveSettings.contrast;
    if(key === 'lyricScale') root.style.setProperty('--user-lyric-scale',archiveSettings.lyricScale);
    if(key === 'glowScale') root.style.setProperty('--user-glow-scale',archiveSettings.glowScale);
  }

  function settingToggleHtml(key,title,copy) {
    var on = Boolean(archiveSettings[key]);
    return `<div class="setting-row"><div class="setting-copy"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(copy)}</span></div><button class="setting-toggle ${on ? 'on' : ''}" type="button" aria-label="${escapeAttr(title)}" aria-pressed="${on}" onclick="toggleArchiveSetting('${key}',this)"><i></i></button></div>`;
  }

  function openSettings() {
    var viewport = document.getElementById('settingsViewport');
    document.body.classList.add('settings-open');
    openAnimatedSurface(viewport);
    viewport.setAttribute('aria-hidden','false');
    renderSettingsPage();
    setAppSection('settings');
    syncMobileExitControl();
  }

  function closeSettings(restore) {
    var viewport = document.getElementById('settingsViewport');
    if(viewport) viewport.setAttribute('aria-hidden','true');
    document.body.classList.remove('settings-open');
    closeAnimatedSurface(viewport, syncMobileExitControl);
    if(restore !== false) restoreUnderlyingSection();
  }

  function renderSettingsPage() {
    var historyCount = listeningHistory().length;
    document.getElementById('settingsGroups').innerHTML = `<section class="settings-group"><h3>motion + display</h3><div class="setting-row"><div class="setting-copy"><strong>motion</strong><span>Choose the full interface, a quieter rhythm, or no transitions.</span></div><select onchange="setArchiveSetting('motion',this.value)"><option value="full"${archiveSettings.motion === 'full' ? ' selected' : ''}>full</option><option value="calm"${archiveSettings.motion === 'calm' ? ' selected' : ''}>calm</option><option value="off"${archiveSettings.motion === 'off' ? ' selected' : ''}>off</option></select></div>${settingToggleHtml('blur','glass blur','Turn translucent blur on or off.')}<div class="setting-row"><div class="setting-copy"><strong>contrast</strong><span>Strengthen borders and secondary text.</span></div><select onchange="setArchiveSetting('contrast',this.value)"><option value="standard"${archiveSettings.contrast === 'standard' ? ' selected' : ''}>standard</option><option value="high"${archiveSettings.contrast === 'high' ? ' selected' : ''}>high</option></select></div><div class="setting-row"><div class="setting-copy"><strong>reactive glow</strong><span>Set the intensity of lyric and player light.</span></div><input type="range" min="0" max="150" value="${Math.round(archiveSettings.glowScale * 100)}" oninput="syncRangeControl(this);setArchiveSetting('glowScale',this.value/100,false)" onchange="saveArchiveSettings()"></div></section><section class="settings-group"><h3>lyrics + playback</h3><div class="setting-row"><div class="setting-copy"><strong>lyric size</strong><span>Scale focused synchronized lyrics.</span></div><input type="range" min="75" max="145" value="${Math.round(archiveSettings.lyricScale * 100)}" oninput="syncRangeControl(this);setArchiveSetting('lyricScale',this.value/100,false)" onchange="saveArchiveSettings()"></div>${settingToggleHtml('rememberHistory','listening history',`${historyCount} saved position${historyCount === 1 ? '' : 's'} on this device.`)}${settingToggleHtml('resumePlayback','resume playback','Continue from the last meaningful position.')}<div class="setting-row"><div class="setting-copy"><strong>clear listening history</strong><span>Remove every saved position from this device.</span></div><button class="settings-action" type="button" onclick="clearListeningHistory();renderSettingsPage()">clear</button></div></section><section class="settings-group"><h3>opening</h3><div class="setting-row"><div class="setting-copy"><strong>opening cinematic</strong><span>Replay the first-visit introduction.</span></div><button class="settings-action" type="button" onclick="replayArchiveIntro()">replay</button></div></section><section class="settings-group settings-reference"><h3>reference</h3><div class="setting-row"><div class="setting-copy"><strong>akrasia guidelines</strong><span>Open the local identity and interface guide.</span></div><button class="settings-action" type="button" onclick="window.open('AKRASIA_GUIDELINES.html','_blank','noopener')">open guide</button></div></section>`;
    initRangeControls(document.getElementById('settingsGroups'));
  }

  function toggleArchiveSetting(key,control) {
    archiveSettings[key] = !archiveSettings[key];
    saveArchiveSettings();
    if(control) {
      control.classList.toggle('on',Boolean(archiveSettings[key]));
      control.setAttribute('aria-pressed',archiveSettings[key] ? 'true' : 'false');
    }
  }

  function setArchiveSetting(key,value,persist) {
    archiveSettings[key] = value;
    applyArchiveSettingValue(key);
    if(persist !== false) saveArchiveSettings();
  }

  function replayArchiveIntro() {
    try { localStorage.removeItem('akrasia_cinematic_intro_seen_v3'); } catch(error) {}
    window.location.reload();
  }

  async function createTemporaryAccessLink() {
    if(!requireAdmin() || !supabaseClient) return showAppNotice('temporary links need Supabase.','error');
    var row = rowByWorldKey(document.getElementById('passAsset')?.value);
    var duration = Math.max(60,Math.min(604800,Number(document.getElementById('passDuration')?.value) || 3600));
    var path = row && row.getAttribute('data-storage-path');
    if(!path) return showAppNotice('this item has no remote storage path.','error');
    var result = await supabaseClient.storage.from(STORAGE_BUCKET).createSignedUrl(path,duration,{ download:false });
    if(result.error || !result.data?.signedUrl) return showAppNotice(result.error?.message || 'could not create link.','error');
    var output = document.getElementById('accessPassResult');
    output.innerHTML = `<a href="${escapeAttr(result.data.signedUrl)}" target="_blank" rel="noopener">${escapeHtml(result.data.signedUrl)}</a><br>expires ${escapeHtml(new Date(Date.now()+duration*1000).toLocaleString())}`;
    try { await navigator.clipboard.writeText(result.data.signedUrl); showAppNotice('temporary access link copied.'); } catch(error) { showAppNotice('temporary access link created.'); }
  }

  function renderPremieres() {
    var list = archivePremieres.slice().sort((a,b) => new Date(a.starts_at) - new Date(b.starts_at));
    document.getElementById('worldsBody').innerHTML = `<section class="worlds-intro"><div class="worlds-intro-copy"><div class="worlds-kicker">live premieres / one shared clock</div><h1 class="worlds-title">everyone hears it together.</h1><p class="worlds-copy">Scheduled broadcasts hold their queue until the countdown reaches zero, then the live room starts automatically for the admin.</p></div></section>${list.length ? `<div class="premiere-grid">${list.map(item => { var starts = new Date(item.starts_at); var future = starts.getTime() > Date.now(); return `<article class="premiere-card ${future ? '' : 'ready'}"><div class="premiere-state">${future ? 'soon' : 'live'}</div><div><h3>${escapeHtml(item.title || 'akrasia premiere')}</h3><p>${escapeHtml((item.queue_length || item.queue?.length || 0) + ' queued items / ' + (item.status || 'scheduled'))}</p></div><div class="premiere-time">${escapeHtml(starts.toLocaleString())}<br><button class="world-action" type="button" onclick="closeWorldsHub(false);openLiveRoom()">open live</button></div></article>`; }).join('')}</div>` : '<div class="world-empty">No live premieres are scheduled.</div>'}`;
  }

  async function loadArchiveExtras() {
    if(!supabaseClient) return;
    var results = await Promise.all([
      supabaseClient.from('archive_changelog').select('*').order('happened_at',{ascending:false}).limit(100),
      supabaseClient.from('live_premieres').select('*').order('starts_at',{ascending:true}).limit(50)
    ]);
    if(!results[0].error) archiveChangelog = results[0].data || [];
    if(!results[1].error) archivePremieres = results[1].data || [];
    hydrateUpcomingPremiere();
  }

  function hydrateUpcomingPremiere() {
    if(!isAdmin || liveQueue.length) return;
    var upcoming = archivePremieres.find(item => new Date(item.starts_at).getTime() > Date.now() && item.status !== 'ended');
    if(!upcoming || !Array.isArray(upcoming.queue)) return;
    liveQueue = upcoming.queue.map(item => findLiveRow(item.key)).filter(Boolean).map(rowToLiveQueueItem);
    liveQueueIndex = -1;
    renderLiveQueue();
  }

  async function scheduleLivePremiere(inputId) {
    if(!requireAdmin()) return;
    if(liveRehearsal) return showAppNotice('premieres stay disabled during a private rehearsal.','error');
    var input = document.getElementById(inputId);
    if(!input?.value) return showAppNotice('choose a premiere date and time.','error');
    var startsAt = safeDateTime(input.value);
    if(!startsAt || new Date(startsAt).getTime() <= Date.now()+5000) return showAppNotice('premiere time must be in the future.','error');
    if(!liveQueue.length) return showAppNotice('add archive items to the live queue first.','error');
    var publicQueue = liveQueue.filter(item => item.source === 'archive').map(item => ({ key:item.key,title:item.title,type:item.type,source:'archive' }));
    if(!publicQueue.length) return showAppNotice('a scheduled premiere needs at least one archive item.','error');
    var title = cleanSingleLine(liveState?.title || liveQueue[0].title || 'akrasia premiere',120);
    var firstPublic = liveQueue.find(item => item.source === 'archive');
    var payload = { room_id:'main',title,starts_at:startsAt,status:'scheduled',queue:publicQueue,queue_length:publicQueue.length,cover:firstPublic?.cover || '',created_at:new Date().toISOString() };
    if(supabaseClient) {
      var result = await supabaseClient.from('live_premieres').insert(payload).select().single();
      if(result.error) return showAppNotice(result.error.message,'error');
      archivePremieres.push(result.data);
    } else archivePremieres.push(Object.assign({id:'local-'+Date.now()},payload));
    liveCountdownAction = 'queue'; liveCountdownAutoStart = true; countdownAutoStarted = false;
    await saveLiveState(Object.assign({},liveState,{room_id:'main',is_live:false,countdown_target:startsAt,countdown_action:'queue',countdown_auto_start:true,queue:publicQueue,queue_index:-1,queue_length:publicQueue.length,scene:'stage',updated_at:new Date().toISOString()}));
    showAppNotice('live premiere scheduled.');
    renderLiveState(liveState);
  }

  async function markActivePremiere(status) {
    if(liveRehearsal || !isAdmin || !supabaseClient || !archivePremieres.length) return;
    var candidates = archivePremieres.filter(item => item.status === 'scheduled' || item.status === 'live').sort((a,b) => Math.abs(new Date(a.starts_at)-Date.now()) - Math.abs(new Date(b.starts_at)-Date.now()));
    var premiere = candidates[0];
    if(!premiere || Math.abs(new Date(premiere.starts_at).getTime()-Date.now()) > 86400000) return;
    var result = await supabaseClient.from('live_premieres').update({status,updated_at:new Date().toISOString()}).eq('id',premiere.id);
    if(!result.error) {
      premiere.status = status;
      premiere.updated_at = new Date().toISOString();
    }
  }

  async function setLiveScene(scene) {
    if(!requireAdmin()) return;
    var safeScene = ['stage','cover','lyrics','archive','blackout','credits'].includes(scene) ? scene : 'stage';
    await saveLiveState(Object.assign({},liveState,{room_id:'main',scene:safeScene,updated_at:new Date().toISOString()}));
    recordLiveRehearsalEvent('scene',safeScene);
    showAppNotice(`director scene: ${safeScene}`);
  }

  function queueWorldForLive(key) {
    if(!requireAdmin()) return;
    var group = getWorld(key);
    if(!group) return;
    var rows = group.audio.concat(group.visuals).filter(row => rowMediaUrl(row));
    rows.forEach(row => liveQueue.push(rowToLiveQueueItem(row)));
    liveQueueIndex = liveQueue.length ? Math.max(-1,liveQueueIndex) : -1;
    renderLiveQueue();
    saveLiveState(Object.assign({},liveState,{room_id:'main'},queueMeta(),{updated_at:new Date().toISOString()}));
    closeWorldsHub(false);
    openLiveRoom();
    toggleLiveAdminDrawer(true);
    showAppNotice(`${rows.length} world files added to live queue.`);
  }
