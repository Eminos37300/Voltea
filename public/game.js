// Voltéa – données du jeu, simulation, score et flowchart (partagé élève, tableau, animateur, serveur)
(function (root) {
  const clamp = v => Math.max(0, Math.min(100, v));
  const fmt = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('fr-FR') + ' €';
  const sg = n => (n > 0 ? '+' : '') + fmt(n);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PERS = {
    narr: null,
    ines: { n: 'Inès', r: 'Comptable', c: '#1b8cff' },
    marc: { n: 'Marc', r: 'Commercial', c: '#e89a00' },
    karim: { n: 'Karim', r: 'Chef de production', c: '#5a6774' },
    roche: { n: 'Mme Roche', r: 'Conseillère bancaire', c: '#0d1620' },
    leo: { n: 'Léo', r: 'Alternant BUT GEII', c: '#00a0a0' }
  };

  const periode = s => [
    { l: 'Ventes du mois', a: Math.round(3500 + (s.r - 50) * 40 + (s.f.senior ? 500 : 0) + (s.f.alternant ? 250 : 0) + (s.f.partenariat ? 600 : 0)) },
    { l: 'Charges fixes (loyer, salaires)', a: s.f.machine ? -3100 : -3500 }
  ];
  const cout = s => (s.f.machine ? 12000 : 15000);
  const coutNoel = s => (s.f.machine ? 8000 : 10000);

  // p = étoiles de "bon choix" (0 à 3), s = libellé court pour le flowchart
  const CH = [
    {
      mois: 'Janvier', titre: 'Le budget prévisionnel', def: 'A',
      pitch: "Tu reprends Voltéa, une PME de 6 personnes qui fabrique des cartes électroniques. 40 000 € en banque. Comment prépares-tu l'année ?",
      lines: s => [
        ['narr', "Tu viens de reprendre Voltéa, une PME de 6 personnes qui fabrique des cartes électroniques pour la domotique."],
        ['ines', "Bienvenue. On démarre avec 40 000 € en banque. Chaque mois, les ventes couvrent à peu près le loyer et les salaires."],
        ['ines', "Le reste, c'est à toi de décider. Comment on prépare l'année ?"]],
      opts: [
        { k: 'A', s: 'Grosse réserve', p: 2, b: 'Garder une grosse réserve', d: "Aucune dépense. Pas d'augmentation cette année.", fx: s => { s.m -= 5; }, n: "L'équipe espérait une augmentation." },
        { k: 'B', s: 'Machine CMS', p: 3, b: 'Acheter une machine de placement CMS', d: "−15 000 €. Les coûts de production baissent toute l'année.", fx: s => { s.t -= 15000; s.f.machine = 1; }, n: 'Cette décision aura des conséquences.' },
        { k: 'C', s: 'Augmenter salaires', p: 2, b: 'Augmenter les salaires de 3 %', d: "−6 000 €. L'équipe sera plus motivée.", fx: s => { s.t -= 6000; s.m += 15; s.f.augment = 1; }, n: "L'équipe s'en souviendra." }]
    },
    {
      mois: 'Février', titre: 'Le recrutement', def: 'C', auto: s => periode(s),
      pitch: "L'atelier déborde de travail. Faut-il recruter, et qui ?",
      lines: s => [
        ['karim', "On a trop de boulot pour six. Il nous faut quelqu'un de plus, et vite."],
        ['ines', "Un alternant coûte peu grâce aux aides, mais il est à l'IUT une partie du temps. Un technicien expérimenté, c'est cher mais efficace tout de suite."]],
      opts: [
        { k: 'A', s: 'Alternant', p: 3, b: 'Recruter un alternant en BUT GEII', d: "−2 000 €. Les aides de l'État couvrent presque tout son salaire.", fx: s => { s.t -= 2000; s.m += 5; s.f.alternant = 1; }, n: 'Léo arrive lundi. Il a l\'air motivé.' },
        { k: 'B', s: 'Technicien senior', p: 2, b: 'Embaucher un technicien expérimenté', d: '−8 000 €. Plus de ventes chaque mois.', fx: s => { s.t -= 8000; s.m += 10; s.f.senior = 1; }, n: 'Il connaît le métier par cœur.' },
        { k: 'C', s: 'Personne', p: 1, b: 'Ne recruter personne', d: "Aucune dépense. L'équipe devra s'organiser.", fx: s => { s.m -= 5; }, n: 'Karim soupire.' }]
    },
    {
      mois: 'Mars', titre: 'Le gros client', def: 'C', auto: s => periode(s),
      pitch: "DomoHome commande 1 000 cartes à 45 €, soit 45 000 € de chiffre d'affaires… mais paie à 90 jours, et il faut acheter les composants tout de suite.",
      lines: s => [
        ['narr', "Le téléphone sonne. C'est DomoHome, un grand distributeur."],
        ['marc', "Ils veulent 1 000 cartes à 45 € pièce. 45 000 € de chiffre d'affaires ! Mais ils paient à 90 jours."],
        ['ines', `Problème : il faut acheter les composants maintenant. ${s.f.machine ? 'Grâce à la machine, ça nous coûte 12 000 €.' : 'Ça fait 15 000 € à avancer.'}`]],
      opts: [
        { k: 'A', s: 'Accepter à 90 jours', p: 1, b: 'Accepter, paiement à 90 jours', d: s => `−${fmt(cout(s))} maintenant, +45 000 € en septembre.`, fx: s => { s.t -= cout(s); s.r += 10; s.f.client = '90'; }, n: 'Le paiement arrivera… un jour.' },
        { k: 'B', s: 'Négocier à 30 jours', p: 3, b: 'Négocier : 30 jours contre 10 % de remise', d: s => `−${fmt(cout(s))} maintenant, +40 500 € le mois prochain.`, fx: s => { s.t -= cout(s); s.r += 5; s.f.client = '30'; }, n: "Moins de marge, mais l'argent arrive vite." },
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
        ['karim', s.f.augment ? "Les gars sont fatigués, mais l'augmentation de janvier les aide à tenir. Il faudrait quand même du renfort." : 'On est à bout. Deux personnes parlent de démissionner si rien ne change.'],
        ...(s.f.alternant ? [['leo', "Je fais ce que je peux, mais je repars à l'IUT la semaine prochaine…"]] : [])],
      opts: [
        { k: 'A', s: 'Intérimaire', p: 3, b: 'Embaucher un intérimaire pour 3 mois', d: "−6 000 €. L'équipe souffle.", fx: s => { s.t -= 6000; s.m += 15; }, n: 'Karim est soulagé.' },
        { k: 'B', s: 'Heures sup', p: 1, b: 'Payer des heures supplémentaires', d: '−2 500 €. Ça tient, mais la fatigue monte.', fx: s => { s.t -= 2500; s.m -= 12; }, n: "La fatigue s'accumule." },
        { k: 'C', s: 'Serrer les dents', p: 0, b: 'On serre les dents', d: 'Aucune dépense.', fx: s => { s.m -= (s.f.augment ? 12 : 25) - (s.f.senior || s.f.alternant ? 5 : 0); }, n: "Karim s'en souviendra." }]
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
      mois: 'Juillet', titre: 'La cybersécurité', def: 'C', auto: s => periode(s),
      pitch: "Des mails piégés circulent chez les PME de la région. Un expert propose un audit et des sauvegardes.",
      lines: s => [
        ['narr', "Un mail étrange arrive : « Votre facture impayée est en pièce jointe »…"],
        s.f.alternant ? ['leo', "En cours à l'IUT, on a vu que la plupart des attaques commencent par un mail piégé. On devrait faire des sauvegardes hors ligne."] : ['karim', "J'ai entendu qu'une boîte du coin s'est fait pirater. Tout bloqué pendant deux semaines."],
        ['ines', "Un expert propose un audit complet avec des sauvegardes automatiques : 3 000 €."]],
      opts: [
        { k: 'A', s: 'Audit + sauvegardes', p: 3, b: 'Payer l\'audit et les sauvegardes', d: '−3 000 €. Protection sérieuse.', fx: s => { s.t -= 3000; s.f.cyber = 1; }, n: 'Les données sont copiées chaque nuit.' },
        { k: 'B', s: 'Antivirus', p: 1, b: 'Juste un antivirus', d: '−500 €. Mieux que rien ?', fx: s => { s.t -= 500; }, n: "L'antivirus est installé. Tout le monde est rassuré." },
        { k: 'C', s: 'Rien', p: 0, b: 'Ne rien faire', d: "Aucune dépense. Ça n'arrive qu'aux autres.", fx: () => {}, n: 'Cette décision aura des conséquences.' }]
    },
    {
      mois: 'Août', titre: "L'attaque", def: 'B',
      auto: s => [...periode(s), s.f.cyber ? { l: 'Attaque bloquée par les sauvegardes', a: 0 } : { l: 'Production arrêtée par un rançongiciel', a: -2000 }],
      pitch: "Lundi, 8 h. Un rançongiciel frappe Voltéa. Les entreprises protégées s'en sortent, les autres doivent choisir.",
      lines: s => s.f.cyber ? [
        ['narr', "Lundi, 8 h. Un rançongiciel chiffre tous les ordinateurs… mais les sauvegardes de juillet sont intactes."],
        ['karim', "On restaure tout et on repart cet après-midi. Bien joué pour l'audit."]] : [
        ['narr', "Lundi, 8 h. Tous les écrans affichent le même message : « Vos fichiers sont chiffrés. Payez 10 000 € en bitcoins. »"],
        ['ines', "Plus de factures, plus de plans de production. On fait quoi ?"]],
      opts: [
        { k: 'A', s: 'Payer la rançon', p: 0, b: 'Payer la rançon', when: s => !s.f.cyber, d: '−10 000 €. Rien ne garantit qu\'ils rendent les fichiers.', fx: s => { s.t -= 10000; s.r -= 5; }, n: 'Les fichiers reviennent… à moitié.' },
        { k: 'B', s: 'Tout réinstaller', p: 2, b: 'Tout réinstaller et porter plainte', when: s => !s.f.cyber, d: "−5 000 €. Une semaine d'arrêt.", fx: s => { s.t -= 5000; s.m -= 10; }, n: 'Une semaine de galère, mais c\'est propre.' },
        { k: 'C', s: 'Restaurer', p: 3, b: 'Restaurer les sauvegardes', when: s => !!s.f.cyber, d: 'Aucune dépense. On repart dans l\'après-midi.', fx: s => { s.r += 5; }, n: "La prévention a coûté 3 000 €. L'attaque, 0 €." }]
    },
    {
      mois: 'Septembre', titre: 'Les conséquences', def: 'B',
      auto: s => [...periode(s),
        ...(s.f.client === '90' ? [{ l: 'DomoHome paie enfin', a: 45000 }] : []),
        ...(s.f.lowcost ? [{ l: 'Lot défectueux renvoyé par les clients', a: -12000, r: -20 }] : []),
        ...(s.f.attente ? [{ l: 'Composants : hausse de 30 %', a: -10000 }] : []),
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
      mois: 'Octobre', titre: 'La proposition', def: 'C', auto: s => periode(s),
      pitch: "TechNord, le plus gros concurrent, veut entrer au capital : 25 000 € contre 30 % de Voltéa.",
      lines: s => [
        ['marc', "TechNord, notre plus gros concurrent, veut entrer au capital : 25 000 € contre 30 % de l'entreprise."],
        ['ines', "Ce n'est pas un prêt : on ne rembourse rien. Mais on ne décidera plus jamais seuls."],
        ['karim', s.m < 45 ? "Si ça peut sauver la boîte…" : "Franchement, on s'en sort bien sans eux."]],
      opts: [
        { k: 'A', s: 'Vendre 30 %', p: 2, b: 'Accepter : vendre 30 % de Voltéa', d: '+25 000 €. TechNord aura son mot à dire.', fx: s => { s.t += 25000; s.m -= 5; s.f.associe = 1; }, n: "Tu n'es plus seul aux commandes." },
        { k: 'B', s: 'Partenariat', p: 3, b: 'Proposer un partenariat commercial', d: 'Aucune dépense. Plus de ventes chaque mois.', fx: s => { s.r += 5; s.f.partenariat = 1; }, n: 'TechNord vous confie ses petites commandes.' },
        { k: 'C', s: 'Refuser', p: 1, b: 'Refuser poliment', d: 'Voltéa reste 100 % indépendante.', fx: s => { s.m += 5; }, n: "L'équipe est fière de rester indépendante." }]
    },
    {
      mois: 'Novembre', titre: 'La commande de Noël', def: 'C', auto: s => periode(s),
      pitch: "Un client veut 800 cartes livrées avant le 20 décembre : 36 000 € à la livraison. L'atelier peut-il suivre ?",
      lines: s => [
        ['marc', "Énorme ! Un client veut 800 cartes livrées avant le 20 décembre. 36 000 € payés à la livraison."],
        ['ines', `Il faut avancer ${fmt(coutNoel(s))} de composants.`],
        ['karim', s.m < 40 ? "L'équipe n'a plus d'énergie. Si on accepte, il faut du renfort, sinon ça casse." : "On peut le faire, mais ça va être sport."]],
      opts: [
        { k: 'A', s: 'Accepter en 3×8', p: 2, b: "Accepter et faire tourner l'atelier jour et nuit", d: s => `−${fmt(coutNoel(s))}, +36 000 € en décembre. L'équipe va souffrir.`, ok: s => s.t >= coutNoel(s), fx: s => { s.t -= coutNoel(s); s.m -= 15; s.f.noel = 1; }, n: "L'atelier ne dort plus." },
        { k: 'B', s: 'Accepter + renfort', p: 3, b: 'Accepter avec 2 intérimaires', d: s => `−${fmt(coutNoel(s) + 5000)}, +36 000 € en décembre.`, ok: s => s.t >= coutNoel(s) + 5000, fx: s => { s.t -= coutNoel(s) + 5000; s.f.noel = 1; }, n: 'Le renfort arrive lundi.' },
        { k: 'C', s: 'Refuser', p: 1, b: 'Refuser la commande', d: "Aucune dépense. Le client ira ailleurs.", fx: s => { s.r -= 5; }, n: 'Dommage pour le chiffre de fin d\'année.' }]
    },
    {
      mois: 'Décembre', titre: 'Le bilan', def: 'C',
      auto: s => [...periode(s),
        ...(s.f.noel ? [{ l: 'Commande de Noël livrée', a: 36000 }] : []),
        ...(s.f.salon ? [{ l: 'Commandes des clients du salon', a: 9000 }] : []),
        ...(s.f.pret ? [{ l: 'Intérêts du prêt (6 %)', a: -1200 }] : [])],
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

  // Choix miracle ajouté en direct par l'animateur (option "M")
  const effTxt = m => [m.a ? sg(m.a) : '', m.m ? `moral ${m.m > 0 ? '+' : ''}${m.m}` : '', m.r ? `réputation ${m.r > 0 ? '+' : ''}${m.r}` : ''].filter(Boolean).join(', ');
  function miracleOpt(m) {
    if (!m) return null;
    const short = m.text.length > 20 ? m.text.slice(0, 19) + '…' : m.text;
    return { k: 'M', s: short, p: m.p || 0, b: m.text, miracle: true, img: m.img || '',
      d: (m.desc ? m.desc + ' ' : '') + (effTxt(m) ? '(' + effTxt(m) + ')' : ''),
      fx: s => { s.t += m.a || 0; s.m += m.m || 0; s.r += m.r || 0; },
      n: m.desc || 'Un miracle a eu lieu.' };
  }
  function allOpts(i, W) {
    const mo = miracleOpt(W && W.miracles && W.miracles[i]);
    return mo ? CH[i].opts.concat([mo]) : CH[i].opts;
  }
  function options(c, s, mir) {
    const list = c.opts.filter(o => !o.when || o.when(s)).map(o => Object.assign({}, o, {
      d: typeof o.d === 'function' ? o.d(s) : o.d,
      dis: o.ok ? !o.ok(s) : false
    }));
    const mo = miracleOpt(mir);
    if (mo) list.push(Object.assign(mo, { dis: false }));
    return list;
  }

  // Rejoue la partie d'un joueur jusqu'au chapitre "upto".
  // withPick : applique aussi le choix du chapitre "upto" (après la clôture du vote).
  // W = état de la partie (events, miracles) ; pid = id du joueur (pour les flash infos ciblés)
  function sim(picks, W, upto, withPick, pid) {
    picks = picks || {}; W = W || {};
    const events = W.events || [], mir = W.miracles || {};
    const s = { t: 40000, m: 60, r: 50, f: {}, redr: 0, redrAt: -1, pts: 0, log: [] };
    let rel = [], evNow = [];
    for (let i = 0; i <= upto && i < CH.length; i++) {
      const c = CH[i];
      const a = c.auto ? c.auto(s) : [];
      a.forEach(x => { s.t += x.a; if (x.r) s.r = clamp(s.r + x.r); });
      const ev = events.filter(e => e.ch === i && (!e.targets || e.targets.indexOf(pid) >= 0));
      ev.forEach(e => { s.t += e.a || 0; s.m = clamp(s.m + (e.m || 0)); s.r = clamp(s.r + (e.r || 0)); });
      if (i === upto) { rel = a; evNow = ev; }
      if (i < upto || withPick) {
        const opts = options(c, s, mir[i]);
        const ok = opts.filter(o => !o.dis);
        let o = ok.find(x => x.k === picks[i]);
        const answered = !!o;
        if (!o) o = ok.find(x => x.k === c.def) || ok[ok.length - 1] || opts[opts.length - 1];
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
    const assoc = s.f.associe ? ' TechNord possède désormais 30 % de ton entreprise.' : '';
    if (s.t < 0) return { k: 'liq', t: 'Liquidation judiciaire', sub: `Le compte est à ${fmt(s.t)}. Voltéa avait des clients et des commandes, mais plus assez de trésorerie pour payer ses factures. Une entreprise rentable peut faire faillite.` };
    if (s.m < 35) return { k: 'equipe', t: 'Une entreprise sans équipe', sub: `Il reste ${fmt(s.t)}, mais le moral est à ${s.m}/100. Deux salariés démissionnent en janvier : l'argent économisé sur l'équipe va coûter cher.${assoc}` };
    if (net >= 50000 && s.m >= 60 && s.r >= 60) return { k: 'prospere', t: 'Voltéa prospère', sub: `Trésorerie nette de ${fmt(net)}, une équipe motivée et une bonne réputation. Tu as su investir au bon moment sans te mettre en danger.${assoc}` };
    if (net < 10000) return { k: 'justesse', t: 'Survie de justesse', sub: `Voltéa passe l'année, mais avec ${fmt(net)} de trésorerie nette${dette ? ' une fois le prêt déduit' : ''}. La prochaine crise pourrait être la dernière.${assoc}` };
    return { k: 'tient', t: 'Voltéa tient bon', sub: `Trésorerie nette de ${fmt(net)}${dette ? ' (prêt déduit)' : ''}. L'entreprise est solide, même si certains choix auraient pu rapporter plus.${assoc}` };
  }
  function score(s) {
    const net = s.t - (s.f.pret ? 20000 : 0);
    const choix = s.pts * 10;
    const treso = Math.max(-40, Math.min(80, Math.round(net / 1000)));
    const humain = Math.round(s.m / 2) + Math.round(s.r / 2);
    const penal = s.redr ? 30 : 0;
    return { total: Math.max(0, choix + treso + humain - penal), choix, treso, humain, penal, net };
  }
  function finalOf(picks, W, pid) {
    const r = sim(picks, W, CH.length - 1, true, pid);
    return { s: r.s, end: ending(r.s), sc: score(r.s) };
  }
  function ranking(players, W) {
    return players.map(p => Object.assign({ p }, finalOf(p.picks, W, p.id)))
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
  const COLORS = ['#e5322d', '#1b8cff', '#f2a900', '#7b4fd6', '#0d1620', '#ff5c9d', '#00a0a0', '#8a5a2b'];
  function logoInner(l) {
    l = l || {}; const ic = LOGOS[l.i] || LOGOS[0], col = COLORS[l.c] || COLORS[0];
    const paint = ic.f ? 'fill="#fff" stroke="none"' : 'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    return `<rect width="40" height="40" rx="9" fill="${col}"/><g transform="translate(8 8)"><path d="${ic.d}" ${paint}/></g>`;
  }
  function logo(l, size) {
    return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">${logoInner(l)}</svg>`;
  }

  // ---------- flowchart façon Detroit ----------
  // o = { players:[{id,name,logo,picks}], events, focus: id du joueur à mettre en avant (ou null) }
  function flow(o) {
    const players = o.players || [];
    const fin = players.map(p => ({ p, f: finalOf(p.picks, o.W, p.id) }));
    const N = CH.length;
    const mem = CH.map(() => ({})), ans = CH.map(() => 0), tr = CH.map(() => ({}));
    const endMem = {};
    fin.forEach(({ p, f }) => {
      f.s.log.forEach((l, i) => {
        (mem[i][l.k] = mem[i][l.k] || []).push({ p, answered: l.answered });
        if (l.answered) ans[i]++;
        const nk = i < N - 1 ? f.s.log[i + 1].k : f.end.k;
        tr[i][l.k + '>' + nk] = (tr[i][l.k + '>' + nk] || 0) + 1;
      });
      (endMem[f.end.k] = endMem[f.end.k] || []).push({ p, answered: true });
    });
    const total = fin.length;
    const colW = 262, nodeW = 222, nodeH = 82, gap = 14, top = 76, rows = 5, left = 24;
    const area = rows * (nodeH + gap) - gap;
    const W = left * 2 + (N + 1) * colW - (colW - nodeW), H = top + area + 28;
    const ny = (n, j) => top + (area - (n * (nodeH + gap) - gap)) / 2 + j * (nodeH + gap);
    const cols = CH.map((c, i) => { const ops = allOpts(i, o.W); return ops.map((op, j) => ({ k: op.k, label: op.s, mir: op.miracle, x: left + i * colW, y: ny(ops.length, j), m: mem[i][op.k] || [], base: ans[i] })); });
    cols.push(ENDS.map((e, j) => ({ k: e.k, label: e.s, x: left + N * colW, y: ny(ENDS.length, j), m: endMem[e.k] || [], base: total, end: true })));
    const fp = o.focus ? fin.find(x => x.p.id === o.focus) : null;
    const mine = fp ? [...fp.f.s.log.map(l => l.k), fp.f.end.k] : null;
    let edges = '', meEdges = '';
    for (let i = 0; i < N; i++) {
      cols[i].forEach(a => cols[i + 1].forEach(b => {
        const x1 = a.x + nodeW, y1 = a.y + nodeH / 2, x2 = b.x, y2 = b.y + nodeH / 2, mx = (x1 + x2) / 2;
        const d = `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
        if (mine && mine[i] === a.k && mine[i + 1] === b.k) { meEdges += `<path d="${d}" class="fe glow"/><path d="${d}" class="fe me"/>`; return; }
        const n = tr[i][a.k + '>' + b.k] || 0;
        if (n && total) { const fr = n / total; edges += `<path d="${d}" class="fe on" style="stroke-width:${(1.2 + fr * 7).toFixed(1)};opacity:${(.3 + fr * .6).toFixed(2)}"/>`; }
      }));
    }
    let nodes = '';
    cols.forEach((col, i) => col.forEach(nd => {
      const isMe = mine && mine[i] === nd.k;
      const cnt = nd.end ? nd.m.length : nd.m.filter(x => x.answered).length;
      const pc = nd.base ? Math.round(cnt / nd.base * 100) : 0;
      const empty = nd.m.length === 0;
      const show = nd.m.slice(0, 7);
      const av = show.map((x, j) => `<svg x="${36 + j * 23}" y="52" width="20" height="20" viewBox="0 0 40 40" class="${x.answered ? '' : 'dflt'}${fp && x.p.id === fp.p.id ? ' you' : ''}">${logoInner(x.p.logo)}</svg>`).join('')
        + (nd.m.length > 7 ? `<text class="fm" x="${36 + 7 * 23 + 2}" y="67">+${nd.m.length - 7}</text>` : '');
      const names = nd.m.map(x => x.p.name).join(', ');
      nodes += `<g class="fn${nd.mir ? ' mir' : ''}${isMe ? ' me' : ''}${empty ? ' empty' : ''}${mine && !isMe ? ' dim' : ''}" transform="translate(${nd.x} ${nd.y})">
        <title>${esc(nd.label)} : ${esc(names || 'personne')}</title>
        <rect class="bx" width="${nodeW}" height="${nodeH}" rx="3"/>
        <rect class="dm" x="12" y="15" width="13" height="13" transform="rotate(45 18.5 21.5)"/>
        <text class="fl" x="36" y="26">${esc(nd.label)}</text>
        <text class="fp" x="${nodeW - 12}" y="44" text-anchor="end">${pc} %</text>
        <text class="fc" x="36" y="43">${cnt} ${nd.end ? 'entreprise' : 'vote'}${cnt > 1 ? 's' : ''}</text>${av}</g>`;
    }));
    let heads = '';
    CH.forEach((c, i) => { heads += `<text class="fh" x="${left + i * colW}" y="30"><tspan class="fnum">${String(i + 1).padStart(2, '0')}</tspan> ${esc(c.mois)}</text><text class="fs" x="${left + i * colW}" y="50">${esc(c.titre)}</text>`; });
    heads += `<text class="fh" x="${left + N * colW}" y="30">Fin</text><text class="fs" x="${left + N * colW}" y="50">Comment l'année se termine</text>`;
    return `<svg class="flow" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Flowchart des choix">${heads}${edges}${meEdges}${nodes}</svg>`;
  }

  const api = { CH, PERS, ENDS, LOGOS, COLORS, options, allOpts, miracleOpt, effTxt, sim, ending, score, finalOf, ranking, logo, logoInner, flow, fmt, sg, esc, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.V = api;
})(typeof window !== 'undefined' ? window : null);
