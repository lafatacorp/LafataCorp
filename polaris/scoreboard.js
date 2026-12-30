(() => {
  const byId = id => document.getElementById(id);
  const el = (tag, value = '', style = '') => {
    const node = document.createElement(tag);
    node.textContent = value;
    node.className = style;
    return node;
  };
  const schedule = 'https://www.nhl.com/stars/schedule';
  const url = game => /^202602\d{4}$/.test(game.game_id)
    ? 'https://www.nhl.com/gamecenter/' + game.game_id : schedule;
  const day = game => new Date(game.start).toLocaleDateString('en-US', {
    timeZone:'America/Chicago', month:'short', day:'numeric'
  });
  function tile(title, value, note, live = false) {
    const block = el('div', '', live ? 'state-live' : '');
    block.append(el('span', title), el('strong', value), el('small', note));
    return block;
  }
  function showBox(game, box) {
    const section = byId('boxscore');
    const link = el('a', 'Official NHL box score');
    link.href = url(game);
    section.replaceChildren(el('p', 'Dallas skaters · ' + game.date, 'section-label'),
      el('h2', game.score, 'section-title'), link);
    if (!box || box.id !== game.game_id || !box.skaters?.length) return;
    const table = el('table');
    table.setAttribute('aria-label', 'Dallas skater box score');
    const head = table.createTHead().insertRow();
    for (const title of ['Player', 'G', 'A', 'PTS', 'SOG', 'TOI']) head.append(el('th', title));
    const body = table.createTBody();
    for (const p of box.skaters) {
      const row = body.insertRow();
      const points = p.goals + p.assists;
      row.append(el('th', p.name + ' · ' + p.position), el('td', p.goals), el('td', p.assists),
        el('td', points, points ? 'point' : ''), el('td', p.shots), el('td', p.toi));
    }
    section.append(el('p', 'Shots on goal: ' + game.away + ' ' + box.away_sog +
      ' · ' + game.home + ' ' + box.home_sog, 'note'), table);
  }
  let previous = '';
  function render(data) {
    const {focus, next, standing, recent, box} = data;
    const time = Date.parse(data.updated_at);
    const live = ['LIVE','CRIT'].includes(focus?.game_state);
    const age = Date.now() - time;
    if (!Number.isFinite(age) || age < -300000 || age > (live ? 15 : 720) * 60000 ||
        !recent?.length || !focus || (next && Date.parse(next.start) <= Date.now())) {
      throw Error('Stale feed');
    }
    if (previous === data.updated_at) return;
    const list = byId('resultsList');
    list.replaceChildren();
    for (const g of recent) {
      const home = g.home === 'DAL';
      const win = home ? g.home_score > g.away_score : g.away_score > g.home_score;
      const row = el('a');
      row.href = url(g);
      const extra = ['OT','SO'].includes(g.finish) ? ' (' + g.finish + ')' : '';
      row.append(el('span', day(g)), el('span', (home ? 'vs ' + g.away : 'at ' + g.home) + extra),
        el('strong', home ? g.home_score + ' – ' + g.away_score : g.away_score + ' – ' + g.home_score),
        el('b', win ? 'W' : extra ? 'OTL' : 'L', win ? 'win' : ''));
      list.append(row);
    }
    byId('form').textContent = standing ? 'Last 5: ' + standing.last5.join('-') +
      '   ·   Last 10: ' + standing.last10.join('-') : '';
    const strip = byId('gameStatus');
    strip.replaceChildren(tile(focus.state_label, focus.score, live ? focus.detail :
      (['OFF','FINAL'].includes(focus.game_state) ? day(focus) + ' · Final' : focus.start_label), live));
    if (next) strip.append(tile('Next game', next.matchup, next.detail));
    if (standing) strip.append(tile('Season record', standing.record.join('-'), standing.points + ' points'),
      tile('Division', standing.division + ' · #' + standing.rank, 'Regular season'));
    const stamp = byId('feedTime');
    stamp.className = '';
    stamp.textContent = 'NHL feed · Updated ' + new Date(time).toLocaleString('en-US', {
      month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:'America/Chicago'
    }) + ' CT';
    showBox(recent[0], box);
    previous = data.updated_at;
  }
  async function refresh() {
    try {
      const response = await fetch('game-status.json?t=' + Date.now(), {
        cache:'no-store', signal:AbortSignal.timeout(12000)
      });
      if (!response.ok) throw Error('Feed unavailable');
      render(await response.json());
    } catch {
      previous = '';
      const link = el('a', 'Official Dallas schedule', 'correction-link');
      link.href = schedule;
      byId('gameStatus').replaceChildren(tile('Dallas Stars', 'Updates delayed', 'Check NHL.com for the latest score.'), link);
      byId('resultsList').replaceChildren();
      byId('form').textContent = '';
      byId('boxscore').replaceChildren(link.cloneNode(true));
      byId('feedTime').textContent = 'Current scores unavailable';
      byId('feedTime').className = 'warn';
    }
  }
  refresh();
  setInterval(refresh, 60000);
})();
