(() => {
  const byId = id => document.getElementById(id);
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    byId('local-experiments')?.removeAttribute('hidden');
  }
  const form = byId('lab');
  const search = byId('lab-search');
  const rows = [...form.querySelectorAll('.lab-files li')];
  const views = [...form.querySelectorAll('[data-view]')];
  const seek = byId('lab-seek');
  const play = byId('lab-play');
  const lyric = byId('lab-lyric');
  const glow = byId('lab-glow');
  const worldText = {
    overview: 'untitled sketch / a demo Song World',
    versions: 'v2 / second pass | v1 / first take',
    artifacts: 'cover study / visual | session notes / text'
  };
  const lines = ['let the room go quiet', '...', 'there is still a little light'];
  let timer = null;
  let startedAt = 0;
  const duration = Number(seek.max);

  function filter() {
    const query = search.value.trim().toLowerCase();
    rows.forEach(row => { row.hidden = !row.querySelector('summary').textContent.toLowerCase().includes(query); });
    byId('lab-empty').hidden = rows.some(row => !row.hidden);
  }

  function showView(view) {
    views.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    byId('lab-world').textContent = worldText[view];
  }

  function render(seconds) {
    const line = lines[seconds < 4 ? 0 : seconds < 8 ? 1 : 2];
    if (lyric.textContent !== line) lyric.textContent = line;
    lyric.classList.toggle('glow', glow.checked);
    byId('lab-time').textContent = `0:${String(Math.floor(seconds)).padStart(2, '0')} / 0:12`;
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = '\u25b6';
    play.title = 'Play lyric demo';
    play.setAttribute('aria-label', play.title);
  }

  function jump(seconds) {
    seek.value = seconds;
    startedAt = performance.now() - seconds * 1000;
    render(seconds);
  }

  search.addEventListener('input', filter);
  views.forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
  form.querySelectorAll('[data-time]').forEach(button => button.addEventListener('click', () => jump(Number(button.dataset.time))));
  seek.addEventListener('input', () => jump(Number(seek.value)));
  glow.addEventListener('change', () => render(Number(seek.value)));
  play.addEventListener('click', () => {
    if (timer !== null) return stop();
    jump(Number(seek.value) === duration ? 0 : Number(seek.value));
    play.textContent = '\u275a\u275a';
    play.title = 'Pause lyric demo';
    play.setAttribute('aria-label', play.title);
    timer = setInterval(() => {
      const seconds = Math.min(duration, (performance.now() - startedAt) / 1000);
      seek.value = seconds;
      render(seconds);
      if (seconds === duration) stop();
    }, 100);
  });
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    stop();
    rows.forEach(row => { row.querySelector('details').open = false; });
    showView('overview');
    setTimeout(() => { filter(); jump(0); }, 0);
  });
  render(0);
})();
