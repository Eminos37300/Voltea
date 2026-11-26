// Voltéa – /ecran (tableau, projecteur) et /animateur (télécommande sur téléphone)
{
  const { CH, allOpts, ranking, logo, flow, fmt, sg, esc, effTxt } = window.V;
  const $ = id => document.getElementById(id);
  const N = CH.length;
  const SCREEN = location.pathname.indexOf('/ecran') === 0;
  const sock = io();
  let ST = null, QRURL = '', PIN = '', armed = '', lastScreen = '', off = 0;
  let fImg = '', mImg = '', mPts = 2, targets = null;

  document.title = SCREEN ? 'Voltéa – Tableau' : 'Voltéa – Animateur';
  $('atitle').textContent = SCREEN ? 'Écran du tableau' : 'Panneau animateur';

  const PRESETS = [
    { text: 'La machine à café a explosé', a: -300, m: -5, r: 0 },
    { text: 'Le stagiaire a renversé du café sur le serveur', a: -800, m: 0, r: 0 },
    { text: 'Un influenceur tech parle de vous en story', a: 0, m: 0, r: 8 },
    { text: 'Le chat du bureau élu employé du mois', a: 0, m: 10, r: 0 },
    { text: 'Contrôle URSSAF surprise', a: -1500, m: -5, r: 0 },
    { text: 'Vous gagnez un concours régional de start-up', a: 2000, m: 5, r: 5 },
    { text: "Quelqu'un a mis du poisson au micro-ondes", a: 0, m: -8, r: 0 },
    { text: 'Le patron offre les croissants', a: -50, m: 6, r: 0 },
    { text: 'Un client laisse un avis 1 étoile pour une faute de frappe', a: 0, m: 0, r: -6 },
    { text: 'Panne de courant générale dans la zone industrielle', a: -1000, m: -3, r: 0 }
  ];
  const TIMERS = [[0, 'Manuel'], [30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s'], [120, '2 min']];

  let code = '';
  try { code = localStorage.getItem('voltea.host') || ''; } catch (e) { /* rien */ }
  sock.on('connect', () => { if (code) sock.emit('host', { code }); });
  $('af').addEventListener('submit', e => { e.preventDefault(); code = $('code').value; sock.emit('host', { code }); });
  sock.on('host:ok', () => {
    try { localStorage.setItem('voltea.host', code); } catch (e) { /* rien */ }
    $('auth').hidden = true;
    $(SCREEN ? 'screen' : 'remote').hidden = false;
  });
  sock.on('host:no', () => { $('aerr').textContent = 'Code incorrect.'; });
  sock.on('state', s => { off = s.now - Date.now(); ST = s; render(); });
  sock.on('pin', p => { PIN = String(p); lastScreen = ''; render(); });
  sock.on('flash', e => {
    const f = $('flash');
    f.classList.toggle('big', SCREEN);
    const fx = [e.a ? sg(e.a) : '', e.m ? `Moral ${e.m > 0 ? '+' : ''}${e.m}` : '', e.r ? `Réputation ${e.r > 0 ? '+' : ''}${e.r}` : ''].filter(Boolean).join(' · ');
    const names = e.targets && ST ? ST.players.filter(p => e.targets.indexOf(p.id) >= 0).map(p => p.name) : [];
    f.innerHTML = `<div class="k">Flash info</div>${e.img && /^\/img\/[a-z0-9]+$/.test(e.img) ? `<img class="fimg" src="${e.img}" alt="">` : ''}<div class="t"></div><div class="fx"></div><div class="fto"></div>`;
    f.querySelector('.t').textContent = e.text; f.querySelector('.fx').textContent = fx || 'Sans effet';
    f.querySelector('.fto').textContent = names.length ? 'Concerne : ' + names.join(', ') : (e.targets ? '' : 'Toute la classe');
    f.classList.add('on'); clearTimeout(f.h); f.h = setTimeout(() => f.classList.remove('on'), SCREEN ? (e.img ? 11000 : 7000) : 3500);
  });
  fetch('/url').then(r => r.json()).then(d => { QRURL = d.url; lastScreen = ''; render(); }).catch(() => {});

  // ---------- télécommande ----------
  const confirmTwice = (id, label, fn) => {
    $(id).onclick = () => {
      if (armed === id) { armed = ''; $('confirm').textContent = ''; fn(); return; }
      armed = id; $('confirm').textContent = `Appuie encore sur « ${label} » pour confirmer.`;
      setTimeout(() => { if (armed === id) { armed = ''; $('confirm').textContent = ''; } }, 4000);
    };
  };
  if (!SCREEN) {
    $('go').onclick = () => {
      if (!ST) return;
      if (ST.phase === 'lobby') sock.emit('h:start');
      else if (ST.phase === 'q') sock.emit('h:reveal');
      else if (ST.phase === 'reveal') sock.emit('h:next');
      else sock.emit('h:reset', { keepPlayers: true });
    };
    $('more').onclick = () => sock.emit('h:more');
    confirmTwice('finish', 'Terminer la partie', () => sock.emit('h:end'));
    confirmTwice('replay', 'Rejouer', () => sock.emit('h:reset', { keepPlayers: true }));
    confirmTwice('wipe', 'Tout effacer', () => sock.emit('h:reset', { keepPlayers: false }));
    $('timer').innerHTML = TIMERS.map(([s, l]) => `<button type="button" data-s="${s}">${l}</button>`).join('');
    $('timer').addEventListener('click', e => { const b = e.target.closest('button'); if (b) sock.emit('h:timer', { s: +b.dataset.s }); });
    // --- photos : réduites sur le téléphone puis envoyées au serveur ---
    const shrink = file => new Promise((ok, ko) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 900 / Math.max(im.width, im.height));
        const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        ok(cv.toDataURL('image/jpeg', 0.8));
      };
      im.onerror = () => { URL.revokeObjectURL(url); ko(); };
      im.src = url;
    });
    const photo = (inp, lab, prev, set) => $(inp).addEventListener('change', async () => {
      const f = $(inp).files[0]; set(''); $(prev).hidden = true;
      if (!f) { $(lab).textContent = 'Ajouter une photo'; return; }
      $(lab).textContent = 'Envoi de la photo…';
      try {
        const data = await shrink(f);
        sock.emit('h:img', { data }, r => {
          if (r && r.ok) { set(r.id); $(prev).src = data; $(prev).hidden = false; $(lab).textContent = 'Changer la photo'; }
          else $(lab).textContent = 'Photo refusée, essaie une autre';
        });
      } catch (er) { $(lab).textContent = 'Impossible de lire cette photo'; }
    });
    photo('fi', 'fil', 'fprev', v => { fImg = v; });
    photo('mi', 'mil', 'mprev', v => { mImg = v; });
    const clearPhoto = (inp, lab, prev) => { $(inp).value = ''; $(prev).hidden = true; $(lab).textContent = 'Ajouter une photo'; };
    $('tchips').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !ST) return;
      if (b.dataset.all) targets = null;
      else {
        if (!targets) targets = new Set();
        targets.has(b.dataset.id) ? targets.delete(b.dataset.id) : targets.add(b.dataset.id);
        if (!targets.size) targets = null;
      }
      renderTargets();
    });
    $('ff').addEventListener('submit', e => {
      e.preventDefault();
      sock.emit('h:event', { text: $('ft').value, a: +$('fa').value || 0, m: +$('fm').value || 0, r: +$('fr').value || 0, img: fImg, targets: targets ? Array.from(targets) : null });
      $('ft').value = ''; $('fa').value = 0; $('fm').value = 0; $('fr').value = 0;
      fImg = ''; clearPhoto('fi', 'fil', 'fprev'); targets = null; renderTargets();
    });
    $('mp').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { mPts = +b.dataset.p; drawPts(); } });
    const drawPts = () => $('mp').querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.p === mPts));
    drawPts();
    $('mf').addEventListener('submit', e => {
      e.preventDefault();
      sock.emit('h:miracle', { text: $('mt').value, desc: $('md').value, a: +$('ma').value || 0, m: +$('mm').value || 0, r: +$('mr').value || 0, p: mPts, img: mImg });
      $('mt').value = ''; $('md').value = ''; mImg = ''; clearPhoto('mi', 'mil', 'mprev');
    });
    $('mircur').addEventListener('click', e => { if (e.target.closest('[data-del]')) sock.emit('h:miracle:del'); });
    $('presets').innerHTML = PRESETS.map((p, i) => {
      const fx = [p.a ? sg(p.a) : '', p.m ? `moral ${p.m > 0 ? '+' : ''}${p.m}` : '', p.r ? `réputation ${p.r > 0 ? '+' : ''}${p.r}` : ''].filter(Boolean).join(', ');
      return `<button type="button" data-i="${i}">${esc(p.text)} <span class="mute">(${fx})</span></button>`;
    }).join('');
    $('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) sock.emit('h:event', PRESETS[+b.dataset.i]); });
    $('vtabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && ST) sock.emit('h:view', { tab: b.dataset.tab, focus: ST.view.focus }); });
    $('vwho').addEventListener('change', () => { if (ST) sock.emit('h:view', { tab: 'flow', focus: $('vwho').value }); });
    $('plist').addEventListener('click', e => {
      const b = e.target.closest('button[data-kick]');
      if (!b) return;
      if (armed === 'k' + b.dataset.kick) { armed = ''; sock.emit('h:kick', { id: b.dataset.kick }); }
      else { armed = 'k' + b.dataset.kick; b.textContent = 'Sûr ?'; }
    });
  }

  const votes = () => {
    const counts = {}; let tot = 0;
    ST.players.forEach(p => { const k = p.picks[ST.ch]; if (k) { counts[k] = (counts[k] || 0) + 1; tot++; } });
    return { counts, tot };
  };

  function renderTargets() {
    if (SCREEN || !ST) return;
    const all = !targets;
    if (targets) for (const id of Array.from(targets)) if (!ST.players.some(p => p.id === id)) targets.delete(id);
    const html = `<button type="button" data-all="1" class="${all ? 'sel' : ''}">Toute la classe</button>` +
      ST.players.map(p => `<button type="button" data-id="${esc(p.id)}" class="${targets && targets.has(p.id) ? 'sel' : ''}">${logo(p.logo, 20)}${esc(p.name)}</button>`).join('');
    if ($('tchips').dataset.h !== html) { $('tchips').innerHTML = html; $('tchips').dataset.h = html; }
    $('fsend').textContent = all ? 'Envoyer à toute la classe' : `Envoyer à ${targets.size} entreprise${targets.size > 1 ? 's' : ''}`;
  }

  function renderRemote() {
    const n = ST.players.length, online = ST.players.filter(p => p.online).length;
    const labels = { lobby: "Salle d'attente", q: `Chapitre ${ST.ch + 1} / ${N} · vote ouvert`, reveal: `Chapitre ${ST.ch + 1} / ${N} · vote clos`, end: 'Partie terminée' };
    $('phase').textContent = labels[ST.phase];
    $('online').textContent = `${online} / ${n} connectés`;
    const go = $('go');
    go.textContent = ST.phase === 'lobby' ? `Lancer la partie (${n})` : ST.phase === 'q' ? 'Clore le vote' : ST.phase === 'reveal' ? (ST.ch >= N - 1 ? 'Voir les résultats' : `Chapitre suivant (${ST.ch + 2}/${N})`) : 'Nouvelle partie (mêmes joueurs)';
    go.disabled = ST.phase === 'lobby' && n === 0;
    $('more').hidden = !(ST.phase === 'q' && ST.deadline);
    $('finish').hidden = ST.phase === 'end' || ST.phase === 'lobby';
    if (ST.phase === 'q' || ST.phase === 'reveal') {
      const c = CH[ST.ch], { counts, tot } = votes();
      $('mini').innerHTML = `<div class="tt" style="font-size:20px;margin-top:8px">${esc(c.titre)}</div><div class="mini-votes">${allOpts(ST.ch, ST).map(o => {
        const k = counts[o.k] || 0;
        return `<div class="r"><span class="k">${o.miracle ? '★' : o.k}</span><div><div class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(o.s)}</div><div class="t"><i style="width:${tot ? k / tot * 100 : 0}%"></i></div></div><b>${k}</b></div>`;
      }).join('')}</div><p class="small mute" style="margin:8px 0 0">${tot} / ${n} ont répondu${ST.phase === 'q' && ST.deadline ? ` · <span id="rleft"></span>` : ''}</p>`;
    } else if (ST.phase === 'lobby') {
      $('mini').innerHTML = `<p class="small mute" style="margin:8px 0 0">Code de la partie : <b style="color:var(--ink);font-size:18px">${esc(PIN)}</b></p>`;
    } else $('mini').innerHTML = '';
    const mir = ST.phase === 'q' ? ST.miracles[ST.ch] : null;
    $('mf').hidden = ST.phase !== 'q' || !!mir;
    $('mircur').innerHTML = mir ? `<div class="mircard">${mir.img ? `<img src="${esc(mir.img)}" alt="">` : ''}<div><b>${esc(mir.text)}</b><div class="small mute">${esc(mir.desc || '')} ${esc(effTxt(mir))} · ${mir.p} étoile${mir.p > 1 ? 's' : ''}</div></div><button type="button" data-del="1" class="danger">Retirer</button></div>` : '';
    $('mirhint').textContent = ST.phase === 'q' ? (mir ? 'Le choix miracle apparaît sur tous les téléphones et au tableau.' : 'Ajoute une option surprise au vote en cours.') : 'Disponible quand un vote est ouvert.';
    renderTargets();
    $('timer').querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.s === ST.timer));
    $('pc').textContent = `(${n})`;
    $('plist').innerHTML = ST.players.map(p => `<div class="pl"><span class="dot ${p.online ? 'on' : ''}"></span>${logo(p.logo, 22)}<span class="n">${esc(p.name)}</span>
      <span class="ok">${ST.phase === 'q' && p.picks[ST.ch] ? '✓' : ''}</span><button type="button" data-kick="${esc(p.id)}">Retirer</button></div>`).join('') || '<p class="mute small">Personne pour l\'instant.</p>';
    const base = QRURL.replace(/^https?:\/\//, '');
    $('linkp').innerHTML = `Sur l'ordi du tableau, ouvre <b>${esc(base)}/ecran</b> avec le même code animateur. Cette page reste sur ton téléphone : la classe ne la voit pas.`;
    $('viewp').hidden = ST.phase !== 'end';
    if (ST.phase === 'end') {
      $('vtabs').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.tab === ST.view.tab));
      const opts = '<option value="">Toute la classe</option>' + ST.players.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
      if ($('vwho').dataset.o !== opts) { $('vwho').innerHTML = opts; $('vwho').dataset.o = opts; }
      $('vwho').value = ST.view.focus || '';
    }
  }

  // ---------- tableau ----------
  function render() {
    if (!ST) return;
    if (!SCREEN) { renderRemote(); return; }
    const key = [ST.gid, ST.phase, ST.ch, ST.deadline ? 1 : 0, JSON.stringify(ST.miracles), ST.players.length, JSON.stringify(ST.players.map(p => [p.name, p.logo, p.picks])), ST.events.length, JSON.stringify(ST.view), QRURL, PIN].join('|');
    if (key === lastScreen) return;
    lastScreen = key;
    const sc = $('screen');
    sc.innerHTML = ST.phase === 'lobby' ? lobby() : ST.phase === 'end' ? results() : question();
    if (ST.phase === 'end' && ST.view.tab === 'flow') startPan();
  }
  const brand = () => `<div class="brand"><i></i>Voltéa</div>`;
  const sprog = ch => `<div class="sprog" style="grid-template-columns:repeat(${N},1fr)">${CH.map((c, i) => `<i class="${i < ch ? 'd' : i === ch ? 'c' : ''}"></i>`).join('')}</div>`;
  const chip = (p, s) => `<span class="chip">${logo(p.logo, s || 26)}${esc(p.name)}</span>`;

  function lobby() {
    const pin = PIN.split('').map(d => `<span>${esc(d)}</span>`).join('');
    const n = ST.players.length;
    return `${brand()}<div class="lobby"><div class="qrbox"><img src="/qr.svg?${esc(PIN)}" alt="QR code pour rejoindre la partie"></div>
      <div><div class="kicker">Gestion d'entreprise · ${N} chapitres</div><h1>Scanne et crée ton entreprise</h1>
      <p style="font-size:clamp(18px,1.5vw,23px);color:#2a3744;margin:0 0 20px">Tu diriges une PME d'électronique pendant un an. Chaque choix a des conséquences.</p>
      <div class="mute">Ou va sur</div><div class="url">${esc(QRURL.replace(/^https?:\/\//, ''))}</div>
      <div class="mute" style="margin-top:14px">avec le code</div><div class="pinbox">${pin}</div></div></div>
      <div><div class="tt" style="font-size:clamp(20px,1.8vw,28px);margin-bottom:12px">${n} entreprise${n > 1 ? 's' : ''} dans la partie</div>
      <div class="wall">${ST.players.map(p => chip(p, 34)).join('')}</div></div>`;
  }

  function question() {
    const c = CH[ST.ch], rev = ST.phase === 'reveal', { counts, tot } = votes(), n = ST.players.length;
    const max = Math.max(0, ...Object.values(counts));
    const by = {}; if (rev) ST.players.forEach(p => { const k = p.picks[ST.ch]; if (k) (by[k] = by[k] || []).push(p); });
    const ring = !rev && ST.deadline ? `<div class="ring" id="ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="44"/><circle class="fg" cx="50" cy="50" r="44" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><b>${ST.timer}</b><small>secondes</small></div>` : '';
    return `${brand()}<div class="head"><div><div class="num">${String(ST.ch + 1).padStart(2, '0')}</div>
        <div class="kicker" style="margin-top:12px">Chapitre ${ST.ch + 1} / ${N} · ${esc(c.mois)}${rev ? ' · vote clos' : ''}</div>
        <h1>${esc(c.titre)}</h1><p class="pitch">${esc(c.pitch)}</p></div>${ring}</div>
      ${sprog(ST.ch)}
      <div class="vopts">${allOpts(ST.ch, ST).map(o => {
        const k = counts[o.k] || 0, pc = tot ? Math.round(k / tot * 100) : 0;
        const cond = o.when ? '<span class="mute" style="font-size:14px;font-weight:500"> · selon la situation</span>' : '';
        return `<div class="card vopt ${o.miracle ? 'mir' : ''} ${rev && k && k === max ? 'top' : ''}"><span class="dia"><span>${o.miracle ? '★' : o.k}</span></span>
          <div>${o.miracle ? `<div class="mk">Choix miracle</div>${o.img ? `<img class="mimg" src="${esc(o.img)}" alt="">` : ''}` : ''}<div class="lb">${esc(o.b)}${cond}</div>${o.miracle && o.d ? `<div class="mute" style="font-size:16px;margin-top:4px">${esc(o.d)}</div>` : ''}<div class="tr"><i style="width:${rev ? pc : n ? Math.round(k / n * 100) : 0}%"></i></div>
          ${rev ? `<div class="nt">${esc(o.n)}</div><div class="who">${(by[o.k] || []).map(p => chip(p, 22)).join('')}</div>` : ''}</div>
          <div class="pc">${rev ? pc + ' %' : k}</div></div>`;
      }).join('')}</div>
      <div class="foot"><span>${rev ? 'Vote clos' : `${tot} / ${n} ont répondu`}</span><div class="meter"><i style="width:${n ? tot / n * 100 : 0}%"></i></div></div>`;
  }

  function results() {
    const rk = ranking(ST.players, ST);
    const tab = ST.view.tab, focus = ST.view.focus;
    const title = { rank: 'Classement final', flow: 'Le parcours de la classe', deb: 'Débrief' }[tab];
    let h = `${brand()}<div><div class="kicker">Fin de l'année</div><h1 class="tt" style="font-size:clamp(40px,5vw,72px);font-weight:800;margin:8px 0 0">${title}</h1></div>`;
    if (tab === 'rank') {
      const pod = [rk[1], rk[0], rk[2]];
      h += `<div class="podium">${pod.map((r, i) => r ? `<div class="card pod ${i === 1 ? 'p1' : ''}"><div class="rk">${i === 1 ? 1 : i === 0 ? 2 : 3}</div>${logo(r.p.logo, i === 1 ? 80 : 60)}<div class="nm">${esc(r.p.name)}</div><div class="sc">${r.sc.total} pts</div><div class="mute small">${esc(r.end.t)}</div>
          <div class="mini"><span>${fmt(r.sc.net)}</span><span>Moral ${r.s.m}</span><span>Réputation ${r.s.r}</span></div></div>` : '<div></div>').join('')}</div>
        <table class="lb-table"><thead><tr><th>#</th><th>Entreprise</th><th>Fin</th><th style="text-align:right">Trésorerie nette</th><th style="text-align:right">Moral</th><th style="text-align:right">Réputation</th><th style="text-align:right">Score</th></tr></thead><tbody>
        ${rk.map((r, i) => `<tr><td>${i + 1}</td><td><span class="who">${logo(r.p.logo, 26)}${esc(r.p.name)}</span></td><td>${esc(r.end.t)}</td><td class="n ${r.sc.net < 0 ? 'neg' : ''}">${fmt(r.sc.net)}</td><td class="n ${r.s.m < 35 ? 'neg' : ''}">${r.s.m}</td><td class="n ${r.s.r < 35 ? 'neg' : ''}">${r.s.r}</td><td class="n">${r.sc.total}</td></tr>`).join('')}
        </tbody></table>`;
    } else if (tab === 'flow') {
      const me = ST.players.find(p => p.id === focus);
      h += `${me ? `<div class="focus-chip">${logo(me.logo, 30)}Chemin de ${esc(me.name)}</div>` : '<p class="mute" style="margin:0;font-size:18px">Chaque case : le pourcentage de la classe et les logos des entreprises qui ont fait ce choix. Lignes épaisses : chemins les plus suivis.</p>'}
        <div class="flowwrap" id="fw">${flow({ players: ST.players, W: ST, focus: me ? me.id : null })}</div>`;
    } else {
      h += `<ol class="debrief">
        <li>Quelles dépenses étaient fixes, lesquelles étaient variables ?</li>
        <li>Pourquoi le client qui paie à 90 jours met-il l'entreprise en danger alors qu'il rapporte de l'argent ?</li>
        <li>Le prêt et l'entrée de TechNord au capital augmentent la trésorerie : quelle différence entre les deux ?</li>
        <li>Quels investissements ont été rentables (machine, stock, cybersécurité, salon) ? À partir de quand ?</li>
        <li>Pourquoi le moral de l'équipe compte-t-il dans le score d'une entreprise ?</li>
        <li>Quels choix ont eu des conséquences plusieurs mois plus tard ?</li></ol>`;
    }
    return h;
  }

  // défilement automatique du flowchart au tableau
  let panT = null;
  function startPan() {
    clearInterval(panT);
    const fw = $('fw'); if (!fw) return;
    let wait = 120, dir = 1, hover = false;
    fw.onmouseenter = () => { hover = true; }; fw.onmouseleave = () => { hover = false; };
    panT = setInterval(() => {
      if (!document.body.contains(fw)) { clearInterval(panT); return; }
      if (hover) return;
      if (wait > 0) { wait--; return; }
      const max = fw.scrollWidth - fw.clientWidth;
      if (max <= 0) return;
      fw.scrollLeft += dir * 1.2;
      if (dir > 0 && fw.scrollLeft >= max - 1) { dir = -1; wait = 160; }
      else if (dir < 0 && fw.scrollLeft <= 0) { dir = 1; wait = 160; }
      if (dir < 0) fw.scrollLeft -= 5;
    }, 16);
  }

  // minuteur (anneau au tableau, texte sur la télécommande)
  setInterval(() => {
    if (!ST || ST.phase !== 'q' || !ST.deadline) return;
    const left = Math.max(0, ST.deadline - (Date.now() + off)), tot = (ST.timer || 60) * 1000;
    const r = $('ring');
    if (r && SCREEN) {
      r.querySelector('.fg').setAttribute('stroke-dashoffset', (276.5 * (1 - left / tot)).toFixed(1));
      r.querySelector('b').textContent = Math.ceil(left / 1000);
      r.classList.toggle('hot', left < 10000);
    }
    const t = $('rleft'); if (t && !SCREEN) t.textContent = `${Math.ceil(left / 1000)} s restantes`;
  }, 250);
}
