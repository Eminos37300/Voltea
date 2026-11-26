// Voltéa – écran élève
{
  const { CH, PERS, LOGOS, COLORS, options, sim, finalOf, ranking, logo, flow, fmt, sg, esc } = window.V;
  const $ = id => document.getElementById(id);
  const app = $('app');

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
  let ST = null, ME = null, viewKey = '', editing = false, localPick = {};

  sock.on('connect', () => sock.emit('hello', { secret }));
  sock.on('you', d => { const was = ME; ME = d.id; if (ME && !was) { editing = false; app.dataset.v = ''; viewKey = ''; } render(); });
  sock.on('state', s => { if (ST && ST.gid !== s.gid) localPick = {}; ST = s; render(); });
  sock.on('flash', showFlash);
  sock.on('join:bad', () => { const e = $('perr'); if (e) e.textContent = 'Code incorrect. Regarde le code affiché au tableau.'; const i = $('pin'); if (i) { i.value = ''; i.focus(); } });
  sock.on('disconnect', () => toast('Connexion perdue… reconnexion'));

  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 2600); }
  function showFlash(e) {
    const f = $('flash');
    const fx = [e.a ? sg(e.a) : '', e.m ? `Moral ${e.m > 0 ? '+' : ''}${e.m}` : '', e.r ? `Réputation ${e.r > 0 ? '+' : ''}${e.r}` : ''].filter(Boolean).join(' · ');
    f.innerHTML = `<div class="k">Flash info</div><div class="t"></div><div class="fx"></div>`;
    f.querySelector('.t').textContent = e.text;
    f.querySelector('.fx').textContent = fx || 'Aucun effet… pour cette fois.';
    f.classList.add('on'); clearTimeout(showFlash.h); showFlash.h = setTimeout(() => f.classList.remove('on'), 6000);
    if (navigator.vibrate) try { navigator.vibrate(120); } catch (er) { /* rien */ }
  }

  const meOf = () => ST && ST.players.find(p => p.id === ME);

  function render() {
    if (!ST) return;
    const me = meOf();
    if (!me || editing) return joinView(me);
    const picks = Object.assign({}, me.picks, localPick);
    const key = [ST.gid, ST.phase, ST.ch, JSON.stringify(picks), ST.events.length, me.name, me.logo.i, me.logo.c,
      ST.phase === 'end' || ST.phase === 'reveal' ? ST.players.length + JSON.stringify(ST.players.map(p => p.picks)) : ''].join('|');
    if (key === viewKey) return;
    viewKey = key;
    if (ST.phase === 'lobby') lobbyView(me);
    else if (ST.phase === 'q') qView(me, picks);
    else if (ST.phase === 'reveal') revealView(me, picks);
    else endView(me, picks);
  }

  function bar(me, mois) {
    return `<div class="bar">${logo(me.logo, 34)}<span class="nm">${esc(me.name)}</span><span class="mo">${esc(mois || '')}</span></div>`;
  }
  function hud(s) {
    const m = (l, v) => `<div class="st"><div class="l">${l}</div><div class="v">${v}</div><div class="meter"><i class="${v < 35 ? 'low' : ''}" style="width:${v}%"></i></div></div>`;
    return `<div class="hud"><div class="st"><div class="l">Trésorerie</div><div class="v ${s.t < 0 ? 'neg' : ''}">${fmt(s.t)}</div></div>${m('Moral', s.m)}${m('Réputation', s.r)}</div>`;
  }
  function releve(rel, ev) {
    if (!rel.length && !ev.length) return '';
    return `<div class="rel"><b class="h">Relevé du trimestre</b>${rel.map(x => `<div><span>${esc(x.l)}${x.r ? ` (réputation ${x.r > 0 ? '+' : ''}${x.r})` : ''}</span><span class="a ${x.a < 0 ? 'm' : ''}">${x.a ? sg(x.a) : '—'}</span></div>`).join('')}
      ${ev.map(e => `<div class="fl"><span>Flash : ${esc(e.text)}</span><span class="a ${e.a < 0 ? 'm' : ''}">${e.a ? sg(e.a) : '—'}</span></div>`).join('')}</div>`;
  }
  function say(lines) {
    return lines.map(([sp, t]) => {
      const p = PERS[sp];
      return `<div class="say ${p ? '' : 'narr'}">${p ? `<div class="who">${esc(p.n)} <small>${esc(p.r)}</small></div>` : ''}<p>${esc(t)}</p></div>`;
    }).join('');
  }

  // ---------- création de l'entreprise ----------
  function joinView(me) {
    if (app.dataset.v === 'join') return;
    app.dataset.v = 'join'; viewKey = '';
    let lg = Object.assign({}, (me && me.logo) || profile.logo);
    app.innerHTML = `<div class="chap">Voltéa · gestion d'entreprise</div>
      <h1 class="title">Crée ton entreprise</h1>
      <form class="panel form" id="jf" autocomplete="off">
        ${me ? '' : `<label for="pin">Code de la partie</label>
        <input type="text" id="pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" required placeholder="6 chiffres" style="font:700 26px 'Inter Tight',Inter,sans-serif;letter-spacing:.2em;text-align:center">
        <p class="small" id="perr" style="color:var(--red);margin:6px 0 0"></p>`}
        <label for="nm">Nom de ton entreprise</label>
        <input type="text" id="nm" maxlength="24" required placeholder="Ex. Circuit Royal">
        <label>Ton logo</label><div class="pick" id="ic"></div>
        <label>Ta couleur</label><div class="sw" id="cl"></div>
        <div class="prev" id="pv"></div>
        <p style="margin:16px 0 0"><button class="primary" style="width:100%" type="submit">${me ? 'Enregistrer' : "C'est parti"}</button></p>
      </form>`;
    const nm = $('nm'); nm.value = (me && me.name) || profile.name || '';
    if ($('pin')) $('pin').value = urlPin;
    const draw = () => {
      $('ic').innerHTML = LOGOS.map((l, i) => `<button type="button" data-i="${i}" class="${lg.i === i ? 'sel' : ''}" aria-label="${esc(l.n)}">${logo({ i, c: lg.c }, 40)}</button>`).join('');
      $('cl').innerHTML = COLORS.map((c, i) => `<button type="button" data-c="${i}" class="${lg.c === i ? 'sel' : ''}" style="background:${c}" aria-label="Couleur ${i + 1}"></button>`).join('');
      $('pv').innerHTML = `${logo(lg, 56)}<div><div class="tt"></div><div class="mute small">PME · cartes électroniques</div></div>`;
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
    app.innerHTML = `${bar(me, 'Avant la partie')}
      <div class="panel wait">${logo(me.logo, 96)}<h1 class="title" style="margin:0"></h1>
        <p class="mute">PME · 6 salariés · 40 000 € en banque</p>
        <div class="pulse"></div><p>En attente du lancement…<br><b>${n}</b> entreprise${n > 1 ? 's' : ''} dans la partie.</p>
        <button type="button" id="ed">Modifier mon entreprise</button></div>`;
    app.querySelector('h1').textContent = me.name;
    $('ed').onclick = () => { editing = true; app.dataset.v = ''; render(); };
  }

  function qView(me, picks) {
    app.dataset.v = 'q';
    const c = CH[ST.ch];
    const { s, rel, ev } = sim(picks, ST.events, ST.ch, false);
    const opts = options(c, s);
    const cur = picks[ST.ch];
    app.innerHTML = `${bar(me, c.mois)}
      <div class="chap">Chapitre ${ST.ch + 1} / ${CH.length}</div><h2 class="title">${esc(c.titre)}</h2>
      ${s.redr ? '<div class="banner">Ton entreprise est en redressement judiciaire. Tu continues, mais avec une pénalité au score.</div>' : ''}
      ${hud(s)}${releve(rel, ev)}${say(c.lines(s))}
      <div class="choices">${opts.map(o => `<button class="ch ${cur === o.k ? 'sel' : ''}" data-k="${o.k}" type="button" ${o.dis ? 'disabled' : ''}>
        <span class="k"><span>${o.k}</span></span><span><b>${esc(o.b)}</b><small>${esc(o.dis ? 'Pas assez de trésorerie.' : o.d)}</small></span></button>`).join('')}</div>
      <p class="hint">${cur ? 'Choix enregistré. Tu peux encore changer d\'avis jusqu\'à la clôture du vote.' : 'Fais ton choix avant que l\'animateur clôture le vote.'}</p>`;
    app.querySelectorAll('.ch').forEach(b => b.onclick = () => {
      localPick[ST.ch] = b.dataset.k;
      sock.emit('pick', { ch: ST.ch, k: b.dataset.k });
      viewKey = ''; render();
    });
  }

  function revealView(me, picks) {
    app.dataset.v = 'reveal';
    const c = CH[ST.ch];
    const { s } = sim(me.picks, ST.events, ST.ch, true);
    const l = s.log[ST.ch];
    const counts = {}; let tot = 0;
    ST.players.forEach(p => { const k = p.picks[ST.ch]; if (k) { counts[k] = (counts[k] || 0) + 1; tot++; } });
    const same = tot && l.answered ? Math.round((counts[l.k] || 0) / tot * 100) : null;
    app.innerHTML = `${bar(me, c.mois)}
      <div class="chap">Chapitre ${ST.ch + 1} / ${CH.length} · votes clos</div><h2 class="title">${esc(c.titre)}</h2>
      ${s.redrAt === ST.ch ? '<div class="banner">Ton compte passe dans le rouge : redressement judiciaire. −30 points au score final.</div>' : ''}
      <div class="panel"><div class="mute small">${l.answered ? 'Ton choix' : "Tu n'as pas répondu : choix par défaut"}</div>
        <div class="tt" style="font-size:22px;font-weight:700;margin-top:4px">${esc(l.b)}</div>
        <div class="cons">${esc(l.n)}</div>
        ${same !== null ? `<p class="mute small" style="margin:0">${same} % de la classe a fait le même choix que toi.</p>` : ''}</div>
      <div style="margin-top:12px">${hud(s)}</div>
      <div class="panel"><b class="tt">Ce qu'a choisi la classe</b><div class="dist">${c.opts.map(o => {
        const n = counts[o.k] || 0, pc = tot ? Math.round(n / tot * 100) : 0;
        return `<div class="r"><div class="bb ${l.k === o.k && l.answered ? 'me' : ''}"><i style="width:${pc}%"></i><span>${o.k} · ${esc(o.s)}</span></div><div class="pc">${pc} %</div></div>`;
      }).join('')}</div></div>
      <div class="wait"><div class="pulse"></div><p class="mute">En attente du chapitre suivant…</p></div>`;
  }

  function endView(me, picks) {
    app.dataset.v = 'end';
    const f = finalOf(me.picks, ST.events);
    const rk = ranking(ST.players, ST.events);
    const pos = rk.findIndex(r => r.p.id === me.id) + 1;
    app.innerHTML = `${bar(me, 'Fin de partie')}
      <div class="chap">Fin de l'année</div><h1 class="end-t">${esc(f.end.t)}</h1>
      <p style="font-size:17px">${esc(f.end.sub)}</p>
      <div class="panel"><div class="score"><span class="big">${f.sc.total}</span><span class="mute">points · ${pos}<sup>${pos === 1 ? 'er' : 'e'}</sup> sur ${rk.length}</span></div>
        <table class="brk"><tbody>
          <tr><td>Bons choix (${f.s.pts} étoiles × 10)</td><td>+${f.sc.choix}</td></tr>
          <tr><td>Trésorerie nette (${fmt(f.sc.net)})</td><td>${f.sc.treso >= 0 ? '+' : ''}${f.sc.treso}</td></tr>
          <tr><td>Moral et réputation</td><td>+${f.sc.humain}</td></tr>
          ${f.sc.penal ? `<tr><td>Redressement judiciaire</td><td>−${f.sc.penal}</td></tr>` : ''}
        </tbody></table></div>
      <h3 class="tt" style="margin-top:20px">Ton parcours</h3>
      <p class="mute small" style="margin:4px 0 0">Ton chemin en bleu. Les pourcentages montrent les choix de toute la classe. Fais glisser pour tout voir.</p>
      <div class="flowwrap">${flow({ players: ST.players, events: ST.events, me: me.picks })}</div>`;
  }
}
