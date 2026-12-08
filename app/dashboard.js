(function () {
  'use strict';
  const analytics = window.FlappyAnalytics.createAnalytics(window.localStorage);
  const board = window.FlappyLeaderboard.createLeaderboard(window.localStorage);
  const $ = (id) => document.getElementById(id);
  function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }

  function render() {
    const s = analytics.summary();
    const tiles = [
      ['Sessions', s.sessions], ['Rounds', s.rounds], ['Best score', s.bestScore],
      ['Average score', s.avgScore.toFixed(1)], ['Total jumps', s.totalJumps],
      ['Jumps per second', s.jumpsPerSecond.toFixed(2)], ['Avg round (s)', s.avgRoundSeconds.toFixed(1)], ['Play time (s)', s.totalPlaySeconds.toFixed(0)],
    ];
    $('tiles').textContent = '';
    for (const [label, value] of tiles) {
      const t = el('div', '', 'tile');
      t.appendChild(el('b', String(value)));
      t.appendChild(document.createTextNode(label));
      $('tiles').appendChild(t);
    }
    const max = Math.max(1, ...s.scoreBuckets.map((b) => b.count));
    $('buckets').textContent = '';
    for (const b of s.scoreBuckets) {
      const row = el('div', '', 'bar');
      row.appendChild(el('span', b.label.padStart(5)));
      const fill = el('span', '', 'fill');
      fill.style.width = Math.round((b.count / max) * 300) + 'px';
      row.appendChild(fill);
      row.appendChild(el('span', String(b.count)));
      $('buckets').appendChild(row);
    }
    $('rounds').textContent = '';
    for (const r of s.recentRounds.slice().reverse()) {
      const tr = document.createElement('tr');
      for (const v of [r.score, r.jumps, (r.durationMs / 1000).toFixed(1), r.theme]) tr.appendChild(el('td', String(v)));
      $('rounds').appendChild(tr);
    }
    $('lb').textContent = '';
    for (const e of board.top(10)) $('lb').appendChild(el('li', e.name + '  ' + e.score));
  }
  $('export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([analytics.exportJson()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'flappy-kiro-analytics.json'; a.click();
    URL.revokeObjectURL(url);
  });
  $('clear').addEventListener('click', () => { analytics.clear(); board.clear(); render(); });
  render();
})();
