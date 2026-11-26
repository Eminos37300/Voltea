// Voltéa – panneau animateur (à projeter)
{
  const { CH, ENDS, sim, finalOf, ranking, logo, flow, fmt, sg, esc } = window.V;
  const $ = id => document.getElementById(id);
  const sock = io();
  const SCREEN = location.pathname.indexOf('/ecran') === 0;
  let ST = null, QRURL = '', PIN = '', armed = '', lastScreen = '';
  if (SCREEN) { document.title = 'Voltéa – Tableau'; $('atitle').textContent = 'Écran du tableau'; } else document.title = 'Voltéa – Animateur';

  const PRESETS = [
    { text: 'La machine à café a explosé', a: -300, m: -5, r: 0 },
    { text: 'Le stagiaire a renversé du café sur le serveur', a: -800, m: 0, r: 0 },
    { text: 'Un influenceur tech parle de vous en story', a: 0, m: 0, r: 8 },
    { text: 'Le chat du bureau élu employé du mois', a: 0, m: 10, r: 0 },
    { text: 'Contrôle URSSAF surprise', a: -1500, m: -5, r: 0 },
    { text: 'Vous gagnez un concours régional de start-up', a: 2000, m: 5, r: 5 },
    { text: 'Quelqu\'un a mis du poisson au micro-ondes', a: 0, m: -8, r: 0 }
  ];

  let code = '';
  try { code = localStorage.getItem('voltea.host') || ''; } catch (e) { /* rien */ }
  sock.on('connect', () => { if (code) sock.emit('host', { code }); });
  $('af').addEventListener('submit', e => { e.preventDefault(); code = $('code').value; sock.emit('host', { code }); });
  sock.on('host:ok', () => {
    try { localStorage.setItem('voltea.host', code); } catch (e) { /* rien */ }
    $('auth').hidden = true; $('main').hidden = false;
    $('main').classList.add(SCREEN ? 'screenonly' : 'remote');
    if (SCREEN) $('ctrl').hidden = true;
  });
  sock.on('host:no', () => { $('aerr').textContent = 'Code incorrect.'; });
  sock.on('state', s => { ST = s; render(); });
  sock.on('pin', p => { PIN = String(p); lastScreen = ''; render(); });
  sock.on('flash', e => {
    const f = $('flash');
    const fx = [e.a ? sg(e.a) : '', e.m ? `Moral ${e.m > 0 ? '+' : ''}${e.m}` : '', e.r ? `Réputation ${e.r > 0 ? '+' : ''}${e.r}` : ''].filter(Boolean).join(' · ');
    f.classList.toggle('big', SCREEN);
    f.innerHTML = '<div class="k">Flash info</div><div class="t"></div><div class="fx"></div>';
    f.querySelector('.t').textContent = e.text; f.querySelector('.fx').textContent = fx || 'Sans effet';
    f.classList.add('on'); clearTimeout(f.h); f.h = setTimeout(() => f.classList.remove('on'), 5000);
  });
  fetch('/url').then(r => r.json()).then(d => { QRURL = d.url; lastScreen = ''; render(); }).catch(() => {});

  // ---------- contrôles ----------
  $('go').onclick = () => {
    if (!ST) return;
    if (ST.phase === 'lobby') sock.emit('h:start');
    else if (ST.phase === 'q') sock.emit('h:reveal');
    else if (ST.phase === 'reveal') sock.emit('h:next');
  };
  const confirmTwice = (id, label, fn) => {
    $(id).onclick = () => {
      if (armed === id) { armed = ''; $('confirm').textContent = ''; fn(); return; }
      armed = id; $('confirm').textContent = `Clique encore sur « ${label} » pour confirmer.`;
      setTimeout(() => { if (armed === id) { armed = ''; $('confirm').textContent = ''; } }, 4000);
    };
  };
  confirmTwice('finish', 'Terminer maintenant', () => sock.emit('h:end'));
  confirmTwice('replay', 'Rejouer', () => sock.emit('h:reset', { keepPlayers: true }));
  confirmTwice('wipe', 'Tout effacer', () => sock.emit('h:reset', { keepPlayers: false }));
  $('ff').addEventListener('submit', e => {
    e.preventDefault();
    sock.emit('h:event', { text: $('ft').value, a: +$('fa').value || 0, m: +$('fm').value || 0, r: +$('fr').value || 0 });
    $('ft').value = ''; $('fa').value = 0; $('fm').value = 0; $('fr').value = 0;
  });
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

  // ---------- rendu ----------
  function render() {
    if (!ST) return;
    const n = ST.players.length;
    const labels = { lobby: 'Salle d\'attente', q: `Chapitre ${ST.ch + 1} / ${CH.length} · vote ouvert`, reveal: `Chapitre ${ST.ch + 1} / ${CH.length} · vote clos`, end: 'Partie terminée' };
    $('phase').textContent = labels[ST.phase];
    const go = $('go');
    go.hidden = ST.phase === 'end';
    go.textContent = ST.phase === 'lobby' ? `Lancer la partie (${n})` : ST.phase === 'q' ? 'Clore le vote' : ST.ch >= CH.length - 1 ? 'Voir les résultats' : 'Chapitre suivant';
    go.disabled = ST.phase === 'lobby' && n === 0;
    $('pc').textContent = `(${n})`;
    const base = QRURL.replace(/^https?:\/\//, '');
    $('linkp').innerHTML = `Sur l'ordi du tableau, ouvre <b>${esc(base)}/ecran</b> avec le même code. Cette page-ci reste sur ton téléphone.${PIN ? ` · Code de la partie : <b>${esc(PIN)}</b>` : ''}`;
    $('viewp').hidden = ST.phase !== 'end';
    if (ST.phase === 'end') {
      $('vtabs').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.tab === ST.view.tab));
      const opts = '<option value="">Toute la classe</option>' + ST.players.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
      if ($('vwho').dataset.o !== opts) { $('vwho').innerHTML = opts; $('vwho').dataset.o = opts; }
      $('vwho').value = ST.view.focus || '';
    }
    const chNow = ST.ch;
    $('plist').innerHTML = ST.players.map(p => `<div class="pl"><span class="dot ${p.online ? 'on' : ''}"></span>${logo(p.logo, 22)}<span class="n">${esc(p.name)}</span>
      <span class="ok">${ST.phase === 'q' && p.picks[chNow] ? '✓' : ''}</span><button type="button" data-kick="${esc(p.id)}">Retirer</button></div>`).join('') || '<p class="mute small">Personne pour l\'instant.</p>';

    const key = [ST.gid, ST.phase, ST.ch, n, JSON.stringify(ST.players.map(p => [p.name, p.logo, p.picks])), ST.events.length, JSON.stringify(ST.view), QRURL, PIN].join('|');
    if (key === lastScreen) return;
    lastScreen = key;
    const sc = $('screen');
    if (ST.phase === 'lobby') sc.innerHTML = lobby();
    else if (ST.phase === 'q' || ST.phase === 'reveal') sc.innerHTML = question();
    else sc.innerHTML = results();
  }

  function lobby() {
    return `<div class="lobby"><div class="qr"><img src="/qr.svg?${PIN}" alt="QR code pour rejoindre la partie"></div>
      <div><div class="chap">Voltéa · gestion d'entreprise</div><h1>Scanne et crée ton entreprise</h1>
      <p class="pitch mute" style="font-size:20px;margin:12px 0 0">Choisis un nom et un logo. Tu diriges une PME d'électronique pendant un an : chaque choix compte.</p>
      <div class="url">${esc(QRURL.replace(/^https?:\/\//, ''))}</div>
      <div class="mute" style="font-size:18px">Code de la partie</div><div class="pin">${esc(PIN.replace(/(\d{3})(\d{3})/, '$1 $2'))}</div>
      <div class="count">${ST.players.length} entreprise${ST.players.length > 1 ? 's' : ''} connectée${ST.players.length > 1 ? 's' : ''}</div></div></div>
      <div class="wall">${ST.players.map(p => `<span class="tag">${logo(p.logo, 30)}${esc(p.name)}</span>`).join('')}</div>`;
  }

  function question() {
    const c = CH[ST.ch];
    const rev = ST.phase === 'reveal';
    const counts = {}; let tot = 0;
    ST.players.forEach(p => { const k = p.picks[ST.ch]; if (k) { counts[k] = (counts[k] || 0) + 1; tot++; } });
    const n = ST.players.length;
    return `<div class="chap">Chapitre ${ST.ch + 1} / ${CH.length} · ${esc(c.mois)}</div>
      <h1 class="title" style="margin:6px 0 14px">${esc(c.titre)}</h1>
      <p class="pitch">${esc(c.pitch)}</p>
      <div class="bars">${c.opts.map(o => {
        const k = counts[o.k] || 0, pc = tot ? Math.round(k / tot * 100) : 0;
        const cond = o.when ? '<span class="mute" style="font-size:14px;font-weight:500"> · selon la situation</span>' : '';
        return `<div class="bar2"><div class="k"><span>${o.k}</span></div><div><div class="lb">${esc(o.b)}${cond}</div>
          <div class="tr"><i style="width:${rev ? pc : tot ? Math.round(k / n * 100) : 0}%"></i></div>${rev ? `<div class="nt">${esc(o.n)}</div>` : ''}</div>
          <div class="pc">${rev ? pc + ' %' : k}</div></div>`;
      }).join('')}</div>
      <div class="count">${rev ? 'Vote clos.' : `${tot} / ${n} ont répondu`}</div>`;
  }

  function results() {
    const rk = ranking(ST.players, ST.events);
    const tab = ST.view.tab, focus = ST.view.focus;
    const tabName = { rank: 'Classement', flow: 'Parcours de la classe', deb: 'Débrief' };
    let h = `<div class="chap">Fin de l'année</div><h1 class="title" style="margin:6px 0 4px">Résultats</h1>
      <div class="chap" style="margin:6px 0 16px;color:var(--mute)">${tabName[tab]}</div>`;
    if (tab === 'rank') {
      const pod = [rk[1], rk[0], rk[2]];
      h += `<div class="podium">${pod.map((r, i) => r ? `<div class="pod ${i === 1 ? 'p1' : ''}"><div class="rk">${i === 1 ? 1 : i === 0 ? 2 : 3}</div>${logo(r.p.logo, i === 1 ? 72 : 56)}<div class="nm">${esc(r.p.name)}</div><div class="sc">${r.sc.total} pts</div><div class="mute small">${esc(r.end.t)}</div></div>` : '<div></div>').join('')}</div>
        <table class="lb-table"><thead><tr><th>#</th><th>Entreprise</th><th>Fin</th><th style="text-align:right">Trésorerie nette</th><th style="text-align:right">Score</th></tr></thead><tbody>
        ${rk.map((r, i) => `<tr><td>${i + 1}</td><td><span class="who">${logo(r.p.logo, 24)}${esc(r.p.name)}</span></td><td>${esc(r.end.t)}</td><td class="n">${fmt(r.sc.net)}</td><td class="n">${r.sc.total}</td></tr>`).join('')}
        </tbody></table>`;
    } else if (tab === 'flow') {
      const me = ST.players.find(p => p.id === focus);
      h += `${me ? `<div class="tag" style="display:inline-flex">${logo(me.logo, 28)}Chemin de ${esc(me.name)}</div>` : ''}
        <div class="flowwrap fit">${flow({ players: ST.players, events: ST.events, me: me ? me.picks : null })}</div>
        <p class="mute small">Épaisseur des lignes = nombre d'entreprises passées par ce chemin. Pourcentages = part de la classe ayant fait ce choix.</p>`;
    } else {
      h += `<ol style="font-size:clamp(18px,1.8vw,24px);line-height:1.5;max-width:900px">
        <li>Quelles dépenses étaient fixes, lesquelles étaient variables ?</li>
        <li>Pourquoi le client qui paie à 90 jours met-il l'entreprise en danger alors qu'il rapporte de l'argent ?</li>
        <li>Le prêt augmente la trésorerie : l'entreprise est-elle plus riche pour autant ?</li>
        <li>Quel investissement a été rentable ? À partir de quand ?</li>
        <li>Quels choix ont eu des conséquences plusieurs mois plus tard ?</li></ol>`;
    }
    return h;
  }
}
