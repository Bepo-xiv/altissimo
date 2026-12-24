// Parcours : chaque leçon est une liste d'étapes interprétées par lesson.js
const info = (title, text, o = {}) => ({ t: 'info', title, text, ...o });
const show = (n, tip) => ({ t: 'show', n, tip });
const press = n => ({ t: 'press', n });
const read = (n, among) => ({ t: 'read', n, among });          // portée → nom
const finger = (n, among) => ({ t: 'finger', n, among });      // doigté → nom
const ear = (n, among) => ({ t: 'ear', n, among });
const play = (n, sec = 2) => ({ t: 'play', n, sec });
const seq = (...n) => ({ t: 'seq', notes: n });
const ask = (q, good, bad, why) => ({ t: 'ask', q, good, bad, why });
const breathe = (i, o, title) => ({ t: 'breathe', i, o, title });
const rhythm = (pat, title) => ({ t: 'rhythm', pat, title });

function note(id, title, n, known, tip, extra = []) {
  const all = [...known, n], prev = known[known.length - 1];
  const steps = [show(n, tip), press(n), read(n, all), play(n)];
  if (prev) steps.push(press(prev), finger(n, all), ear(n, [prev, n]), seq(prev, n, prev, n));
  return { id, title, icon: 'note', n, steps: [...steps, ...extra] };
}
const L = (id, title, icon, steps) => ({ id, title, icon, steps });
const song = id => ({ id: 'song-' + id, icon: 'song', song: id });
const A = ['B4', 'A4', 'G4'], B = [...A, 'C5'], C = [...B, 'F4', 'E4', 'D4'], D = [...C, 'F#4', 'D5', 'E5', 'F5', 'G5'];

export const UNITS = [
  { title: 'Avant la première note', sub: 'Montage, posture, souffle', lessons: [
    L('montage', "Monter l'instrument", 'sax', [
      info('Voici votre saxophone alto', "Faites-le tourner avec le doigt. Le bec et l'anche créent le son, le bocal le conduit, le corps porte les clés et le pavillon le diffuse.", { view: 'entier' }),
      info("L'anche", "Humidifiez l'anche une minute dans la bouche. Posez son côté plat contre l'ouverture du bec, bien centrée : sa pointe arrive juste au ras de celle du bec. Serrez la ligature sans forcer. Une anche de force 2 convient pour débuter.", { view: 'bec' }),
      info('Bec, bocal, corps', "Glissez le bec sur le liège en tournant doucement, avec un peu de graisse à liège. Emboîtez ensuite le bocal sur le corps sans appuyer sur les clés, puis serrez la vis.", { view: 'bec' }),
      ask("Où l'anche doit-elle s'arrêter ?", 'Au ras de la pointe du bec', ['Un centimètre avant la pointe', 'Bien au-delà de la pointe'], "Au ras de la pointe, l'anche vibre librement et ferme bien l'ouverture."),
      ask('Que fait-on après avoir joué ?', "On retire l'anche et on essuie l'intérieur", ["On laisse l'anche sur le bec", 'On range tout de suite, humide'], "L'humidité déforme les anches et abîme les tampons.")
    ]),
    L('posture', 'Tenir le saxophone', 'hand', [
      info('Le cordon porte tout', "Accrochez le cordon à l'anneau, au dos. Réglez-le pour que le bec arrive à votre bouche tête droite : c'est le saxophone qui vient à vous, jamais l'inverse.", { view: 'pouce' }),
      info('Main gauche en haut', "Pouce gauche sur l'appui noir, juste sous la clé d'octave. Index, majeur et annulaire se posent sur les nacres 1, 2 et 3.", { view: 'mains', hints: ['lh1', 'lh2', 'lh3'] }),
      info('Main droite en bas', "Pouce droit sous le crochet. Index, majeur et annulaire se posent sur les nacres 4, 5 et 6. Doigts arrondis, toujours près des touches.", { view: 'mains', hints: ['rh1', 'rh2', 'rh3'] }),
      ask('Quelle main se place en haut ?', 'La main gauche', ['La main droite', "Peu importe"], 'Toujours la gauche, même pour les gauchers : les clés sont prévues ainsi.'),
      { t: 'keys', title: 'Posez les trois doigts de la main gauche', keys: ['lh1', 'lh2', 'lh3'] },
      { t: 'keys', title: 'Posez les trois doigts de la main droite', keys: ['rh1', 'rh2', 'rh3'] }
    ]),
    L('souffle', 'Respirer par le ventre', 'air', [
      info('Le souffle fait le son', "Inspirez par la bouche en laissant le ventre se gonfler, épaules basses. Soufflez ensuite un filet d'air régulier, comme pour faire trembler une flamme sans l'éteindre."),
      breathe(4, 6, 'Trois respirations calmes'), breathe(2, 8, 'Inspirez vite, soufflez longtemps'),
      ask("À l'inspiration, qu'est-ce qui bouge ?", 'Le ventre', ['Les épaules', 'La tête'], "Les épaules restent basses : l'air descend plus bas et vous en avez davantage.")
    ]),
    L('embouchure', 'Le premier son', 'mouth', [
      info("Former l'embouchure", "Recouvrez légèrement les dents du bas avec la lèvre inférieure. Posez les dents du haut sur le bec, à un centimètre de la pointe. Fermez les lèvres tout autour, comme un élastique, sans mordre.", { view: 'bec' }),
      info('Bec et bocal seuls', "Entraînez-vous d'abord sans le corps du saxophone. Soufflez franchement et cherchez un son stable. S'il siffle, desserrez la mâchoire. Si rien ne sort, prenez un peu plus de bec."),
      { t: 'anysound', sec: 3 }, 
      ask('Le son siffle. Que faire en premier ?', 'Desserrer la mâchoire', ['Mordre plus fort', 'Souffler moins'], "Une anche trop pincée ne vibre plus librement : c'est la cause la plus fréquente des couacs.")
    ])
  ] },
  { title: 'Si, la, sol', sub: 'Trois notes, une main', lessons: [
    L('portee', 'Lire la portée', 'staff', [
      info('Cinq lignes', "La musique s'écrit sur cinq lignes et dans leurs interlignes. Plus une note est haute sur la portée, plus elle est aiguë.", { staff: ['G4', 'A4', 'B4'] }),
      info('La clé de sol', "Son enroulement entoure la deuxième ligne en partant du bas : c'est là que se place le sol.", { staff: ['G4'] }),
      { t: 'higher', a: 'G4', b: 'B4' }, { t: 'higher', a: 'B4', b: 'A4' }, read('G4', A)
    ]),
    note('si', 'La note si', 'B4', [], "Un seul doigt : l'index gauche. Votre pouce reste sur son appui."),
    note('la', 'La note la', 'A4', ['B4'], "Gardez l'index et ajoutez le majeur."),
    note('sol', 'La note sol', 'G4', ['B4', 'A4'], "Toute la main gauche est posée : 1, 2, 3.", [seq('B4', 'A4', 'G4', 'A4', 'B4')]),
    L('pulsation', 'Noires et blanches', 'rhythm', [
      info('La pulsation', "La noire dure un temps, la blanche en dure deux, la ronde quatre. Le tempo, c'est la vitesse de la pulsation.", { staff: ['B4'] }),
      rhythm([1, 1, 1, 1], 'Quatre noires'), rhythm([2, 2], 'Deux blanches'), rhythm([1, 1, 2], 'Noire, noire, blanche'),
      ask('Combien de noires dans une blanche ?', '2', ['1', '4'], 'Une blanche dure deux temps.')
    ]),
    song('clair'), song('buns')
  ] },
  { title: 'Do, puis la main droite', sub: 'De ré à do', lessons: [
    L('langue', 'Détacher les notes', 'mouth', [
      info('Dites « tu »', "Pour séparer deux notes, la pointe de la langue touche brièvement l'anche, comme pour prononcer « tu ». L'air, lui, ne s'arrête jamais.", { view: 'bec' }),
      ask("Que fait l'air pendant le détaché ?", 'Il continue sans s’arrêter', ['Il s’arrête à chaque note', 'Il change de force'], 'Seule la langue bouge.'), play('B4', 3), seq('B4', 'B4', 'A4', 'A4', 'G4', 'G4')
    ]),
    note('do', 'La note do', 'C5', A, "Le majeur seul ! Entre si et do, l'index et le majeur s'échangent : bougez-les ensemble.", [seq('B4', 'C5', 'B4', 'C5', 'B4')]),
    note('fa', 'La note fa', 'F4', B, "Main gauche entière, plus l'index droit. Si le son ne sort pas, vérifiez que les nacres 1, 2, 3 sont bien fermées."),
    note('mi', 'La note mi', 'E4', [...B, 'F4'], 'Ajoutez le majeur droit. Soufflez un air chaud et lent.'),
    note('re', 'La note ré', 'D4', [...B, 'F4', 'E4'], 'Les six nacres sont fermées. Gorge ouverte, comme pour bâiller.', [seq('G4', 'F4', 'E4', 'D4')]),
    note('fadiese', 'La note fa♯', 'F#4', C, "Main gauche entière et majeur droit seul : l'index droit reste levé.", [seq('G4', 'F#4', 'E4', 'D4')]),
    song('clair2')
  ] },
  { title: "La clé d'octave", sub: 'Mêmes doigts, une octave plus haut', lessons: [
    L('octave', 'Le pouce gauche', 'hand', [
      info('Une clé, deux registres', "Faites basculer le pouce gauche sur la clé d'octave sans quitter son appui. Le même doigté sonne alors huit notes plus haut.", { view: 'pouce', hints: ['oct'] }),
      { t: 'keys', title: "Appuyez sur la clé d'octave", keys: ['oct'] }, press('G4'), press('G5'), ear('G5', ['G4', 'G5']), play('G5')
    ]),
    note('re2', 'Ré aigu', 'D5', ['G4', 'B4', 'C5'], "Du do au ré, presque tous les doigts se posent d'un coup. Travaillez ce passage très lentement."),
    song('tabac'), song('joie'),
    note('mi2', 'Mi aigu', 'E5', ['C5', 'D5'], "Comme le mi grave, avec l'octave. Ne serrez pas les lèvres."),
    song('jacques'), song('vent'), song('saints'),
    note('fa2', 'Fa aigu', 'F5', ['D5', 'E5'], "Comme le fa grave, avec l'octave."),
    note('la2', 'La aigu', 'A5', ['F5', 'G5'], "Gardez un air rapide : c'est lui qui stabilise l'aigu.", [seq('G5', 'A5', 'G5')])
  ] },
  { title: 'Dièses et bémols', sub: 'Les couleurs entre les notes', lessons: [
    note('sib', 'Si♭ avec le bis', 'Bb4', ['A4', 'C5'], "L'index couvre à la fois la nacre 1 et la petite clé bis, juste en dessous. Deux autres doigtés existent : retrouvez-les dans l'onglet Saxo."),
    note('soldiese', 'Sol♯', 'G#4', ['G4', 'A4'], "Le doigté du sol, plus l'auriculaire gauche sur la clé du haut de sa table."),
    note('dodiese', 'Do♯ à vide', 'C#5', ['B4', 'C5'], "Aucune touche ! Gardez les doigts juste au-dessus des nacres et l'instrument stable avec les pouces."),
    note('mib', 'Mi♭', 'Eb4', ['D4', 'E4'], "Le doigté du ré, plus l'auriculaire droit sur la clé du haut."),
    note('fadiese2', 'Fa♯ aigu', 'F#5', ['E5', 'G5'], "Comme le fa♯ grave, avec l'octave."),
    song('blues')
  ] },
  { title: 'Vers les extrêmes', sub: 'Le grave profond et les clés de paume', lessons: [
    note('do0', 'Do grave', 'C4', ['D4', 'E4'], "Le ré, plus l'auriculaire droit sur la clé du bas. Mâchoire détendue, air ample."),
    song('maman'),
    note('si0', 'Si grave', 'B3', ['C4', 'D4'], "Le do grave, plus la clé de si pour l'auriculaire gauche."),
    note('sib0', 'Si♭ grave', 'Bb3', ['B3', 'C4'], "La note la plus basse de l'alto. Attaquez franchement, sans pincer."),
    note('dod0', 'Do♯ grave', 'C#4', ['C4', 'D4'], "Le do grave, plus la clé de do♯ pour l'auriculaire gauche."),
    note('si2', 'Si aigu', 'B5', ['G5', 'A5'], "Comme le si, avec l'octave."),
    note('do2', 'Do aigu', 'C6', ['A5', 'B5'], "Comme le do, avec l'octave."),
    song('nuit'),
    note('re3', 'Ré de paume', 'D6', ['B5', 'C6'], "Toutes les nacres sont levées. La paume gauche effleure la clé du bas, sans tordre le poignet."),
    note('mib3', 'Mi♭ de paume', 'Eb6', ['C6', 'D6'], 'Gardez la clé de ré et ajoutez celle de mi♭.'),
    note('mi3', 'Mi suraigu', 'E6', ['D6', 'Eb6'], 'Les deux clés de paume, plus la clé latérale du haut à la main droite.'),
    note('fa3', 'Fa suraigu', 'F6', ['D6', 'E6'], "Ajoutez la troisième clé de paume. L'air reste rapide, les lèvres souples.")
  ] }
];
export const ALL = UNITS.flatMap(u => u.lessons);

/** Séance de révision : privilégie les notes les moins sûres. */
export function review(done, strength) {
  const known = [...new Set(ALL.filter(l => done[l.id] && l.n).map(l => l.n))];
  if (known.length < 2) return null;
  const mix = a => [...a].map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const weak = mix(known).sort((a, b) => strength(a) - strength(b)).slice(0, 4), steps = [];
  for (const n of weak) steps.push(press(n), read(n, known), Math.random() < .5 ? finger(n, known) : ear(n, mix(known.filter(k => k !== n)).slice(0, 1).concat(n)));
  steps.push(play(weak[0]), seq(...mix(weak)));
  return { id: 'revision', title: 'Révision du jour', icon: 'note', steps: mix(steps.slice(0, -2)).concat(steps.slice(-2)) };
}
