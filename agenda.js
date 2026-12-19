(function () {
  var C, ev = [], y, m, sel, editing = null, token = null, built = false, armed = false, armT;
  var $ = function (i) { return document.getElementById(i); };
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  var f = function (a, b, c) { return a + '-' + p(b) + '-' + p(c); };
  var MN = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
  var DN = ['zo','ma','di','wo','do','vr','za'];
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function today() { var d = new Date(); return f(d.getFullYear(), d.getMonth() + 1, d.getDate()); }

  function occ(e, ds) {
    if (ds < e.date) return false;
    if (e.repeat === 'none') return ds === e.date;
    var a = e.date.split('-').map(Number), b = ds.split('-').map(Number);
    var n = Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 864e5);
    if (e.repeat === 'daily') return true;
    if (e.repeat === 'weekly') return n % 7 === 0;
    if (e.repeat === 'biweekly') return n % 14 === 0;
    if (e.repeat === 'monthly') return a[2] === b[2];
    if (e.repeat === 'yearly') return a[1] === b[1] && a[2] === b[2];
    return false;
  }
  function on(ds) {
    return ev.filter(function (e) { return occ(e, ds); })
      .sort(function (a, b) { return (a.start_time || '').localeCompare(b.start_time || ''); });
  }

  function build() {
    $('view-agenda').innerHTML =
      '<div class="card"><div class="agnav"><button type="button" class="ghost" id="ag-prev" aria-label="Vorige maand">\u2039</button><strong id="ag-title"></strong><button type="button" class="ghost" id="ag-next" aria-label="Volgende maand">\u203A</button></div><div class="cal" id="ag-head"></div><div class="cal" id="ag-grid"></div></div>' +
      '<div id="ag-day" class="view" style="gap:10px"></div>' +
      '<button type="button" id="ag-new">Nieuwe afspraak</button>' +
      '<form id="ag-form" class="card" autocomplete="off" hidden>' +
      '<div><label class="small" for="ag-t">Titel</label><input type="text" id="ag-t" maxlength="100"></div>' +
      '<div><label class="small" for="ag-d">Datum</label><input type="date" id="ag-d"></div>' +
      '<div class="row"><div style="flex:1;min-width:0"><label class="small" for="ag-s">Van (leeg = hele dag)</label><input type="time" id="ag-s"></div><div style="flex:1;min-width:0"><label class="small" for="ag-e">Tot</label><input type="time" id="ag-e"></div></div>' +
      '<div><label class="small" for="ag-r">Herhalen</label><select id="ag-r" style="width:100%"><option value="none">Niet</option><option value="daily">Elke dag</option><option value="weekly">Elke week</option><option value="biweekly">Om de week</option><option value="monthly">Elke maand</option><option value="yearly">Elk jaar</option></select></div>' +
      '<div><label class="small" for="ag-n">Toelichting</label><textarea id="ag-n" maxlength="2000" style="min-height:90px"></textarea></div>' +
      '<div class="ractions"><button type="submit" id="ag-save">Opslaan</button><button type="button" class="ghost" id="ag-cancel">Annuleren</button></div>' +
      '<button type="button" class="ghost" id="ag-del" hidden style="align-self:flex-start">Verwijderen</button></form>' +
      '<div class="card"><h2 style="margin:0">Naar je telefoon</h2><p class="hint">Voeg de agenda \u00e9\u00e9n keer toe. Wijzigingen komen daarna vanzelf mee. Deel de link met niemand anders: wie hem heeft, kan de agenda lezen.</p>' +
      '<input type="text" id="ag-url" readonly aria-label="Agendalink"><div class="ractions"><a class="rlink" id="ag-ios" href="#">iPhone: abonneren</a><button type="button" class="outline" id="ag-copy">Kopieer link</button></div>' +
      '<p class="hint">Android: open calendar.google.com op een computer, kies bij Andere agenda\'s het plusje, dan Via URL, en plak de link. De agenda komt daarna in je Google Agenda-app. Google ververst zo\'n agenda zelf, dat kan tot een dag duren.</p>' +
      '<button type="button" class="ghost" id="ag-reset" style="align-self:flex-start">Nieuwe link maken</button></div>';
    var d = new Date(); y = d.getFullYear(); m = d.getMonth(); sel = today();
    $('ag-prev').onclick = function () { m--; if (m < 0) { m = 11; y--; } draw(); };
    $('ag-next').onclick = function () { m++; if (m > 11) { m = 0; y++; } draw(); };
    $('ag-new').onclick = function () { openForm(null); };
    $('ag-cancel').onclick = closeForm;
    $('ag-form').addEventListener('submit', save);
    $('ag-del').onclick = del;
    $('ag-copy').onclick = copy;
    $('ag-reset').onclick = reset;
    built = true;
  }

  function draw() {
    $('ag-title').textContent = MN[m] + ' ' + y;
    var h = $('ag-head'); h.replaceChildren();
    ['ma','di','wo','do','vr','za','zo'].forEach(function (n) { h.appendChild(el('span', 'dn', n)); });
    var g = $('ag-grid'); g.replaceChildren();
    var off = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, nd = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), t = today();
    for (var i = 0; i < off; i++) g.appendChild(el('span'));
    for (var d = 1; d <= nd; d++) (function (d) {
      var ds = f(y, m + 1, d), b = el('button', 'day' + (ds === sel ? ' sel' : '') + (ds === t ? ' today' : ''), String(d));
      b.type = 'button'; b.setAttribute('aria-label', d + ' ' + MN[m]);
      if (on(ds).length) b.appendChild(el('i'));
      b.onclick = function () { sel = ds; draw(); };
      g.appendChild(b);
    })(d);
    drawDay();
  }

  function drawDay() {
    var box = $('ag-day'); box.replaceChildren();
    var a = sel.split('-').map(Number), w = DN[new Date(Date.UTC(a[0], a[1] - 1, a[2])).getUTCDay()];
    box.appendChild(el('h2', '', w + ' ' + a[2] + ' ' + MN[a[1] - 1]));
    var list = on(sel);
    if (!list.length) { box.appendChild(el('div', 'empty', 'Geen afspraken op deze dag.')); return; }
    list.forEach(function (e) {
      var c = el('div', 'card'); c.style.gap = '6px';
      var tm = e.start_time ? e.start_time.slice(0, 5) + (e.end_time ? '\u2013' + e.end_time.slice(0, 5) : '') : 'Hele dag';
      c.appendChild(el('span', 'hint', tm + (e.repeat !== 'none' ? ' \u00b7 herhaalt' : '')));
      c.appendChild(el('strong', '', e.title));
      if (e.notes) { var n = el('div', '', e.notes); n.style.whiteSpace = 'pre-wrap'; n.style.overflowWrap = 'anywhere'; c.appendChild(n); }
      var b = el('button', 'ghost', 'Bewerken'); b.type = 'button'; b.style.alignSelf = 'flex-start';
      b.onclick = function () { openForm(e); };
      c.appendChild(b); box.appendChild(c);
    });
  }

  function openForm(e) {
    editing = e ? e.id : null; armed = false;
    $('ag-t').value = e ? e.title : ''; $('ag-d').value = e ? e.date : sel;
    $('ag-s').value = e && e.start_time ? e.start_time.slice(0, 5) : ''; $('ag-e').value = e && e.end_time ? e.end_time.slice(0, 5) : '';
    $('ag-r').value = e ? e.repeat : 'none'; $('ag-n').value = e && e.notes ? e.notes : '';
    $('ag-del').hidden = !e; $('ag-del').textContent = 'Verwijderen';
    $('ag-form').hidden = false; $('ag-new').hidden = true; $('ag-t').focus();
  }
  function closeForm() { $('ag-form').hidden = true; $('ag-new').hidden = false; editing = null; }

  async function save(e) {
    e.preventDefault();
    var t = $('ag-t').value.trim(), d = $('ag-d').value, s = $('ag-s').value, en = $('ag-e').value;
    if (!t || !d) { C.notice('Vul een titel en datum in.', true); return; }
    if (en && !s) { C.notice('Vul ook een begintijd in.', true); return; }
    var row = { title: t, date: d, start_time: s || null, end_time: en || null, repeat: $('ag-r').value, notes: $('ag-n').value.trim() || null };
    $('ag-save').disabled = true;
    var r = await (editing ? C.sb.from('events').update(row).eq('id', editing) : C.sb.from('events').insert(row));
    $('ag-save').disabled = false;
    if (r.error) { C.notice(C.explain(r.error), true); return; }
    C.notice(''); sel = d; var a = d.split('-'); y = +a[0]; m = +a[1] - 1; closeForm(); await load();
  }

  async function del() {
    if (!armed) { armed = true; $('ag-del').textContent = 'Zeker weten? Tik nogmaals'; clearTimeout(armT); armT = setTimeout(function () { armed = false; $('ag-del').textContent = 'Verwijderen'; }, 4000); return; }
    var r = await C.sb.from('events').delete().eq('id', editing);
    if (r.error) { C.notice(C.explain(r.error), true); return; }
    closeForm(); await load();
  }

  async function load() {
    var r = await C.sb.from('events').select('id,title,notes,date,start_time,end_time,repeat').order('date');
    if (r.error) { C.notice(C.explain(r.error), true); return; }
    ev = r.data || []; draw();
  }

  function url() { return C.base + '?token=' + token; }
  function showLink() {
    if (!token) return;
    $('ag-url').value = url();
    $('ag-ios').href = 'webcal://' + url().replace(/^https?:\/\//, '');
  }
  async function loadToken() {
    var r = await C.sb.from('calendar_feed').select('token').eq('id', 1).single();
    if (!r.error && r.data) { token = r.data.token; showLink(); }
  }
  function copy() {
    var i = $('ag-url'); i.select();
    if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(function () { C.notice('Link gekopieerd.', 'ok'); }, function () {});
  }
  var rArmed = false, rT;
  async function reset() {
    var b = $('ag-reset');
    if (!rArmed) { rArmed = true; b.textContent = 'Oude link stopt met werken. Tik nogmaals'; clearTimeout(rT); rT = setTimeout(function () { rArmed = false; b.textContent = 'Nieuwe link maken'; }, 5000); return; }
    rArmed = false; b.textContent = 'Nieuwe link maken';
    var a = new Uint8Array(32); crypto.getRandomValues(a);
    var tk = Array.prototype.map.call(a, function (x) { return p2(x); }).join('');
    var r = await C.sb.from('calendar_feed').update({ token: tk }).eq('id', 1);
    if (r.error) { C.notice(C.explain(r.error), true); return; }
    token = tk; showLink(); C.notice('Nieuwe link gemaakt. Voeg die opnieuw toe aan je telefoon.', 'ok');
  }
  function p2(x) { return (x < 16 ? '0' : '') + x.toString(16); }

  window.Agenda = {
    start: async function (ctx) { C = ctx; if (!built) build(); await Promise.all([load(), loadToken()]); },
    reload: function () { if (built && C) load(); },
    stop: function () { ev = []; token = null; if (built) { closeForm(); draw(); } }
  };
})();
