/* מחולל מבחן במבנה בגרות (שאלון 791381) מתוך מאגר השאלות של אתר תקשוב יא׳ */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var bank = null, current = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rnd() { return Math.random(); }

  function today() {
    var d = new Date();
    return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
  }

  function init() {
    $('gTitle').value = 'מבחן במבנה בגרות – תקשוב יישומי יא׳ – ' + today();
    fetch('data/bagrut-bank.json').then(function (r) {
      if (!r.ok) throw new Error('המאגר לא נטען (' + r.status + ')');
      return r.json();
    }).then(function (b) {
      bank = b;
      $('unitList').innerHTML = b.units.filter(function (u) { return !u.infra; }).map(function (u) {
        return '<label class="check"><input type="checkbox" class="unit" value="' + u.unit + '" checked> ' + u.unit + '. ' + esc(u.title) + '</label>';
      }).join('');
      $('genBtn').disabled = false;
    }).catch(function (e) { showError(e.message); });
    $('allUnits').onclick = function () { setUnits(true); };
    $('noUnits').onclick = function () { setUnits(false); };
    $('genBtn').onclick = generate;
    $('againBtn').onclick = generate;
    $('dlBtn').onclick = download;
  }

  function setUnits(v) { document.querySelectorAll('.unit').forEach(function (c) { c.checked = v; }); }
  function showError(m) { $('genError').textContent = m; $('genError').classList.remove('hidden'); }

  /** בוחר count שאלות מהיחידות שנבחרו, בסבב: כל פעם יחידה אחרת, עד שנגמרות השאלות */
  function pickPart1(units, count) {
    var queues = shuffle(units, rnd).map(function (u) { return { u: u, qs: shuffle(u.questions, rnd) }; });
    var out = [];
    while (out.length < count) {
      var added = false;
      queues.forEach(function (q) {
        if (out.length < count && q.qs.length) { out.push(Object.assign({ src: 'יחידה ' + q.u.unit + ' · ' + q.u.title }, q.qs.shift())); added = true; }
      });
      if (!added) break;
    }
    return out;
  }

  function toImport(q, part, points) {
    var o = { type: q.type, text: q.text, points: points, part: part };
    if (q.type === 'mc') { o.options = q.options.slice(); o.correct = q.correct; }
    else o.correct = q.correct;
    return o;
  }

  function generate() {
    $('genError').classList.add('hidden');
    if (!bank) return;
    var chosen = Array.prototype.map.call(document.querySelectorAll('.unit:checked'), function (c) { return Number(c.value); });
    var units = bank.units.filter(function (u) { return !u.infra && chosen.indexOf(u.unit) !== -1; });
    var s = bank.structure;
    var available = units.reduce(function (a, u) { return a + u.questions.length; }, 0);
    if (available < s.part1.count) return showError('ביחידות שנבחרו יש ' + available + ' שאלות. צריך לפחות ' + s.part1.count + ', כלומר לבחור לפחות 6 יחידות.');
    var p1 = pickPart1(units, s.part1.count);
    var p2 = shuffle(bank.infra, rnd).slice(0, s.part2.count);
    var questions = p1.map(function (q) { return toImport(q, 1, s.part1.points); })
      .concat(p2.map(function (q) { return toImport(q, 2, s.part2.points); }));
    try {
      questions.forEach(function (q, i) { validateQuestion(q); });
    } catch (e) { return showError('שאלה לא תקינה: ' + e.message); }
    current = {
      exam: { title: $('gTitle').value.trim() || 'מבחן במבנה בגרות', grade: $('gGrade').value, timeLimit: Number($('gTime').value) || 0,
        classes: $('gClasses').value.split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean).join(','),
        structure: 'bagrut', sebOnly: $('gSeb').checked, allowRetake: false, drawCount: 0 },
      questions: questions,
      source: bank.source
    };
    render(p1, p2);
  }

  function qHtml(q, label) {
    var body = q.type === 'mc'
      ? q.options.map(function (o, j) { return '<div' + (j === q.correct ? ' class="ok">✓ ' : '>· ') + esc(o) + '</div>'; }).join('')
      : '<div class="ok">✓ ' + (q.correct ? 'נכון' : 'לא נכון') + '</div>';
    return '<div class="gen-q"><b>' + label + '</b> ' + (q.type === 'tf' ? '<span class="pill">נכון / לא נכון</span>' : '') + esc(q.text) +
      '<div class="src">' + esc(q.src || '') + '</div><div class="muted">' + body + '</div></div>';
  }

  function render(p1, p2) {
    $('resTitle').textContent = current.exam.title;
    $('resList').innerHTML =
      '<div class="part-head"><h2>חלק ראשון</h2><p class="muted">24 שאלות · 3 נקודות לשאלה · עד 60 נקודות</p></div>' +
      p1.map(function (q, i) { return qHtml(q, (i + 1) + '.'); }).join('') +
      '<div class="part-head"><h2>חלק שני · שאלה 25 · תשתיות תקשורת</h2><p class="muted">12 סעיפים · 5 נקודות לסעיף · עד 40 נקודות</p></div>' +
      p2.map(function (q, i) { return qHtml(q, '25.' + (i + 1)); }).join('');
    $('resultCard').classList.remove('hidden');
    $('resultCard').scrollIntoView({ behavior: 'smooth' });
  }

  function download() {
    if (!current) return;
    var blob = new Blob([JSON.stringify(current, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mivchan-bagrut-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
  }

  init();
})();
