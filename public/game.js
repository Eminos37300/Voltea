// Voltéa – données du jeu, simulation, score et flowchart (partagé élève + animateur)
(function () {
  const clamp = v => Math.max(0, Math.min(100, v));
  const fmt = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('fr-FR') + ' €';
  const sg = n => (n > 0 ? '+' : '') + fmt(n);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PERS = {
    narr: null,
    ines: { n: 'Inès', r: 'Comptable' },
    marc: { n: 'Marc', r: 'Commercial' },
    karim: { n: 'Karim', r: 'Chef de production' },
    roche: { n: 'Mme Roche', r: 'Conseillère bancaire' }
  };

  const periode = s => [
    { l: 'Ventes courantes', a: Math.round(7000 + (s.r - 50) * 80) },
    { l: 'Charges fixes (loyer, salaires)', a: s.f.machine ? -6200 : -7000 }
  ];
  const cout = s => (s.f.machine ? 12000 : 15000);

  // p = points de "bon choix" (0 à 3), s = libellé court pour le flowchart
  const CH = [
    {
      mois: 'Janvier', titre: 'Le budget prévisionnel', def: 'A',
      pitch: "Tu reprends Voltéa, une PME de 6 personnes qui fabrique des cartes électroniques. 40 000 € en banque. Comment prépares-tu l'année ?",
      lines: s => [
        ['narr', "Tu viens de reprendre Voltéa, une PME de 6 personnes qui fabrique des cartes électroniques pour la domotique."],
        ['ines', "Bienvenue. On démarre avec 40 000 € en banque. Chaque trimestre, les ventes couvrent à peu près le loyer et les salaires."],
        ['ines', "Le reste, c'est à toi de décider. Comment on prépare l'année ?"]],
      opts: [
        { k: 'A', s: 'Grosse réserve', p: 2, b: 'Garder une grosse réserve', d: "Aucune dépense. Pas d'augmentation cette année.", fx: s => { s.m -= 5; }, n: "L'équipe espérait une augmentation." },
        { k: 'B', s: 'Machine CMS', p: 3, b: 'Acheter une machine de placement CMS', d: "−15 000 €. Les coûts de production baissent toute l'année.", fx: s => { s.t -= 15000; s.f.machine = 1; }, n: 'Cette décision aura des conséquences.' },
        { k: 'C', s: 'Augmenter salaires', p: 2, b: 'Augmenter les salaires de 3 %', d: "−6 000 €. L'équipe sera plus motivée.", fx: s => { s.t -= 6000; s.m += 15; s.f.augment = 1; }, n: "L'équipe s'en souviendra." }]
    },
    {
      mois: 'Mars', titre: 'Le gros client', def: 'C', auto: s => periode(s),
      pitch: "DomoHome commande 1 000 cartes à 45 €, soit 45 000 € de chiffre d'affaires… mais paie à 90 jours, et il faut acheter les composants tout de suite.",
      lines: s => [
        ['narr', "Le téléphone sonne. C'est DomoHome, un grand distributeur."],
        ['marc', "Ils veulent 1 000 cartes à 45 € pièce. 45 000 € de chiffre d'affaires ! Mais ils paient à 90 jours."],
        ['ines', `Problème : il faut acheter les composants maintenant. ${s.f.machine ? 'Grâce à la machine, ça nous coûte 12 000 €.' : 'Ça fait 15 000 € à avancer.'}`]],
      opts: [
        { k: 'A', s: 'Accepter à 90 jours', p: 1, b: 'Accepter, paiement à 90 jours', d: s => `−${fmt(cout(s))} maintenant, +45 000 € plus tard.`, fx: s => { s.t -= cout(s); s.r += 10; s.f.client = '90'; }, n: 'Le paiement arrivera… un jour.' },
        { k: 'B', s: 'Négocier à 30 jours', p: 3, b: 'Négocier : 30 jours contre 10 % de remise', d: s => `−${fmt(cout(s))} maintenant, +40 500 € au prochain trimestre.`, fx: s => { s.t -= cout(s); s.r += 5; s.f.client = '30'; }, n: "Moins de marge, mais l'argent arrive vite." },
        { k: 'C', s: 'Refuser', p: 0, b: "Refuser, c'est trop risqué", d: 'Aucune dépense, mais DomoHome ira voir ailleurs.', fx: s => { s.r -= 10; s.f.client = 'non'; }, n: "DomoHome s'en souviendra." }]
    },
    {
      mois: 'Avril', titre: 'La pénurie', def: 'B',
      auto: s => [...periode(s), ...(s.f.client === '30' ? [{ l: 'DomoHome paie (remise de 10 %)', a: 40500 }] : [])],
      pitch: "Pénurie mondiale : le prix des composants va grimper de 30 % d'ici l'automne.",
      lines: s => [
        ['karim', "Mauvaise nouvelle : notre fournisseur annonce une pénurie. Le prix des composants va grimper de 30 % d'ici l'automne."],
        ['ines', 'On peut acheter un stock maintenant, attendre, ou changer de fournisseur.']],
      opts: [
        { k: 'A', s: "Stock d'avance", p: 3, b: "Acheter un stock d'avance", d: "−8 000 €. L'argent est immobilisé, mais le prix est bloqué.", fx: s => { s.t -= 8000; s.f.stock = 1; }, n: 'Ça va peser sur la trésorerie.' },
        { k: 'B', s: 'Attendre', p: 1, b: 'Attendre et voir', d: "Aucune dépense pour l'instant.", fx: s => { s.f.attente = 1; }, n: 'Cette décision aura des conséquences.' },
        { k: 'C', s: 'Low-cost', p: 0, b: 'Passer à un fournisseur low-cost', d: '−3 000 €. Beaucoup moins cher… sur le papier.', fx: s => { s.t -= 3000; s.f.lowcost = 1; }, n: 'Moins cher… mais à quel prix ?' }]
    },
    {
      mois: 'Mai', titre: "L'équipe craque", def: 'C', auto: s => periode(s),
      pitch: "L'atelier tourne à plein régime. L'équipe est épuisée et certains parlent de démissionner.",
      lines: s => [
        ['narr', s.f.client === 'non' ? "L'activité reste soutenue malgré tout." : "La commande DomoHome fait tourner l'atelier à plein régime."],
        ['karim', s.f.augment ? "Les gars sont fatigués, mais l'augmentation de janvier les aide à tenir. Il faudrait quand même du renfort." : 'On est à bout. Deux personnes parlent de démissionner si rien ne change.']],
      opts: [
        { k: 'A', s: 'Intérimaire', p: 3, b: 'Embaucher un intérimaire pour 3 mois', d: "−6 000 €. L'équipe souffle.", fx: s => { s.t -= 6000; s.m += 15; }, n: 'Karim est soulagé.' },
        { k: 'B', s: 'Heures sup', p: 1, b: 'Payer des heures supplémentaires', d: '−2 500 €. Ça tient, mais la fatigue monte.', fx: s => { s.t -= 2500; s.m -= 12; }, n: "La fatigue s'accumule." },
        { k: 'C', s: 'Serrer les dents', p: 0, b: 'On serre les dents', d: 'Aucune dépense.', fx: s => { s.m -= s.f.augment ? 12 : 25; }, n: "Karim s'en souviendra." }]
    },
    {
      mois: 'Juin', titre: 'Le mur de trésorerie', def: 'D',
      auto: s => [...periode(s), { l: 'Régularisation de TVA', a: -9000 }, { l: "Facture d'énergie", a: -5000 }, ...(s.f.client === '90' ? [{ l: 'DomoHome reporte son paiement à septembre', a: 0 }] : [])],
      pitch: "TVA à régulariser, facture d'énergie qui explose : la trésorerie prend un choc. La banque propose un prêt.",
      lines: s => [
        ['ines', s.t < 0 ? `On est à découvert de ${fmt(-s.t)}. Si on ne trouve pas de solution, la banque bloque tout.` : s.t < 10000 ? `Il ne reste que ${fmt(s.t)}. Une seule mauvaise surprise et on coule.` : `On a encaissé le choc : il reste ${fmt(s.t)}. On peut se permettre de réfléchir.`],
        ['roche', "Je peux vous proposer un prêt de 20 000 € à 6 %, remboursable l'an prochain."],
        ...(s.f.client === '90' ? [['ines', "Autre option : l'affacturage. Une société nous avance tout de suite la facture DomoHome, contre 5 %."]] : [])],
      opts: [
        { k: 'A', s: 'Prêt 20 000 €', p: 2, b: 'Emprunter 20 000 €', d: "+20 000 € maintenant. C'est une dette, pas un gain.", fx: s => { s.t += 20000; s.f.pret = 1; }, n: "Les intérêts tomberont en fin d'année." },
        { k: 'B', s: 'Affacturage', p: 3, b: "Faire de l'affacturage", when: s => s.f.client === '90', d: '+42 750 € maintenant au lieu de 45 000 € en septembre.', fx: s => { s.t += 42750; s.f.client = 'facture'; }, n: '2 250 € perdus, mais on respire.' },
        { k: 'C', s: 'Revendre machine', p: 1, b: 'Revendre la machine', when: s => !!s.f.machine, d: '+9 000 €, mais la production redevient plus chère.', fx: s => { s.t += 9000; s.f.machine = 0; }, n: "On perd l'investissement de janvier." },
        { k: 'D', s: 'Ne rien faire', p: 1, b: 'Ne rien faire', d: s => (s.t < 0 ? 'Le compte restera à découvert…' : 'On garde le cap.'), fx: () => {}, n: 'Advienne que pourra.' }]
    },
    {
      mois: 'Septembre', titre: 'Les conséquences', def: 'B',
      auto: s => [...periode(s),
        ...(s.f.client === '90' ? [{ l: 'DomoHome paie enfin', a: 45000 }] : []),
        ...(s.f.lowcost ? [{ l: 'Lot défectueux renvoyé par les clients', a: -12000, r: -20 }] : []),
        ...(s.f.attente ? [{ l: 'Composants : hausse de 30 %', a: -12000 }] : []),
        ...(s.f.stock ? [{ l: "Stock acheté en avril : aucune hausse subie", a: 0, r: 5 }] : [])],
      pitch: "Les décisions du printemps rattrapent tout le monde. Et le salon de l'électronique de Lyon approche : 4 000 € le stand.",
      lines: s => [
        ['narr', s.f.lowcost ? 'Les cartes du fournisseur low-cost tombent en panne. Les clients renvoient des cartons entiers.' : s.f.attente ? 'La hausse annoncée est arrivée. Attendre a coûté cher.' : "Pendant que les concurrents subissent la hausse des prix, Voltéa produit au prix d'avril."],
        ['marc', "Le salon de l'électronique de Lyon ouvre bientôt. Un stand coûte 4 000 €. C'est là qu'on trouve les clients de l'an prochain."]],
      opts: [
        { k: 'A', s: 'Stand au salon', p: 3, b: 'Prendre un stand', d: "−4 000 €. Pari sur l'avenir.", fx: s => { s.t -= 4000; s.r += 15; s.f.salon = 1; }, n: 'Marc a déjà préparé les plaquettes.' },
        { k: 'B', s: "Garder l'argent", p: 1, b: "Garder l'argent", d: 'Aucune dépense.', fx: s => { s.r -= 10; }, n: 'Les concurrents, eux, y seront.' }]
    },
    {
      mois: 'Décembre', titre: 'Le bilan', def: 'C',
      auto: s => [...periode(s), ...(s.f.salon ? [{ l: 'Commandes des clients du salon', a: 9000 }] : []), ...(s.f.pret ? [{ l: 'Intérêts du prêt (6 %)', a: -1200 }] : [])],
      pitch: "L'année se termine. Que faire de ce qu'il reste en banque ?",
      lines: s => [
        ['ines', `L'année se termine. Il nous reste ${fmt(s.t)}${s.f.pret ? ', dont 20 000 € empruntés à la banque' : ''}.`],
        ['karim', s.m < 40 ? "Honnêtement ? L'ambiance est mauvaise. Les gars se demandent s'ils restent." : "L'équipe a bien bossé. Elle attend de savoir s'il y aura une prime."]],
      opts: [
        { k: 'A', s: 'Prime', p: 2, b: "Verser une prime de fin d'année", d: '−4 000 €.', fx: s => { s.t -= 4000; s.m += 15; }, n: "L'équipe s'en souviendra." },
        { k: 'B', s: 'Rembourser prêt', p: 2, b: 'Rembourser le prêt tout de suite', when: s => !!s.f.pret, ok: s => s.t >= 20000, d: '−20 000 €. Plus de dette.', fx: s => { s.t -= 20000; s.f.pret = 0; }, n: 'La banque apprécie.' },
        { k: 'C', s: 'Tout en réserve', p: 1, b: 'Tout mettre en réserve', d: 'Aucune dépense.', fx: s => { s.m -= 5; }, n: 'Prudence avant tout.' }]
    }
  ];

  function options(c, s) {
    return c.opts.filter(o => !o.when || o.when(s)).map(o => Object.assign({}, o, {
      d: typeof o.d === 'function' ? o.d(s) : o.d,
      dis: o.ok ? !o.ok(s) : false
    }));
  }

  // Rejoue la partie d'un joueur jusqu'au chapitre "upto".
  // withPick : applique aussi le choix du chapitre "upto" (après la clôture du vote).
  function sim(picks, events, upto, withPick) {
    picks = picks || {};
    const s = { t: 40000, m: 60, r: 50, f: {}, redr: 0, redrAt: -1, pts: 0, log: [] };
    let rel = [], evNow = [];
    for (let i = 0; i <= upto && i < CH.length; i++) {
      const c = CH[i];
      const a = c.auto ? c.auto(s) : [];
      a.forEach(x => { s.t += x.a; if (x.r) s.r = clamp(s.r + x.r); });
      const ev = (events || []).filter(e => e.ch === i);
      ev.forEach(e => { s.t += e.a || 0; s.m = clamp(s.m + (e.m || 0)); s.r = clamp(s.r + (e.r || 0)); });
      if (i === upto) { rel = a; evNow = ev; }
      if (i < upto || withPick) {
        const opts = options(c, s).filter(o => !o.dis);
        let o = opts.find(x => x.k === picks[i]);
        const answered = !!o;
        if (!o) o = opts.find(x => x.k === c.def) || opts[opts.length - 1];
        o.fx(s);
        s.m = clamp(s.m); s.r = clamp(s.r);
        if (answered) s.pts += o.p;
        if (s.t < 0 && !s.redr) { s.redr = 1; s.redrAt = i; }
        s.log.push({ i, k: o.k, b: o.b, sh: o.s, n: o.n, answered });
      }
    }
    return { s, rel, ev: evNow };
  }

  const ENDS = [
    { k: 'prospere', s: 'Voltéa prospère' },
    { k: 'tient', s: 'Tient bon' },
    { k: 'justesse', s: 'Survie de justesse' },
    { k: 'equipe', s: 'Sans équipe' },
    { k: 'liq', s: 'Liquidation' }
  ];
  function ending(s) {
    const dette = s.f.pret ? 20000 : 0, net = s.t - dette;
    if (s.t < 0) return { k: 'liq', t: 'Liquidation judiciaire', sub: `Le compte est à ${fmt(s.t)}. Voltéa avait des clients et des commandes, mais plus assez de trésorerie pour payer ses factures. Une entreprise rentable peut faire faillite.` };
    if (s.m < 35) return { k: 'equipe', t: 'Une entreprise sans équipe', sub: `Il reste ${fmt(s.t)}, mais le moral est à ${s.m}/100. Deux salariés démissionnent en janvier : l'argent économisé sur l'équipe va coûter cher.` };
    if (net >= 25000 && s.m >= 60 && s.r >= 60) return { k: 'prospere', t: 'Voltéa prospère', sub: `Trésorerie nette de ${fmt(net)}, une équipe motivée et une bonne réputation. Tu as su investir au bon moment sans te mettre en danger.` };
    if (net < 5000) return { k: 'justesse', t: 'Survie de justesse', sub: `Voltéa passe l'année, mais avec ${fmt(net)} de trésorerie nette${dette ? ' une fois le prêt déduit' : ''}. La prochaine crise pourrait être la dernière.` };
    return { k: 'tient', t: 'Voltéa tient bon', sub: `Trésorerie nette de ${fmt(net)}${dette ? ' (prêt déduit)' : ''}. L'entreprise est solide, même si certains choix auraient pu rapporter plus.` };
  }
  function score(s) {
    const net = s.t - (s.f.pret ? 20000 : 0);
    const choix = s.pts * 10;
    const treso = Math.max(-40, Math.min(60, Math.round(net / 1000)));
    const humain = Math.round(s.m / 2) + Math.round(s.r / 2);
    const penal = s.redr ? 30 : 0;
    return { total: Math.max(0, choix + treso + humain - penal), choix, treso, humain, penal, net };
  }
  function finalOf(picks, events) {
    const r = sim(picks, events, CH.length - 1, true);
    return { s: r.s, end: ending(r.s), sc: score(r.s) };
  }
  function ranking(players, events) {
    return players.map(p => Object.assign({ p }, finalOf(p.picks, events)))
      .sort((a, b) => b.sc.total - a.sc.total);
  }

  // ---------- logos ----------
  const LOGOS = [
    { n: 'Éclair', f: 1, d: 'M13 2 4 14h7l-1 8 9-12h-7z' },
    { n: 'Puce', d: 'M7 7h10v10H7z M9 2v5 M15 2v5 M9 17v5 M15 17v5 M2 9h5 M2 15h5 M17 9h5 M17 15h5' },
    { n: 'Fusée', d: 'M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2z M9 15l-3 4h4 M15 15l3 4h-4 M12 8.5v.1' },
    { n: 'Ampoule', d: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z' },
    { n: 'Onde', d: 'M2 12c2.5-6 4.5-6 6.5 0s4 6 6.5 0 4-6 6.5 0' },
    { n: 'Étoile', f: 1, d: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8l-6.3 3.7 1.6-7.2L2 9.6 9 9z' },
    { n: 'Cube', d: 'M12 2 21 7v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10' },
    { n: 'Rouage', d: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M4.9 19.1 7 17 M17 7l2.1-2.1' }
  ];
  const COLORS = ['#e8251a', '#1f7ae0', '#f2a900', '#7b4fd6', '#10161c', '#ff5c9d', '#00a0a0', '#8a5a2b'];
  function logo(l, size) {
    l = l || {}; const ic = LOGOS[l.i] || LOGOS[0], col = COLORS[l.c] || COLORS[0];
    const paint = ic.f ? 'fill="#fff" stroke="none"' : 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="${col}"/><g transform="translate(8 8)"><path d="${ic.d}" ${paint}/></g></svg>`;
  }

  // ---------- flowchart façon Detroit ----------
  // o = { players:[{picks}], events, me: picks ou null }
  function flow(o) {
    const fin = (o.players || []).map(p => finalOf(p.picks, o.events));
    const meF = o.me ? finalOf(o.me, o.events) : null;
    const N = CH.length;
    const cnt = CH.map(() => ({})), ans = CH.map(() => 0), tr = CH.map(() => ({}));
    const endCnt = {};
    fin.forEach(f => {
      f.s.log.forEach((l, i) => {
        if (l.answered) { cnt[i][l.k] = (cnt[i][l.k] || 0) + 1; ans[i]++; }
        const nk = i < N - 1 ? f.s.log[i + 1].k : f.end.k;
        tr[i][l.k + '>' + nk] = (tr[i][l.k + '>' + nk] || 0) + 1;
      });
      endCnt[f.end.k] = (endCnt[f.end.k] || 0) + 1;
    });
    const total = fin.length;
    const colW = 224, nodeW = 184, nodeH = 52, gap = 14, top = 70, rows = 5, left = 20;
    const area = rows * (nodeH + gap) - gap;
    const W = left * 2 + (N + 1) * colW - (colW - nodeW), H = top + area + 30;
    const ny = (n, j) => top + (area - (n * (nodeH + gap) - gap)) / 2 + j * (nodeH + gap);
    const cols = CH.map((c, i) => c.opts.map((op, j) => ({ k: op.k, label: op.s, x: left + i * colW, y: ny(c.opts.length, j), c: cnt[i][op.k] || 0, base: ans[i] })));
    cols.push(ENDS.map((e, j) => ({ k: e.k, label: e.s, x: left + N * colW, y: ny(ENDS.length, j), c: endCnt[e.k] || 0, base: total })));
    const mine = meF ? [...meF.s.log.map(l => l.k), meF.end.k] : null;
    let edges = '', meEdges = '';
    for (let i = 0; i < N; i++) {
      cols[i].forEach(a => cols[i + 1].forEach(b => {
        const x1 = a.x + nodeW, y1 = a.y + nodeH / 2, x2 = b.x, y2 = b.y + nodeH / 2, mx = (x1 + x2) / 2;
        const d = `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
        if (mine && mine[i] === a.k && mine[i + 1] === b.k) { meEdges += `<path d="${d}" class="fe me"/>`; return; }
        const n = tr[i][a.k + '>' + b.k] || 0;
        if (n && total) { const fr = n / total; edges += `<path d="${d}" class="fe on" style="stroke-width:${(1 + fr * 6).toFixed(1)};opacity:${(.35 + fr * .55).toFixed(2)}"/>`; }
        
      }));
    }
    let nodes = '';
    cols.forEach((col, i) => col.forEach(nd => {
      const isMe = mine && mine[i] === nd.k;
      const pc = nd.base ? Math.round(nd.c / nd.base * 100) : 0;
      const dim = mine && !isMe;
      nodes += `<g class="fn${isMe ? ' me' : ''}${dim ? ' dim' : ''}" transform="translate(${nd.x} ${nd.y})">
        <rect width="${nodeW}" height="${nodeH}" rx="2"/>
        <rect class="dm" x="12" y="${nodeH / 2 - 7}" width="14" height="14" transform="rotate(45 19 ${nodeH / 2})"/>
        <text class="fl" x="36" y="22">${esc(nd.label)}</text>
        <text class="fp" x="36" y="40">${pc} % · ${nd.c} joueur${nd.c > 1 ? 's' : ''}</text></g>`;
    }));
    let heads = '';
    CH.forEach((c, i) => { heads += `<text class="fh" x="${left + i * colW}" y="26">${esc(c.mois)}</text><text class="fs" x="${left + i * colW}" y="46">${esc(c.titre)}</text>`; });
    heads += `<text class="fh" x="${left + N * colW}" y="26">Fin</text><text class="fs" x="${left + N * colW}" y="46">Comment l'année se termine</text>`;
    return `<svg class="flow" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Flowchart des choix">${heads}${edges}${meEdges}${nodes}</svg>`;
  }

  window.V = { CH, PERS, ENDS, LOGOS, COLORS, options, sim, ending, score, finalOf, ranking, logo, flow, fmt, sg, esc, clamp };
})();
