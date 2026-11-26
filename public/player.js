// Voltéa – écran élève
{
  const { CH, PERS, LOGOS, COLORS, options, allOpts, sim, finalOf, ranking, logo, flow, fmt, sg, esc } = window.V;
  const $ = id => document.getElementById(id);
  const app = $('app');
  const N = CH.length;

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* pas de stockage */ } }
  };
  let secret = store.get('voltea.secret');
  if (!secret) { secret = Array.from({ length: 24 }, () => Math.random().toString(36)[2]).join(''); store.set('voltea.secret', secret); }
  let profile = store.get('voltea.profile') || { name: '', logo: { i: 0, c: 1 } };
  let urlPin = '';
  try { urlPin = (new URLSearchParams(location.search).get('pin') || '').replace(/\D/g, '').slice(0, 6); } catch (e) { /* rien */ }

  const sock = io();
  let ST = null, ME = null, viewKey = '', editing = false, localPick = {}, off = 0;

  sock.on('connect', () => sock.emit('hello', { secret }));
  sock.on('you', d => { const was = ME; ME = d.id; if (ME && !was) { editing = false; app.dataset.v = ''; viewKey = ''; } render(); });
  sock.on('state', s => { if (ST && ST.gid !== s.gid) localPick = {}; off = s.now - Date.now(); ST = s; render(); });
  sock.on('flash', showFlash);
  sock.on('join:bad', () => { const e = $('perr'); if (e) e.textContent = 'Code incorrect. Regarde le code affiché au tableau.'; const i = $('pin'); if (i) { i.value = ''; i.focus(); } });
  sock.on('disconnect', () => toast('Connexion perdue… reconnexion'));

  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 2600); }
  function showFlash(e) {
    const f = $('flash');
    const fx = [e.a ? sg(e.a) : '', e.m ? `Moral ${e.m > 0 ? '+' : ''}${e.m}` : '', e.r ? `Réputation ${e.r > 0 ? '+' : ''}${e.r}` : ''].filter(Boolean).join(' · ');
    const mine = !e.targets || e.targets.indexOf(ME) >= 0;
    const names = e.targets && ST ? ST.players.filter(p => e.targets.indexOf(p.id) >= 0).map(p => p.name) : [];
    f.innerHTML = `<div class="k">Flash info${e.targets ? (mine ? ' · ton entreprise est touchée' : ' · tu n\'es pas concerné') : ''}</div>${e.img && /^\/img\/[a-z0-9]+$/.test(e.img) ? `<img class="fimg" src="${e.img}" alt="">` : ''}<div class="t"></div><div class="fx"></div><div class="fto"></div>`;
    f.querySelector('.t').textContent = e.text;
    f.querySelector('.fx').textContent = fx || 'Aucun effet… pour cette fois.';
    f.querySelector('.fto').textContent = names.length ? 'Concerne : ' + names.join(', ') : '';
    f.classList.toggle('miss', !mine);
    f.classList.add('on'); clearTimeout(showFlash.h); showFlash.h = setTimeout(() => f.classList.remove('on'), e.img ? 9000 : 6000);
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (er) { /* rien */ }
  }

  // minuteur du vote
  setInterval(() => {
    const c = $('clock'); if (!c || !ST || !ST.deadline || ST.phase !== 'q') return;
    const left = Math.max(0, ST.deadline - (Date.now() + off)), tot = (ST.timer || 60) * 1000;
    c.querySelector('i').style.width = Math.min(100, left / tot * 100) + '%';
    c.querySelector('b').textContent = Math.ceil(left / 1000) + ' s';
    c.classList.toggle('hot', left < 10000);
  }, 250);

  const meOf = () => ST && ST.players.find(p => p.id === ME);

  function render() {
    if (!ST) return;
    const me = meOf();
    if (!me || editing) return joinView(me);
    const picks = Object.assign({}, me.picks, localPick);
    const key = [ST.gid, ST.phase, ST.ch, ST.deadline ? 1 : 0, JSON.stringify(ST.miracles[ST.ch] || ''), JSON.stringify(picks), ST.events.length, me.name, me.logo.i, me.logo.c,
      ST.phase === 'end' || ST.phase === 'reveal' ? ST.players.length + JSON.stringify(ST.players.map(p => p.picks)) : ''].join('|');
    if (key === viewKey) return;
    viewKey = key;
    if (ST.phase === 'lobby') lobbyView(me);
    else if (ST.phase === 'q') qView(me, picks);
    else if (ST.phase === 'reveal') revealView(me);
    else endView(me);
  }

  const IC = {
    t: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 8.5a4 4 0 1 0 0 7 M7 11h6 M7 13.5h6"/></svg>',
    m: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5 M16 4.8a3.3 3.3 0 0 1 0 6.4 M18 14.8c2 .7 3.2 2.5 3.6 5.2"/></svg>',
    r: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/></svg>'
  };
  function topbar(me, s) {
    return `<div class="top">${logo(me.logo, 34)}<span class="nm">${esc(me.name)}</span>${s ? `<span class="tr ${s.t < 0 ? 'neg' : ''}">${fmt(s.t)}</span>` : ''}</div>`;
  }
  function stats(s) {
    const m = (k, l, v) => `<div class="stat"><div class="l">${IC[k]}${l}</div><div class="v">${v}</div><div class="meter"><i class="${v < 35 ? 'low' : ''}" style="width:${v}%"></i></div></div>`;
    return `<div class="stats"><div class="stat"><div class="l">${IC.t}Trésorerie</div><div class="v ${s.t < 0 ? 'neg' : ''}">${fmt(s.t)}</div><div class="meter"><i class="${s.t < 0 ? 'low' : ''}" style="width:${Math.max(3, Math.min(100, s.t / 800))}%"></i></div></div>${m('m', 'Moral', s.m)}${m('r', 'Réputation', s.r)}</div>`;
  }
  function prog(ch) { return `<div class="prog" style="grid-template-columns:repeat(${N},1fr)">${CH.map((c, i) => `<i class="${i < ch ? 'd' : i === ch ? 'c' : ''}"></i>`).join('')}</div>`; }
  function hero(ch, sub, extra) {
    const c = CH[ch];
    return `<div class="hero"><span class="num">${String(ch + 1).padStart(2, '0')}</span>
      <div class="kicker">Chapitre ${ch + 1} / ${N} · ${esc(c.mois)}${sub ? ' · ' + sub : ''}</div>
      <h2>${esc(c.titre)}</h2>${prog(ch)}${extra || ''}</div>`;
  }
  function releve(rel, ev) {
    const all = rel.concat(ev.map(e => ({ l: 'Flash : ' + e.text, a: e.a || 0, fl: 1 })));
    if (!all.length) return '';
    const tot = all.reduce((a, x) => a + x.a, 0);
    return `<details class="rel" open><summary><span>Relevé du mois</span><span class="a ${tot < 0 ? 'm' : 'p'}">${sg(tot)}</span></summary><div class="rows">${all.map(x => `<div class="${x.fl ? 'fl' : ''}"><span>${esc(x.l)}${x.r ? ` (réputation ${x.r > 0 ? '+' : ''}${x.r})` : ''}</span><span class="a ${x.a < 0 ? 'm' : x.a > 0 ? 'p' : ''}">${x.a ? sg(x.a) : '—'}</span></div>`).join('')}</div></details>`;
  }
  function scene(lines) {
    return `<div class="scene">${lines.map(([sp, t]) => {
      const p = PERS[sp];
      if (!p) return `<p class="narr">${esc(t)}</p>`;
      return `<div class="line"><div class="pt" style="background:${p.c}"><span>${esc(p.n[0])}</span></div><div class="bub"><div class="who">${esc(p.n)}<small>${esc(p.r)}</small></div><p>${esc(t)}</p></div></div>`;
    }).join('')}</div>`;
  }

  // ---------- création de l'entreprise ----------
  function joinView(me) {
    if (app.dataset.v === 'join') return;
    app.dataset.v = 'join'; viewKey = '';
    const lg = Object.assign({}, (me && me.logo) || profile.logo);
    app.innerHTML = `<div class="hero"><span class="num">00</span><div class="kicker">Voltéa · gestion d'entreprise</div>
        <h2>${me ? 'Modifie ton entreprise' : 'Crée ton entreprise'}</h2><p style="margin:0;color:#c9d5e0;position:relative">Tu diriges une PME d'électronique pendant un an. Chaque choix compte.</p></div>
      <form class="card form" id="jf" autocomplete="off">
        ${me ? '' : `<label for="pin" style="margin-top:0">Code de la partie</label>
        <input type="text" id="pin" class="pin-in" inputmode="numeric" pattern="[0-9]*" maxlength="6" required placeholder="000000">
        <p class="err" id="perr"></p>`}
        <label for="nm"${me ? ' style="margin-top:0"' : ''}>Nom de ton entreprise</label>
        <input type="text" id="nm" maxlength="24" required placeholder="Ex. Circuit Royal">
        <label>Ton logo</label><div class="pick" id="ic"></div>
        <label>Ta couleur</label><div class="sw" id="cl"></div>
        <div class="idcard" id="pv"></div>
        <button class="primary" style="width:100%;margin-top:16px;min-height:52px;font-size:17px" type="submit">${me ? 'Enregistrer' : "C'est parti"}</button>
      </form>`;
    const nm = $('nm'); nm.value = (me && me.name) || profile.name || '';
    if ($('pin')) $('pin').value = urlPin;
    const draw = () => {
      $('ic').innerHTML = LOGOS.map((l, i) => `<button type="button" data-i="${i}" class="${lg.i === i ? 'sel' : ''}" aria-label="${esc(l.n)}">${logo({ i, c: lg.c }, 40)}</button>`).join('');
      $('cl').innerHTML = COLORS.map((c, i) => `<button type="button" data-c="${i}" class="${lg.c === i ? 'sel' : ''}" style="background:${c}" aria-label="Couleur ${i + 1}"></button>`).join('');
      $('pv').innerHTML = `${logo(lg, 58)}<div><div class="tt"></div><div class="mute small">PME · cartes électroniques · 40 000 €</div></div>`;
      $('pv').querySelector('.tt').textContent = nm.value.trim() || 'Ton entreprise';
    };
    draw();
    nm.addEventListener('input', () => { $('pv').querySelector('.tt').textContent = nm.value.trim() || 'Ton entreprise'; });
    $('ic').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { lg.i = +b.dataset.i; draw(); } });
    $('cl').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { lg.c = +b.dataset.c; draw(); } });
    $('jf').addEventListener('submit', e => {
      e.preventDefault();
      const name = nm.value.trim().slice(0, 24);
      if (!name) { nm.focus(); return; }
      const pin = $('pin') ? $('pin').value.replace(/\D/g, '') : '';
      if ($('pin') && pin.length !== 6) { $('perr').textContent = 'Le code fait 6 chiffres.'; $('pin').focus(); return; }
      profile = { name, logo: lg }; store.set('voltea.profile', profile);
      sock.emit('join', Object.assign({ pin }, profile));
      if (me) { editing = false; app.dataset.v = ''; viewKey = ''; setTimeout(render, 300); }
    });
  }

  function lobbyView(me) {
    app.dataset.v = 'lobby';
    const n = ST.players.length;
    app.innerHTML = `${topbar(me)}
      <div class="idcard" style="margin-top:0;flex-direction:column;text-align:center;padding:28px 18px">${logo(me.logo, 96)}<div class="tt" style="font-size:28px"></div>
        <div class="mute">PME · 6 salariés · 40 000 € en banque</div></div>
      <div class="card wait" style="margin-top:12px"><div class="pulse"></div><p style="margin:0">En attente du lancement…<br><b>${n}</b> entreprise${n > 1 ? 's' : ''} dans la partie.</p>
        <button type="button" id="ed">Modifier mon entreprise</button></div>`;
    app.querySelector('.idcard .tt').textContent = me.name;
    $('ed').onclick = () => { editing = true; app.dataset.v = ''; render(); };
  }

  function qView(me, picks) {
    app.dataset.v = 'q';
    const c = CH[ST.ch];
    const { s, rel, ev } = sim(picks, ST, ST.ch, false, me.id);
    const opts = options(c, s, ST.miracles[ST.ch]);
    const cur = picks[ST.ch];
    const clock = ST.deadline ? `<div class="clock" id="clock"><div class="bar"><i style="width:100%"></i></div><b>${ST.timer} s</b></div>` : '';
    app.innerHTML = `${topbar(me, s)}${hero(ST.ch, '', clock)}
      ${s.redr ? '<div class="banner">Ton entreprise est en redressement judiciaire. Tu continues, mais avec une pénalité au score.</div>' : ''}
      ${stats(s)}${releve(rel, ev)}${scene(c.lines(s))}
      <div class="choices ${cur ? 'picked' : ''}">${opts.map(o => `<button class="opt ${o.miracle ? 'mir' : ''} ${cur === o.k ? 'sel' : ''}" data-k="${o.k}" type="button" ${o.dis ? 'disabled' : ''}>
        <span class="dia"><span>${o.miracle ? '★' : o.k}</span></span><span>${o.miracle ? `<span class="mk">Choix miracle</span>${o.img ? `<img class="mimg" src="${esc(o.img)}" alt="">` : ''}` : ''}<b>${esc(o.b)}</b><small>${esc(o.dis ? 'Pas assez de trésorerie.' : o.d)}</small></span></button>`).join('')}</div>
      <p class="hint ${cur ? 'ok' : ''}">${cur ? 'Choix enregistré. Tu peux changer d\'avis jusqu\'à la fin du vote.' : 'Choisis avant la fin du vote.'}</p>`;
    app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      localPick[ST.ch] = b.dataset.k;
      sock.emit('pick', { ch: ST.ch, k: b.dataset.k });
      viewKey = ''; render();
    });
  }

  function revealView(me) {
    app.dataset.v = 'reveal';
    const c = CH[ST.ch];
    const { s } = sim(me.picks, ST, ST.ch, true, me.id);
    const l = s.log[ST.ch];
    const counts = {}; let tot = 0;
    ST.players.forEach(p => { const k = p.picks[ST.ch]; if (k) { counts[k] = (counts[k] || 0) + 1; tot++; } });
    const same = tot && l.answered ? Math.round((counts[l.k] || 0) / tot * 100) : null;
    app.innerHTML = `${topbar(me, s)}${hero(ST.ch, 'vote clos')}
      ${s.redrAt === ST.ch ? '<div class="banner">Ton compte passe dans le rouge : redressement judiciaire. −30 points au score final.</div>' : ''}
      <div class="card verdict"><div class="kicker">${l.answered ? 'Ton choix' : "Tu n'as pas répondu : choix par défaut"}</div>
        <div class="what">${esc(l.b)}</div><div class="cons">${esc(l.n)}</div>
        ${same !== null ? `<p class="same">${same} % de la classe a fait le même choix que toi.</p>` : ''}</div>
      <div style="margin-top:12px">${stats(s)}</div>
      <div class="card"><b class="tt">Ce qu'a choisi la classe</b><div class="dist">${allOpts(ST.ch, ST).map(o => {
        const n = counts[o.k] || 0, pc = tot ? Math.round(n / tot * 100) : 0;
        return `<div class="r"><div class="bb ${l.k === o.k && l.answered ? 'me' : ''}"><i style="width:${pc}%"></i><span>${o.miracle ? '★' : o.k} · ${esc(o.s)}</span></div><div class="pc">${pc} %</div></div>`;
      }).join('')}</div></div>
      <div class="wait"><div class="pulse"></div><p class="mute" style="margin:0">En attente du chapitre suivant…</p></div>`;
  }

  function endView(me) {
    app.dataset.v = 'end';
    const f = finalOf(me.picks, ST, me.id);
    const rk = ranking(ST.players, ST);
    const pos = rk.findIndex(r => r.p.id === me.id) + 1;
    app.innerHTML = `${topbar(me, f.s)}
      <div class="hero end-hero"><span class="num">${pos}</span><div class="kicker">Fin de l'année · ${pos}${pos === 1 ? 'er' : 'e'} sur ${rk.length}</div>
        <h1>${esc(f.end.t)}</h1><p>${esc(f.end.sub)}</p></div>
      ${stats(f.s)}
      <div class="card"><div class="score"><span class="big">${f.sc.total}</span><span class="mute">points</span></div>
        <table class="brk"><tbody>
          <tr><td>Bons choix (${f.s.pts} étoiles × 10)</td><td>+${f.sc.choix}</td></tr>
          <tr><td>Trésorerie nette (${fmt(f.sc.net)})</td><td>${f.sc.treso >= 0 ? '+' : ''}${f.sc.treso}</td></tr>
          <tr><td>Moral (${f.s.m}) et réputation (${f.s.r})</td><td>+${f.sc.humain}</td></tr>
          ${f.sc.penal ? `<tr><td>Redressement judiciaire</td><td>−${f.sc.penal}</td></tr>` : ''}
        </tbody></table></div>
      <h3 class="tt sect">Ton parcours</h3>
      <p class="mute small" style="margin:0 2px">Ton chemin en bleu. Dans chaque case : le % de la classe et les logos des entreprises qui ont fait ce choix. Fais glisser pour tout voir.</p>
      <div class="flowwrap">${flow({ players: ST.players, W: ST, focus: me.id })}</div>`;
  }
}
