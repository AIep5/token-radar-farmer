// Farmer-First Ledger: the page. No framework, no network, no fetch.
// It reads window.RADAR (written by main.ts from the same board), renders the
// board, the farm card and the live view, and answers the three staged views
// the screenshots use: ?view=board, ?view=detail&slug=<slug>,
// ?view=filtered&category=<category>&sort=<key>.

(function () {
  'use strict';

  var D = window.RADAR;
  if (!D || !D.rows) return;

  var params = new URLSearchParams(window.location.search);
  var view = params.get('view') || 'board';

  // ------------------------------------------------------------ formatting

  function usd(v) {
    if (v === null || v === undefined) return '—';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(v).toLocaleString('en-US');
  }

  function usdFull(v) {
    return '$' + Math.round(v).toLocaleString('en-US');
  }

  function compact(v) {
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
    return '$' + (Math.round(v * 10) / 10);
  }

  function pct(v) {
    if (v === null || v === undefined) return { text: '—', cls: 'zero' };
    var n = Math.round(v * 10) / 10;
    if (n > 0) return { text: '+' + n.toFixed(1) + '%', cls: 'pos' };
    if (n < 0) return { text: n.toFixed(1) + '%', cls: 'neg' };
    return { text: '0.0%', cls: 'zero' };
  }

  function ageText(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days < 365) return days + 'd';
    return (days / 365).toFixed(1) + 'y';
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function $(id) { return document.getElementById(id); }

  // ------------------------------------------------------------ masthead + model strip

  var top = D.rows[0];
  $('masthead-stats').innerHTML =
    '<dt>Board rows</dt><dd>' + D.board_size + '</dd>' +
    '<dt>Watchlist covered</dt><dd>' + D.watchlist_size + ' / ' + D.watchlist_size + '</dd>' +
    '<dt>Early rows</dt><dd>' + D.early_size + '</dd>' +
    '<dt>Top implied value</dt><dd>' + usd(top.implied_value_usd) + '</dd>' +
    '<dt>Model</dt><dd>' + esc(D.model_version) + '</dd>';

  $('model-strip').innerHTML =
    '<span class="chip">Curve fitted on <b>' + D.fit.traded + '</b> traded tokens</span>' +
    '<span class="chip">In-sample R&sup2; <b>' + D.fit.in_sample_r2.toFixed(2) + '</b></span>' +
    '<span class="chip">Walk-forward rank correlation <b>' + D.fit.walk_forward_spearman.toFixed(2) + '</b> (TVL alone ' + D.fit.walk_forward_tvl_only_spearman.toFixed(2) + ')</span>' +
    '<span class="chip">Leave-one-out median error <b>&times;' + Math.pow(10, D.fit.loo_median_abs_err_log10).toFixed(1) + '</b></span>' +
    '<span class="chip">Rank ranges from <b>' + D.fit.bootstrap_resamples + '</b> bootstrap refits</span>';

  // ------------------------------------------------------------ controls

  var categories = [];
  D.rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) === -1) categories.push(r.category);
  });
  categories.sort();
  var catSel = $('cat');
  categories.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c;
    o.textContent = c;
    catSel.appendChild(o);
  });

  var state = {
    q: '',
    cat: params.get('category') || '',
    sort: params.get('sort') || 'implied',
  };
  if (view === 'filtered') {
    catSel.value = state.cat;
    $('sort').value = state.sort;
  }
  $('q').addEventListener('input', function (e) { state.q = e.target.value.trim().toLowerCase(); renderBoard(); });
  catSel.addEventListener('change', function (e) { state.cat = e.target.value; renderBoard(); });
  $('sort').addEventListener('change', function (e) { state.sort = e.target.value; renderBoard(); });

  // ------------------------------------------------------------ sorting + filtering

  // The setup gas for a row's capital tier: $8 under $150, $12 at or above it —
  // the same budget the farm card shows. Capital mostly comes home; gas never
  // does, so value per gas dollar ranks a farm by what each sunk dollar buys.
  function gasFor(r) {
    return r.capital_usd >= 150 ? 12 : 8;
  }

  function sortedRows() {
    var rows = D.rows.slice();
    if (state.sort === 'cheapest') {
      rows.sort(function (a, b) { return a.capital_usd - b.capital_usd || b.implied_value_usd - a.implied_value_usd; });
    } else if (state.sort === 'payback') {
      rows.sort(function (a, b) { return b.payback_ratio - a.payback_ratio || b.implied_value_usd - a.implied_value_usd; });
    } else if (state.sort === 'gasvalue') {
      rows.sort(function (a, b) { return (b.implied_value_usd / gasFor(b)) - (a.implied_value_usd / gasFor(a)) || b.implied_value_usd - a.implied_value_usd; });
    } else if (state.sort === 'tvl') {
      rows.sort(function (a, b) { return b.tvl_usd - a.tvl_usd; });
    } else if (state.sort === 'growth') {
      rows.sort(function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); });
    } else {
      rows.sort(function (a, b) { return a.rank - b.rank; });
    }
    return rows;
  }

  function visibleRows() {
    return sortedRows().filter(function (r) {
      if (state.cat && r.category !== state.cat) return false;
      if (state.q && (r.name + ' ' + r.slug).toLowerCase().indexOf(state.q) === -1) return false;
      return true;
    });
  }

  // ------------------------------------------------------------ board

  var hotSlug = null;

  function renderBoard() {
    var rows = visibleRows();
    var body = $('board-body');
    var html = '';
    rows.forEach(function (r) {
      var p = pct(r.change_7d);
      html += '<tr data-slug="' + esc(r.slug) + '"' + (r.slug === hotSlug ? ' class="hot"' : '') + '>' +
        '<td class="num">' + r.rank + '</td>' +
        '<td class="name">' + esc(r.name) + '<small>' + esc(r.slug) + '</small></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td>' +
        '<td class="num ' + p.cls + '">' + p.text + '</td>' +
        '<td class="num">' + ageText(r.age_days) + '</td>' +
        '<td class="num"><b>' + usd(r.implied_value_usd) + '</b></td>' +
        '<td class="num">$' + r.capital_usd + '</td>' +
        '<td class="num">' + compact(r.payback_ratio) + ' / $1</td>' +
        '</tr>';
    });
    body.innerHTML = html;
    body.querySelectorAll('tr').forEach(function (tr) {
      tr.addEventListener('click', function () { showDetail(tr.getAttribute('data-slug')); });
    });
    var note = '';
    if (state.cat || state.q) {
      note = 'Showing ' + rows.length + ' of ' + D.board_size + ' rows' +
        (state.cat ? ' in ' + state.cat : '') + (state.q ? ' matching "' + state.q + '"' : '') + '.';
    }
    var fn = $('filter-note');
    fn.hidden = !note;
    fn.textContent = note;
    $('board-foot').textContent = rows.length + ' rows. Implied value is the ledger’s own claim from the ' +
      'sealed snapshot of ' + D.as_of + '; farm cost is the capital the plan asks for, payback is ' +
      'implied value per $1 farmed, and value per gas dollar is implied value divided by the setup gas ' +
      '($8 under $150 of capital, $12 at or above it) — the gas is the money that never comes back, ' +
      'the capital mostly does. Click a row for its farm card.';
    document.title = 'Farmer-First Ledger: pre-token protocols ranked by implied value';
  }

  // ------------------------------------------------------------ farm card

  function stepParts(step) {
    // A step reads "Action. Cost: $x. Time: y." — split the cost and time back out.
    var m = step.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
    if (!m) return { text: step, cost: '', time: '' };
    return { text: m[1], cost: m[2], time: m[3] };
  }

  // A protocol can list dozens of chains; the farm card shows the first five
  // and tucks the rest behind a button that expands them in place.
  function chainsHtml(chains) {
    if (!chains || chains.length === 0) return 'no chain listed';
    if (chains.length <= 5) return esc(chains.join(', '));
    var rest = chains.length - 5;
    return esc(chains.slice(0, 5).join(', ')) +
      ' <button type="button" class="chains-more" data-rest="' + rest + '">&hellip;and ' + rest + ' more</button>' +
      '<span class="chains-rest" hidden>, ' + esc(chains.slice(5).join(', ')) + '</span>';
  }

  function showDetail(slug) {
    var row = null;
    D.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) return;
    hotSlug = slug;
    var p = pct(row.change_7d);
    var range = row.rank_range ? 'Rank range under refit: ' + row.rank_range[0] + '–' + row.rank_range[1] + ' (5th–95th percentile over ' + D.fit.bootstrap_resamples + ' bootstrap refits).' : '';
    var anchor = row.anchor
      ? '<p class="anchor-line">Nearest traded anchor' + (row.anchor.same_category ? ' in the same category' : ' by size') + ': <b>' + esc(row.anchor.name) + '</b> — TVL ' + usd(row.anchor.tvl_usd) +
        ', market cap ' + usd(row.anchor.mcap_usd) + ', mcap / TVL ' + row.anchor.ratio.toFixed(2) +
        '. The curve was fitted on anchors like this one.</p>'
      : '';
    var steps = row.farm_steps.map(function (s) {
      var parts = stepParts(s);
      return '<li><div>' + esc(parts.text) + '</div><div class="cost"><b>' + esc(parts.cost) + '</b><br>' + esc(parts.time) + '</div></li>';
    }).join('');
    var holdDays = 30;
    row.farm_steps.forEach(function (s) {
      var m = s.match(/Hold the position for at least (\d+) days/);
      if (m) holdDays = parseInt(m[1], 10);
    });
    $('detail').innerHTML =
      '<article class="farm-card">' +
      '<h2>#' + row.rank + ' ' + esc(row.name) + ' <small>' + esc(row.slug) + ' &middot; ' + esc(row.category || 'uncategorised') + ' &middot; ' + chainsHtml(row.chains) + '</small></h2>' +
      '<div class="farm-meta">' +
      '<div>TVL <b>' + usd(row.tvl_usd) + '</b></div>' +
      '<div>7-day <b class="' + p.cls + '">' + p.text + '</b></div>' +
      '<div>Age <b>' + ageText(row.age_days) + '</b></div>' +
      '<div>Implied value <b>' + usdFull(row.implied_value_usd) + '</b></div>' +
      '<div><span>Records no token — the snapshot is not proof one does not exist.</span></div>' +
      '</div>' +
      '<div class="decomp">' +
      '<span class="pill"><span>Base from the curve</span><b>' + usd(row.base_usd) + '</b></span><span class="arrow">&times;</span>' +
      '<span class="pill"><span>Growth tilt</span><b>' + row.growth_factor.toFixed(2) + '</b></span><span class="arrow">&times;</span>' +
      '<span class="pill"><span>Maturity tilt</span><b>' + row.maturity_factor.toFixed(2) + '</b></span><span class="arrow">=</span>' +
      '<span class="pill final"><span>Implied value</span><b>' + usd(row.implied_value_usd) + '</b></span>' +
      '</div>' +
      anchor +
      '<div class="farm-totals">' +
      '<div class="farm-total"><span>Capital to farm</span><b>$' + row.capital_usd + '</b></div>' +
      '<div class="farm-total"><span>Gas budget</span><b>~$' + (row.capital_usd >= 150 ? 12 : 8) + '</b></div>' +
      '<div class="farm-total"><span>Hold at least</span><b>' + holdDays + ' days</b></div>' +
      '<div class="farm-total"><span>Implied per $1 farmed</span><b>' + compact(row.payback_ratio) + '</b></div>' +
      '</div>' +
      '<ol class="farm-steps">' + steps + '</ol>' +
      '<div class="copy-row"><button class="copy-btn" id="copy-plan" type="button">Copy this plan</button>' +
      '<span class="copy-note" id="copy-note">Six steps, costed. Paste it into your own farm log.</span></div>' +
      (range ? '<p class="range-note">' + range + '</p>' : '') +
      '</article>';
    var moreBtn = $('detail').querySelector('.chains-more');
    if (moreBtn) moreBtn.addEventListener('click', function () {
      var rest = $('detail').querySelector('.chains-rest');
      var closed = rest.hidden;
      rest.hidden = !closed;
      moreBtn.textContent = closed ? 'show fewer' : '\u2026and ' + moreBtn.getAttribute('data-rest') + ' more';
    });
    $('copy-plan').addEventListener('click', function () {
      var text = row.farm_steps.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n');
      var done = function () { $('copy-note').textContent = 'Copied to the clipboard.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { $('copy-note').textContent = 'Copy was blocked; select the steps above instead.'; });
      } else {
        $('copy-note').textContent = 'Copy is unavailable here; select the steps above instead.';
      }
    });
    renderBoard();
    var card = document.querySelector('.farm-card');
    if (card) card.scrollIntoView({ block: 'start' });
  }

  // ------------------------------------------------------------ live view

  (function renderLive() {
    var html = '';
    D.live.forEach(function (r) {
      var p = pct(r.change_7d);
      var ratio = r.mcap_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) : '—';
      html += '<tr><td class="name">' + esc(r.name) + '<small>' + esc(r.slug) + '</small></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td>' +
        '<td class="num">' + usd(r.mcap_usd) + '</td>' +
        '<td class="num">' + ratio + '</td>' +
        '<td class="num ' + p.cls + '">' + p.text + '</td></tr>';
    });
    $('live-body').innerHTML = html;
  })();

  // ------------------------------------------------------------ method

  $('method-body').innerHTML =
    '<p><b>The curve.</b> <code>implied = base &times; growth &times; maturity</code>, where ' +
    '<code>base = 10 ^ (' + D.curve.intercept.toFixed(4) + ' + ' + D.curve.log_tvl.toFixed(4) +
    ' &middot; log10(TVL) + ' + D.curve.log_chains.toFixed(4) + ' &middot; log10(chains))</code> is an ' +
    'ordinary-least-squares fit of log10(market cap) on log10(TVL) and log10(chain count) over the ' +
    D.fit.traded + ' protocols whose token trades with a recorded market cap. A market cap of zero or ' +
    'one the snapshot does not record cannot anchor a curve, so those protocols are left out of the fit.</p>' +
    '<p><b>The tilts are priors, not fitted facts.</b> Growth and age were fitted too and came back ' +
    'with no stable positive signal — every specification returned a negative or zero coefficient, and ' +
    'the snapshot covers a single down week (median 7-day change &minus;9.3%). So growth enters as a ' +
    'capped tilt of &plusmn;' + Math.round(D.growth_tilt * 100) + '% (' + D.growth_floor + '% to +' + D.growth_cap +
    '%) and maturity as ' + D.maturity_floor.toFixed(2) + ' rising to 1.00 over ' + D.maturity_days +
    ' days. They move a value by at most a third; the curve does the ranking.</p>' +
    '<p><b>Validation, stated as measured.</b> In-sample R&sup2; ' + D.fit.in_sample_r2.toFixed(2) +
    '; walk-forward (trained on the older-listed half of the traded set, tested on the newer-listed half) ' +
    'rank correlation ' + D.fit.walk_forward_spearman.toFixed(2) + ' against ' + D.fit.walk_forward_tvl_only_spearman.toFixed(2) +
    ' for TVL alone; leave-one-out median error &times;' + Math.pow(10, D.fit.loo_median_abs_err_log10).toFixed(1) +
    '. The curve is weak — market caps are noisy — and the ledger says so rather than dressing it up. ' +
    'Rank ranges for the top 20 come from ' + D.fit.bootstrap_resamples + ' bootstrap refits of the curve.</p>' +
    '<p><b>What the board is.</b> All ' + D.watchlist_size + ' watchlist slugs, plus the ' + D.early_size +
    ' strongest pre-token protocols below the $50,000,000 floor, ranked by implied value. Live-token ' +
    'protocols never enter the board; their market caps are the anchors. A protocol is called pre-token ' +
    'only when the snapshot records no market cap, no CoinGecko id and no symbol for it.</p>';

  // ------------------------------------------------------------ views

  if (view === 'detail') {
    var slug = params.get('slug');
    if (slug) showDetail(slug);
    else renderBoard();
  } else {
    renderBoard();
  }

  window.__shotReady = true;
})();
