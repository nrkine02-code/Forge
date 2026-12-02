/* FORGE — données : exercices, sports, matériel, modèles de séances */
'use strict';

const MUSCLES = {
  pecs: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps',
  abdos: 'Abdos / gainage', quadriceps: 'Quadriceps', ischios: 'Ischio-jambiers',
  fessiers: 'Fessiers', mollets: 'Mollets', cardio: 'Cardio / corps entier'
};

const EQUIP = [
  { id: 'salle', name: 'Salle complète', sub: 'machines et poulies', icon: 'gym' },
  { id: 'barre', name: 'Barre + disques', sub: 'barre olympique', icon: 'barbell' },
  { id: 'halteres', name: 'Haltères', sub: '', icon: 'dumbbell' },
  { id: 'kb', name: 'Kettlebell', sub: '', icon: 'kettlebell' },
  { id: 'elastique', name: 'Élastiques', sub: 'bandes de résistance', icon: 'band' },
  { id: 'traction', name: 'Barre de traction', sub: 'et barres à dips', icon: 'pullbar' },
  { id: 'banc', name: 'Banc', sub: 'plat ou inclinable', icon: 'bench' },
  { id: 'pdc', name: 'Poids du corps', sub: 'toujours disponible', icon: 'body', always: true }
];

const GOALS = [
  { id: 'force', name: 'Force', sub: 'Soulever plus lourd', icon: 'barbell',
    desc: '1 à 6 répétitions lourdes, longs repos (3-5 min), RPE 8-10.' },
  { id: 'hyper', name: 'Hypertrophie', sub: 'Prendre du muscle', icon: 'arm',
    desc: '6 à 15 répétitions, 10-20 séries par muscle et par semaine.' },
  { id: 'resist', name: 'Résistance musculaire', sub: 'Tenir l’effort intense', icon: 'flame',
    desc: 'Supersets de 12 à 20 répétitions, repos courts, finisher.' },
  { id: 'endu', name: 'Endurance musculaire', sub: 'Répéter longtemps', icon: 'repeat',
    desc: 'Circuits de 20 à 50 répétitions ou 30-45 s, peu de repos.' }
];

/* Tableau UKSCA (Manuel ultime de musculation) */
const LEVELS = [
  { id: 1, name: 'Débutant', sub: 'Moins de 6 mois', desc: '50-70 % 1RM · 1-2 × 8-12 · 6-10 exercices · 48-72 h de récupération' },
  { id: 2, name: 'Intermédiaire', sub: '6 mois à 2 ans', desc: '60-80 % 1RM · 2-3 × 6-12 · 4-8 exercices · 48-72 h' },
  { id: 3, name: 'Expérimenté', sub: '2 à 4 ans', desc: '70-90 % 1RM · 2-4 × 4-8 · 3-6 exercices · 48-72 h' },
  { id: 4, name: 'Avancé', sub: 'Plus de 4 ans', desc: '85-100 % 1RM · 2-5 × 2-5 · 2-6 exercices · 72-96 h' }
];

/* Sports : priorités, prévention (Delavier), plyométrie, sport d'endurance (entraînement concurrent) */
const SPORTS = [
  { id: 'aucun', name: 'Aucun', sub: 'Musculation seule', icon: 'none' },
  { id: 'foot', name: 'Football', sub: '', icon: 'ball', emph: 'bas', prev: ['genoux', 'ischios'], plyo: true,
    note: 'Cuisses en priorité, ischios protégés par le travail en négatif.' },
  { id: 'course', name: 'Course à pied', sub: 'sprint ou fond', icon: 'shoe', emph: 'bas', prev: ['ischios', 'genoux'], plyo: true, endurance: true,
    note: 'Renforcer cuisses et mollets, protéger ischios et genoux.' },
  { id: 'velo', name: 'Cyclisme', sub: '', icon: 'bike', emph: 'bas', prev: ['genoux', 'lombaires'], endurance: true,
    note: 'Quadriceps prioritaires, bas du dos gainé.' },
  { id: 'combat', name: 'Sports de combat', sub: 'boxe, MMA, judo…', icon: 'glove', emph: 'full', prev: ['cervicales', 'epaules'], plyo: true, rot: true,
    note: 'Force-vitesse, rotation du buste, cou et épaules protégés.' },
  { id: 'rugby', name: 'Rugby', sub: '', icon: 'oval', emph: 'full', prev: ['cervicales', 'epaules'], plyo: true,
    note: 'Force globale, cou renforcé contre les contacts.' },
  { id: 'raquette', name: 'Sports de raquette', sub: 'tennis, padel…', icon: 'racket', emph: 'full', prev: ['epaules', 'hanches'], rot: true, plyo: true,
    note: 'Rotation du buste, épaule stabilisée.' },
  { id: 'natation', name: 'Natation', sub: '', icon: 'waves', emph: 'haut', prev: ['epaules'], endurance: true,
    note: 'Dos et épaules prioritaires, coiffe des rotateurs protégée.' },
  { id: 'ski', name: 'Ski', sub: 'alpin ou fond', icon: 'mountain', emph: 'bas', prev: ['genoux', 'hanches'], endurance: true,
    note: 'Cuisses en tension continue, genoux protégés.' },
  { id: 'collectif', name: 'Basket, hand, volley', sub: '', icon: 'basket', emph: 'full', prev: ['genoux', 'epaules'], plyo: true,
    note: 'Détente verticale, épaules et genoux protégés.' },
  { id: 'autre', name: 'Autre sport', sub: '', icon: 'dots', emph: 'full', prev: ['lombaires'] }
];

/* Circuits de prévention (d'après Delavier, adaptés) */
const PREVENTION = {
  epaules: { name: 'Prévention épaules', when: 'début', dose: '3 tours de 15-25 répétitions, sans repos',
    items: [['face_pull_elast', '20'], ['rot_ext', '15 par bras'], ['oiseau', '15 léger']] },
  lombaires: { name: 'Prévention lombaires', when: 'fin', dose: '2-3 tours, repos minimal',
    items: [['planche', '30 s'], ['planche_cote', '20 s par côté'], ['superman', '15'], ['releve_sol', '15']] },
  cervicales: { name: 'Prévention cervicales', when: 'fin', dose: '2-3 tours',
    items: [['shrug', '12'], [null, 'Isométrie du cou avant / arrière / côtés : 4 × 15 s (main contre la tête)']] },
  genoux: { name: 'Prévention genoux', when: 'début', dose: '2 tours de 15-20 répétitions',
    items: [['pont', '15'], ['leg_curl_any', '15'], ['mollets_debout', '20']] },
  ischios: { name: 'Prévention ischios (négatifs)', when: 'fin', dose: '3 séries, descente sur 4-5 s',
    items: [['nordic', '3-5 négatives'], ['rdl_1j', '10 par jambe, descente lente']] },
  hanches: { name: 'Prévention hanches', when: 'début', dose: '2 tours, 30 s d’étirement entre les exercices',
    items: [[null, 'Adduction isométrique (ballon entre les genoux) : 3 × 30 s'], ['fentes_pdc', '10 par jambe']] }
};

/*
 Exercices.  p = pattern (emplacement dans une séance), k = poly/iso, t = tension E (étirement) / C (contraction) / M (mixte)
 eq = matériel requis (« a|b » = l'un ou l'autre), a = animation, d = matériel dessiné, l = niveau min, tm = exercice chronométré
*/
const EX_RAW = [
  // PECTORAUX
  ['dc_barre', 'Développé couché barre', 'pecs', 'triceps,epaules', 'hpush', 'poly', 'M', 'barre,banc', 'bench', 'bb', 1, 'Omoplates serrées et basses|Barre descendue au bas des pectoraux|Pieds bien ancrés au sol'],
  ['dc_halt', 'Développé couché haltères', 'pecs', 'triceps,epaules', 'hpush', 'poly', 'E', 'halteres,banc', 'bench', 'db', 1, 'Descends les haltères jusqu’à l’étirement des pecs|Coudes à 45° du buste|Remonte en rapprochant les haltères'],
  ['dc_incl_barre', 'Développé incliné barre', 'pecs', 'epaules,triceps', 'hpush', 'poly', 'M', 'barre,banc', 'incline', 'bb', 1, 'Banc à 30-45°|Barre vers le haut des pectoraux|Garde les omoplates serrées'],
  ['dc_incl_halt', 'Développé incliné haltères', 'pecs', 'epaules,triceps', 'hpush', 'poly', 'E', 'halteres,banc', 'incline', 'db', 1, 'Banc à 30°|Grande amplitude en bas|Ne verrouille pas les coudes en haut'],
  ['chest_press', 'Développé machine (chest press)', 'pecs', 'triceps', 'hpush', 'poly', 'C', 'salle', 'bench', 'db', 1, 'Poignées à hauteur du milieu des pecs|Pousse sans décoller le dos|Contracte 1 s en fin de poussée'],
  ['pompes', 'Pompes', 'pecs', 'triceps,abdos', 'hpush', 'poly', 'M', '', 'pushup', null, 1, 'Corps gainé de la tête aux pieds|Mains un peu plus larges que les épaules|Poitrine jusqu’au sol'],
  ['pompes_dec', 'Pompes pieds surélevés', 'pecs', 'epaules,triceps', 'hpush', 'poly', 'M', 'banc', 'pushup', null, 2, 'Pieds sur le banc|Gainage strict|Descente contrôlée en 2-3 s'],
  ['dips', 'Dips', 'pecs', 'triceps,epaules', 'hpush', 'poly', 'E', 'traction', 'dip', null, 2, 'Buste penché en avant pour les pecs|Descends jusqu’à 90° aux coudes|Épaules basses'],
  ['ecarte_halt', 'Écarté couché haltères', 'pecs', '', 'chestiso', 'iso', 'E', 'halteres,banc', 'fly', 'db', 1, 'Bras légèrement fléchis, angle figé|Ouvre jusqu’à l’étirement|Remonte en arc de cercle'],
  ['crossover', 'Écarté poulie vis-à-vis', 'pecs', '', 'chestiso', 'iso', 'C', 'salle', 'crossover', 'h', 1, 'Buste légèrement penché|Ramène les mains devant le bas des pecs|Serre 1 s en fin de mouvement'],
  ['pec_deck', 'Pec deck (butterfly)', 'pecs', '', 'chestiso', 'iso', 'C', 'salle', 'crossover', null, 1, 'Dos plaqué au dossier|Coudes à hauteur d’épaules|Contraction maximale bras serrés'],
  ['crossover_elast', 'Écarté à l’élastique', 'pecs', '', 'chestiso', 'iso', 'C', 'elastique', 'crossover', 'h', 1, 'Élastique fixé derrière toi|Bras légèrement fléchis|Serre les mains devant toi'],

  // DOS
  ['tractions', 'Tractions pronation', 'dos', 'biceps', 'vpull', 'poly', 'E', 'traction', 'pullup', null, 2, 'Pars bras tendus|Tire les coudes vers les hanches|Menton au-dessus de la barre'],
  ['chinup', 'Tractions supination', 'dos', 'biceps', 'vpull', 'poly', 'E', 'traction', 'pullup', null, 2, 'Mains face à toi, largeur d’épaules|Poitrine vers la barre|Descente contrôlée'],
  ['tirage_vert', 'Tirage vertical poulie haute', 'dos', 'biceps', 'vpull', 'poly', 'M', 'salle', 'pulldown', 'h', 1, 'Buste légèrement incliné en arrière|Barre vers le haut de la poitrine|Coudes vers le bas et l’arrière'],
  ['tirage_vert_elast', 'Tirage vertical à l’élastique', 'dos', 'biceps', 'vpull', 'poly', 'M', 'elastique', 'pulldown', 'h', 1, 'Élastique fixé en hauteur|Tire les coudes vers les côtes|Contrôle la remontée'],
  ['rowing_barre', 'Rowing barre buste penché', 'dos', 'biceps,epaules', 'hpull', 'poly', 'M', 'barre', 'row', 'bb', 2, 'Dos plat, buste à 45° ou plus|Barre vers le nombril|Serre les omoplates en haut'],
  ['rowing_halt', 'Rowing haltère un bras', 'dos', 'biceps', 'hpull', 'poly', 'E', 'halteres', 'row', 'db', 1, 'Main et genou en appui sur un banc|Tire le coude vers la hanche|Étire bien en bas'],
  ['tirage_horiz', 'Tirage horizontal poulie basse', 'dos', 'biceps', 'hpull', 'poly', 'C', 'salle', 'seatedrow', 'h', 1, 'Buste droit, poitrine sortie|Poignée vers le bas du ventre|Omoplates serrées 1 s'],
  ['rowing_elast', 'Rowing à l’élastique', 'dos', 'biceps', 'hpull', 'poly', 'C', 'elastique', 'seatedrow', 'h', 1, 'Assis jambes tendues, élastique aux pieds|Tire vers le nombril|Serre les omoplates'],
  ['rowing_inverse', 'Rowing inversé (australien)', 'dos', 'biceps', 'hpull', 'poly', 'C', 'traction', 'invrow', null, 1, 'Corps gainé sous la barre|Poitrine vers la barre|Plus les pieds avancent, plus c’est dur'],
  ['rowing_kb', 'Rowing kettlebell', 'dos', 'biceps', 'hpull', 'poly', 'M', 'kb', 'row', 'kb', 1, 'Buste penché, dos plat|Coude le long du corps|Contrôle la descente'],
  ['rowing_table', 'Rowing sous une table', 'dos', 'biceps', 'hpull', 'poly', 'C', '', 'invrow', null, 1, 'Allongé sous une table solide|Tire la poitrine vers le bord|Corps gainé, talons au sol'],
  ['pullover', 'Pull-over haltère', 'dos', 'pecs', 'vpull', 'iso', 'E', 'halteres,banc', 'pullover', 'db', 2, 'Bras presque tendus|Descends derrière la tête jusqu’à l’étirement|Remonte au-dessus de la poitrine'],
  ['sdt', 'Soulevé de terre', 'dos', 'ischios,fessiers', 'hinge', 'poly', 'M', 'barre', 'deadlift', 'bb', 2, 'Barre contre les tibias|Dos plat, poitrine sortie|Pousse le sol puis verrouille les hanches'],
  ['shrug', 'Shrugs (haussements d’épaules)', 'dos', 'epaules', 'shrug', 'iso', 'C', 'halteres|barre|kb', 'shrug', 'db', 1, 'Bras tendus|Monte les épaules vers les oreilles|Tiens 1 s en haut'],
  ['superman', 'Superman au sol', 'dos', 'fessiers', 'lowback', 'iso', 'C', '', 'superman', null, 1, 'Allongé sur le ventre|Décolle bras et jambes|Tiens 2 s en haut'],

  // ÉPAULES
  ['dev_mil', 'Développé militaire debout', 'epaules', 'triceps', 'vpush', 'poly', 'M', 'barre', 'ohp', 'bb', 2, 'Fessiers et abdos serrés|Barre devant le visage puis au-dessus de la tête|Tête passe sous la barre en haut'],
  ['dev_halt', 'Développé épaules haltères', 'epaules', 'triceps', 'vpush', 'poly', 'E', 'halteres', 'ohp', 'db', 1, 'Assis dos calé ou debout gainé|Haltères à hauteur d’oreilles|Pousse au-dessus de la tête'],
  ['dev_machine', 'Presse épaules machine', 'epaules', 'triceps', 'vpush', 'poly', 'C', 'salle', 'ohp', 'h', 1, 'Dos plaqué|Poignées à hauteur d’épaules|Pousse sans cambrer'],
  ['dev_kb', 'Développé kettlebell un bras', 'epaules', 'triceps,abdos', 'vpush', 'poly', 'M', 'kb', 'ohp', 'kb', 1, 'Kettlebell en position rack|Gainage serré|Bras verrouillé au-dessus de la tête'],
  ['dev_elast', 'Développé épaules élastique', 'epaules', 'triceps', 'vpush', 'poly', 'C', 'elastique', 'ohp', 'h', 1, 'Élastique sous les pieds|Pousse au-dessus de la tête|Contrôle la descente'],
  ['pike', 'Pompes piquées (pike)', 'epaules', 'triceps', 'vpush', 'poly', 'M', '', 'pike', null, 2, 'Hanches hautes, corps en V|Tête vers le sol entre les mains|Pousse pour remonter'],
  ['elev_lat', 'Élévations latérales haltères', 'epaules', '', 'lat', 'iso', 'C', 'halteres', 'latraise', 'db', 1, 'Coudes légèrement fléchis|Monte jusqu’à l’horizontale|Descente lente'],
  ['elev_lat_poulie', 'Élévations latérales poulie', 'epaules', '', 'lat', 'iso', 'E', 'salle', 'latraise', 'h', 1, 'Poulie basse, câble devant ou derrière|Tension continue|Pas d’élan'],
  ['elev_lat_elast', 'Élévations latérales élastique', 'epaules', '', 'lat', 'iso', 'C', 'elastique', 'latraise', 'h', 1, 'Élastique sous le pied|Monte jusqu’à l’horizontale|Tiens 1 s en haut'],
  ['oiseau', 'Oiseau (buste penché)', 'epaules', 'dos', 'reardelt', 'iso', 'C', 'halteres', 'reversefly', 'db', 1, 'Buste penché, dos plat|Ouvre les bras sur les côtés|Serre l’arrière des épaules'],
  ['face_pull', 'Face pull poulie', 'epaules', 'dos', 'reardelt', 'iso', 'C', 'salle', 'facepull', 'h', 1, 'Corde à hauteur du visage|Tire vers le front, coudes hauts|Rotation externe en fin de mouvement'],
  ['face_pull_elast', 'Face pull élastique', 'epaules', 'dos', 'reardelt', 'iso', 'C', 'elastique', 'facepull', 'h', 1, 'Élastique à hauteur du visage|Coudes hauts|Pouces vers l’arrière en fin de tirage'],
  ['rot_ext', 'Rotation externe à l’élastique', 'epaules', '', 'reardelt', 'iso', 'C', 'elastique', 'facepull', 'h', 1, 'Coude collé au corps, à 90°|Tourne l’avant-bras vers l’extérieur|Lent et contrôlé'],
  ['elev_front', 'Élévations frontales', 'epaules', '', 'lat', 'iso', 'C', 'halteres|kb', 'frontraise', 'db', 1, 'Bras presque tendus|Monte jusqu’à hauteur des yeux|Sans balancer le buste'],

  // BICEPS
  ['curl_barre', 'Curl barre', 'biceps', '', 'bic', 'iso', 'M', 'barre', 'curl', 'bb', 1, 'Coudes fixes le long du corps|Monte sans élan|Descente en 2-3 s'],
  ['curl_halt', 'Curl haltères', 'biceps', '', 'bic', 'iso', 'M', 'halteres', 'curl', 'db', 1, 'Supination en montant|Coudes fixes|Contracte en haut'],
  ['curl_marteau', 'Curl marteau', 'biceps', '', 'bic', 'iso', 'M', 'halteres', 'curl', 'db', 1, 'Prise neutre (pouces en haut)|Coudes fixes|Descente contrôlée'],
  ['curl_incl', 'Curl incliné haltères', 'biceps', '', 'bic', 'iso', 'E', 'halteres,banc', 'curl', 'db', 2, 'Banc à 45-60°|Bras pendants derrière le buste|Grand étirement en bas'],
  ['curl_pupitre', 'Curl pupitre (Larry Scott)', 'biceps', '', 'bic', 'iso', 'C', 'salle', 'curl', 'bb', 1, 'Bras calés sur le pupitre|Ne tends pas complètement en bas|Serre fort en haut'],
  ['curl_poulie', 'Curl poulie basse', 'biceps', '', 'bic', 'iso', 'C', 'salle', 'curl', 'h', 1, 'Tension continue|Coudes fixes|Contraction 1 s en haut'],
  ['curl_elast', 'Curl élastique', 'biceps', '', 'bic', 'iso', 'C', 'elastique', 'curl', 'h', 1, 'Élastique sous les pieds|Coudes fixes|Contracte en haut'],
  ['curl_kb', 'Curl kettlebell', 'biceps', '', 'bic', 'iso', 'M', 'kb', 'curl', 'kb', 1, 'Tiens la poignée|Coudes fixes|Descente lente'],

  // TRICEPS
  ['barre_front', 'Barre au front', 'triceps', '', 'tri', 'iso', 'E', 'barre,banc', 'skullcrusher', 'bb', 2, 'Coudes fixes pointés vers le plafond|Descends derrière le front|Tends sans verrouiller'],
  ['ext_nuque', 'Extension nuque haltère', 'triceps', '', 'tri', 'iso', 'E', 'halteres|kb', 'ohtri', 'db', 1, 'Coudes près de la tête|Descends derrière la nuque|Grand étirement'],
  ['pushdown', 'Extensions poulie haute', 'triceps', '', 'tri', 'iso', 'C', 'salle', 'pushdown', 'h', 1, 'Coudes collés au corps|Tends complètement|Contracte 1 s en bas'],
  ['pushdown_elast', 'Extensions élastique', 'triceps', '', 'tri', 'iso', 'C', 'elastique', 'pushdown', 'h', 1, 'Élastique fixé en hauteur|Coudes fixes|Tends complètement'],
  ['dips_banc', 'Dips entre deux bancs', 'triceps', 'pecs', 'tri', 'poly', 'E', 'banc', 'dip', null, 1, 'Mains au bord du banc|Descends à 90° aux coudes|Pousse sur les paumes'],
  ['dc_serre', 'Développé couché prise serrée', 'triceps', 'pecs', 'tri', 'poly', 'M', 'barre,banc', 'bench', 'bb', 2, 'Mains largeur d’épaules|Coudes près du corps|Barre au bas des pecs'],
  ['pompes_diam', 'Pompes mains serrées', 'triceps', 'pecs', 'tri', 'poly', 'M', '', 'pushup', null, 1, 'Mains rapprochées sous la poitrine|Coudes le long du corps|Gainage strict'],
  ['kickback', 'Kickback haltère', 'triceps', '', 'tri', 'iso', 'C', 'halteres', 'kickback', 'db', 1, 'Buste penché, bras collé au corps|Tends l’avant-bras vers l’arrière|Tiens 1 s'],

  // QUADRICEPS
  ['squat', 'Squat barre', 'quadriceps', 'fessiers,abdos', 'squat', 'poly', 'M', 'barre', 'squat', 'bb', 1, 'Barre sur les trapèzes|Genoux dans l’axe des pieds|Descends au moins à la parallèle'],
  ['front_squat', 'Front squat', 'quadriceps', 'fessiers,abdos', 'squat', 'poly', 'M', 'barre', 'frontsquat', 'bb', 3, 'Barre sur l’avant des épaules|Coudes hauts|Buste vertical'],
  ['goblet', 'Goblet squat', 'quadriceps', 'fessiers', 'squat', 'poly', 'M', 'halteres|kb', 'frontsquat', 'kb', 1, 'Charge contre la poitrine|Coudes entre les genoux en bas|Talons au sol'],
  ['squat_pdc', 'Squat au poids du corps', 'quadriceps', 'fessiers', 'squat', 'poly', 'M', '', 'squat', null, 1, 'Bras devant pour l’équilibre|Talons au sol|Descends en 2-3 s'],
  ['presse', 'Presse à cuisses', 'quadriceps', 'fessiers', 'squat', 'poly', 'M', 'salle', 'legpress', null, 1, 'Bas du dos plaqué|Descends jusqu’à 90° aux genoux|Ne verrouille pas les genoux'],
  ['hack', 'Hack squat', 'quadriceps', 'fessiers', 'squat', 'poly', 'E', 'salle', 'squat', null, 2, 'Dos contre le dossier|Pieds au milieu du plateau|Grande amplitude'],
  ['fentes', 'Fentes avant haltères', 'quadriceps', 'fessiers', 'lunge', 'poly', 'E', 'halteres|kb', 'lunge', 'db', 1, 'Grand pas en avant|Genou arrière proche du sol|Buste droit'],
  ['fentes_pdc', 'Fentes alternées', 'quadriceps', 'fessiers', 'lunge', 'poly', 'E', '', 'lunge', null, 1, 'Grand pas|Genou avant au-dessus de la cheville|Pousse sur le talon avant'],
  ['bulgare', 'Squat bulgare', 'quadriceps', 'fessiers', 'lunge', 'poly', 'E', 'banc', 'lunge', 'db', 2, 'Pied arrière sur le banc|Descends verticalement|Genou avant stable'],
  ['step_up', 'Montées sur banc', 'quadriceps', 'fessiers', 'lunge', 'poly', 'C', 'banc', 'lunge', 'db', 1, 'Tout le pied sur le banc|Pousse avec la jambe du haut|Redescends lentement'],
  ['leg_ext', 'Leg extension', 'quadriceps', '', 'quadiso', 'iso', 'C', 'salle', 'legext', null, 1, 'Dos calé|Tends complètement|Serre 1 s en haut'],
  ['chaise', 'Chaise contre un mur', 'quadriceps', 'fessiers', 'quadiso', 'iso', 'M', '', 'wallsit', null, 1, 'Dos plaqué au mur|Cuisses parallèles au sol|Respire calmement', 'tm'],
  ['sissy', 'Sissy squat', 'quadriceps', '', 'quadiso', 'iso', 'E', '', 'squat', null, 3, 'Sur la pointe des pieds|Genoux vers l’avant, buste en arrière|Tiens-toi à un support'],

  // ISCHIOS / FESSIERS
  ['rdl', 'Soulevé de terre roumain', 'ischios', 'fessiers,dos', 'hinge', 'poly', 'E', 'barre', 'rdl', 'bb', 1, 'Jambes presque tendues|Hanches vers l’arrière, dos plat|Descends jusqu’à l’étirement des ischios'],
  ['rdl_halt', 'Soulevé de terre roumain haltères', 'ischios', 'fessiers', 'hinge', 'poly', 'E', 'halteres|kb', 'rdl', 'db', 1, 'Haltères le long des cuisses|Hanches vers l’arrière|Dos plat'],
  ['rdl_1j', 'Soulevé de terre une jambe', 'ischios', 'fessiers', 'hinge', 'poly', 'E', '', 'rdl', null, 2, 'Jambe libre tendue vers l’arrière|Bassin de face|Descente lente'],
  ['good_morning', 'Good morning', 'ischios', 'dos,fessiers', 'hinge', 'poly', 'E', 'barre', 'rdl', 'bb', 3, 'Barre sur les trapèzes|Genoux légèrement fléchis|Buste jusqu’à l’horizontale'],
  ['leg_curl', 'Leg curl allongé', 'ischios', '', 'hamiso', 'iso', 'C', 'salle', 'legcurl', null, 1, 'Bassin plaqué|Talons vers les fessiers|Descente en 3 s'],
  ['leg_curl_assis', 'Leg curl assis', 'ischios', '', 'hamiso', 'iso', 'E', 'salle', 'legext', null, 1, 'Buste penché en avant pour étirer|Fléchis complètement|Contrôle le retour'],
  ['leg_curl_elast', 'Leg curl élastique', 'ischios', '', 'hamiso', 'iso', 'C', 'elastique', 'legcurl', null, 1, 'Allongé sur le ventre, élastique aux chevilles|Talon vers les fessiers|Retour lent'],
  ['nordic', 'Nordic curl (négatif)', 'ischios', '', 'hamiso', 'iso', 'E', '', 'nordic', null, 2, 'Chevilles bloquées|Descends le plus lentement possible|Corps droit des genoux à la tête'],
  ['hip_thrust', 'Hip thrust barre', 'fessiers', 'ischios', 'glute', 'poly', 'C', 'barre,banc', 'hipthrust', 'bb', 1, 'Haut du dos sur le banc|Pousse les hanches vers le plafond|Serre les fessiers 1 s'],
  ['hip_thrust_halt', 'Hip thrust haltère', 'fessiers', 'ischios', 'glute', 'poly', 'C', 'halteres,banc', 'hipthrust', 'db', 1, 'Haltère sur les hanches|Menton rentré|Serre en haut'],
  ['pont', 'Pont fessier au sol', 'fessiers', 'ischios', 'glute', 'iso', 'C', '', 'bridge', null, 1, 'Pieds proches des fessiers|Monte le bassin|Serre 2 s en haut'],
  ['kb_swing', 'Kettlebell swing', 'fessiers', 'ischios,dos', 'hinge', 'poly', 'M', 'kb', 'swing', 'kb', 1, 'Mouvement de hanches, pas de squat|Claque les fessiers en haut|Bras relâchés'],


  // GAINAGE PROFOND (transverse, multifides, anti-rotation)
  ['dead_bug', 'Dead bug', 'abdos', '', 'deepcore', 'iso', 'C', '', 'deadbug', null, 1, 'Bas du dos plaqué au sol en permanence|Tends bras et jambe opposés lentement|Expire en allongeant'],
  ['bird_dog', 'Bird dog', 'abdos', 'dos,fessiers', 'deepcore', 'iso', 'C', '', 'birddog', null, 1, 'À quatre pattes, dos plat|Tends bras et jambe opposés|Bassin immobile, tiens 2 s'],
  ['hollow', 'Hollow hold (gainage creux)', 'abdos', '', 'deepcore', 'iso', 'M', '', 'hollow', null, 2, 'Bas du dos collé au sol|Épaules et jambes décollées|Plus les bras sont loin, plus c\u2019est dur', 'tm'],
  ['pallof', 'Pallof press (anti-rotation)', 'abdos', '', 'deepcore', 'iso', 'C', 'salle|elastique', 'pallof', 'h', 1, 'Câble ou élastique sur le côté|Pousse les mains devant la poitrine|Résiste à la rotation, tiens 2 s'],
  // FESSIERS (moyen fessier, extension de hanche)
  ['abduction_machine', 'Abduction machine', 'fessiers', '', 'abduct', 'iso', 'C', 'salle', 'abduction', null, 1, 'Buste légèrement penché en avant|Écarte les genoux au maximum|Retour lent'],
  ['abduction_elast', 'Abductions debout élastique', 'fessiers', '', 'abduct', 'iso', 'C', 'elastique', 'abduction', null, 1, 'Élastique autour des chevilles|Écarte la jambe sur le côté sans pencher le buste|Contrôle le retour'],
  ['abduction_pdc', 'Abductions allongée sur le côté', 'fessiers', '', 'abduct', 'iso', 'C', '', 'abduction', null, 1, 'Allongée sur le côté, jambes tendues|Monte la jambe du dessus, pointe vers l\u2019avant|Descente lente'],
  ['kickback_poulie', 'Extension de hanche à la poulie', 'fessiers', 'ischios', 'glute', 'iso', 'C', 'salle', 'kickleg', 'h', 1, 'Sangle à la cheville|Pousse la jambe vers l\u2019arrière sans cambrer|Serre le fessier 1 s'],
  ['kickback_4p', 'Kickback fessier à quatre pattes', 'fessiers', 'ischios', 'glute', 'iso', 'C', '', 'donkey', null, 1, 'À quatre pattes, genou fléchi à 90°|Pousse le talon vers le plafond|Bassin stable'],
  ['pont_1j', 'Pont fessier une jambe', 'fessiers', 'ischios', 'glute', 'iso', 'C', '', 'bridge', null, 1, 'Une jambe tendue en l\u2019air|Pousse dans le talon au sol|Bassin bien horizontal'],
  ['sumo_squat', 'Squat sumo haltère', 'fessiers', 'quadriceps', 'squat', 'poly', 'E', 'halteres|kb', 'frontsquat', 'kb', 1, 'Pieds larges, pointes vers l\u2019extérieur|Genoux dans l\u2019axe des pieds|Descends bas, dos droit'],

  // MOLLETS
  ['mollets_debout', 'Extensions mollets debout', 'mollets', '', 'calf', 'iso', 'E', '', 'calf', null, 1, 'Pointe des pieds sur une marche|Descends talons bas|Monte au maximum, tiens 1 s'],
  ['mollets_presse', 'Mollets à la presse', 'mollets', '', 'calf', 'iso', 'E', 'salle', 'calf', null, 1, 'Pointes de pied au bas du plateau|Grande amplitude|Pause en bas'],

  // ABDOS / GAINAGE
  ['crunch', 'Crunch', 'abdos', '', 'core', 'iso', 'C', '', 'crunch', null, 1, 'Enroule le buste|Bas du dos au sol|Souffle en montant'],
  ['situp', 'Sit-ups', 'abdos', '', 'core', 'iso', 'M', '', 'situp', null, 1, 'Pieds calés|Monte jusqu’à la verticale|Descente contrôlée'],
  ['releve_jambes', 'Relevés de jambes suspendu', 'abdos', '', 'core', 'iso', 'C', 'traction', 'legraise', null, 2, 'Pas de balancier|Monte les jambes à l’horizontale|Enroule le bassin'],
  ['releve_sol', 'Relevés de jambes au sol', 'abdos', '', 'core', 'iso', 'C', '', 'lyinglegraise', null, 1, 'Mains sous les fessiers|Jambes jusqu’à la verticale|Bas du dos plaqué'],
  ['planche', 'Planche (gainage)', 'abdos', 'epaules', 'deepcore', 'iso', 'M', '', 'plank', null, 1, 'Coudes sous les épaules|Corps aligné|Serre abdos et fessiers', 'tm'],
  ['planche_cote', 'Gainage latéral', 'abdos', '', 'corerot', 'iso', 'M', '', 'plank', null, 1, 'Coude sous l’épaule|Bassin haut|Corps aligné', 'tm'],
  ['russian', 'Russian twist', 'abdos', '', 'corerot', 'iso', 'C', '', 'twist', 'db', 1, 'Buste incliné, dos droit|Tourne les épaules de chaque côté|Pieds au sol si besoin'],
  ['woodchop', 'Rotations buste (bûcheron)', 'abdos', 'epaules', 'corerot', 'iso', 'C', 'salle|elastique', 'woodchop', 'h', 1, 'Bras tendus|Tourne depuis le buste|Hanches stables'],
  ['mountain', 'Mountain climbers', 'abdos', 'cardio', 'cardio', 'iso', 'M', '', 'mountain', null, 1, 'Position de pompe|Genoux vers la poitrine en alternance|Bassin bas', 'tm'],

  // CARDIO / PLYO
  ['burpees', 'Burpees', 'cardio', 'pecs,quadriceps', 'cardio', 'poly', 'M', '', 'burpee', null, 1, 'Mains au sol, pieds en arrière|Pompe puis retour|Saute bras en l’air', 'tm'],
  ['jumping_jack', 'Jumping jacks', 'cardio', '', 'cardio', 'poly', 'M', '', 'jj', null, 1, 'Saute en écartant bras et jambes|Atterris sur l’avant du pied|Rythme régulier', 'tm'],
  ['montees_genoux', 'Montées de genoux', 'cardio', 'quadriceps', 'cardio', 'poly', 'M', '', 'highknees', null, 1, 'Genoux à hauteur de hanches|Bras actifs|Reste sur l’avant du pied', 'tm'],
  ['corde', 'Corde à sauter', 'cardio', 'mollets', 'cardio', 'poly', 'M', '', 'hop', null, 1, 'Petits sauts|Poignets qui tournent|Gainage', 'tm'],
  ['shadow', 'Shadow boxing', 'cardio', 'epaules', 'cardio', 'poly', 'M', '', 'shadow', null, 1, 'Garde haute|Enchaîne directs et crochets|Reste mobile', 'tm'],
  ['rameur', 'Rameur', 'cardio', 'dos,quadriceps', 'cardio', 'poly', 'M', 'salle', 'rower', null, 1, 'Jambes, buste, bras dans cet ordre|Retour dans l’ordre inverse|Dos droit', 'tm'],
  ['jump_squat', 'Squats sautés', 'quadriceps', 'fessiers', 'plyo', 'poly', 'M', '', 'jumpsquat', null, 1, 'Descends à mi-hauteur|Explose vers le haut|Réception amortie'],
  ['box_jump', 'Box jump', 'quadriceps', 'fessiers', 'plyo', 'poly', 'M', '', 'boxjump', null, 2, 'Bras en arrière puis lancés|Atterris en douceur sur la box|Redescends en marchant'],
  ['fentes_sautees', 'Fentes sautées', 'quadriceps', 'fessiers', 'plyo', 'poly', 'M', '', 'lunge', null, 2, 'Change de jambe en l’air|Réception contrôlée|Buste droit'],
  ['thruster', 'Thrusters', 'cardio', 'quadriceps,epaules', 'cardio', 'poly', 'M', 'halteres|barre|kb', 'thruster', 'db', 1, 'Squat complet charge aux épaules|Remonte et pousse au-dessus de la tête|Enchaîne sans pause'],
  ['slam', 'Medicine ball slam', 'cardio', 'abdos,dos', 'cardio', 'poly', 'M', '', 'slam', 'mb', 1, 'Ballon au-dessus de la tête|Frappe le sol de toutes tes forces|Ramasse en squattant', 'tm']
];

const EXERCISES = {};
const EX_LIST = EX_RAW.map(r => {
  const e = {
    id: r[0], n: r[1], m: r[2], s: r[3] ? r[3].split(',') : [], p: r[4], k: r[5], t: r[6],
    eq: r[7] ? r[7].split(',') : [], a: r[8], d: r[9], l: r[10], c: r[11].split('|'), tm: r[12] === 'tm'
  };
  EXERCISES[e.id] = e;
  return e;
});

const TENSION = { E: 'Étirement', C: 'Contraction', M: 'Mixte' };
const TENSION_DESC = {
  E: 'Tension maximale quand le muscle est étiré : grande amplitude, descente lente.',
  C: 'Tension maximale quand le muscle est contracté : marque 1 s en fin de mouvement.',
  M: 'Tension répartie sur toute l’amplitude.'
};

const PATTERN_NAMES = {
  hpush: 'Poussée horizontale', vpush: 'Poussée verticale', hpull: 'Tirage horizontal', vpull: 'Tirage vertical',
  squat: 'Squat', hinge: 'Charnière de hanche', lunge: 'Fente / unilatéral', glute: 'Fessiers', quadiso: 'Isolation quadriceps',
  hamiso: 'Isolation ischios', calf: 'Mollets', core: 'Abdos', corerot: 'Rotation du buste', chestiso: 'Isolation pectoraux',
  lat: 'Élévations', reardelt: 'Arrière d’épaule', bic: 'Biceps', tri: 'Triceps', shrug: 'Trapèzes', lowback: 'Lombaires',
  cardio: 'Cardio', plyo: 'Plyométrie', deepcore: 'Gainage profond', abduct: 'Moyen fessier'
};

/* Modèles de séances (emplacements). Ordre = priorité : les premiers sont gardés pour les petits volumes. */
const TEMPLATES = {
  haut_a: { name: 'Haut du corps A', focus: 'Poussée horizontale', slots: ['hpush', 'hpull', 'vpush', 'vpull', 'chestiso', 'lat', 'tri', 'bic'] },
  haut_b: { name: 'Haut du corps B', focus: 'Tirage vertical', slots: ['vpull', 'hpush:incl', 'hpull', 'lat', 'bic', 'tri', 'reardelt', 'chestiso'] },
  bas_a: { name: 'Bas du corps A', focus: 'Quadriceps', slots: ['squat', 'hinge:2', 'lunge', 'quadiso', 'hamiso', 'calf', 'core'] },
  bas_b: { name: 'Bas du corps B', focus: 'Ischios et fessiers', slots: ['hinge', 'glute', 'squat:2', 'hamiso', 'lunge', 'calf', 'corerot'] },
  full_a: { name: 'Corps entier A', focus: 'Squat et poussée', slots: ['squat', 'hpush', 'hpull', 'hinge', 'vpush', 'core', 'bic', 'tri'] },
  full_b: { name: 'Corps entier B', focus: 'Charnière et tirage', slots: ['hinge', 'vpull', 'hpush:incl', 'lunge', 'lat', 'corerot', 'calf'] },
  push: { name: 'Poussée', focus: 'Pecs, épaules, triceps', slots: ['hpush', 'vpush', 'hpush:incl', 'chestiso', 'lat', 'tri', 'tri:2'] },
  pull: { name: 'Tirage', focus: 'Dos, arrière d’épaule, biceps', slots: ['vpull', 'hpull', 'hpull:2', 'reardelt', 'bic', 'bic:2', 'shrug'] },
  jambes: { name: 'Jambes', focus: 'Quadriceps, ischios, fessiers', slots: ['squat', 'hinge', 'lunge', 'quadiso', 'hamiso', 'glute', 'calf', 'core'] }
};

const SPLITS = {
  1: ['full_a'],
  2: ['full_a', 'full_b'],
  3: ['haut_a', 'bas_a', 'full_b'],
  4: ['haut_a', 'bas_a', 'haut_b', 'bas_b'],
  5: ['push', 'pull', 'jambes', 'haut_b', 'bas_b'],
  6: ['push', 'pull', 'jambes', 'haut_b', 'bas_b', 'full_a'],
  7: ['push', 'pull', 'jambes', 'haut_b', 'bas_b', 'full_a', 'full_b']
};

/* Circuits (endurance musculaire) */
const CIRCUITS = {
  circ_a: { name: 'Circuit A', focus: 'Corps entier', slots: ['squat', 'hpush', 'hinge', 'hpull', 'lunge', 'core', 'cardio'] },
  circ_b: { name: 'Circuit B', focus: 'Corps entier', slots: ['lunge', 'vpush', 'glute', 'vpull', 'squat:2', 'corerot', 'cardio:2'] },
  hiit: { name: 'HIIT / Tabata', focus: 'Intervalles 20 s / 10 s' },
  cinq9: { name: 'Séance 5 × 9', focus: 'Préparation physique combat' }
};

const FINISHERS = [
  { n: '7 min : 20 s à fond / 40 s de récupération', ex: ['burpees', 'jump_squat', 'mountain'], kind: 'emom' },
  { n: 'Maximum de tours en 7 min', ex: ['jump_squat', 'pompes', 'situp'], reps: '10 de chaque', kind: 'amrap' },
  { n: 'Échelle 10 → 1 le plus vite possible', ex: ['burpees', 'squat_pdc'], kind: 'ladder' },
  { n: 'Tabata 4 min : 8 × (20 s / 10 s)', ex: ['jumping_jack', 'mountain'], kind: 'tabata' },
  { n: 'Rameur : 2 × 500 m, 2 min de repos', ex: ['rameur'], kind: 'row' }
];

const MESO_COLORS = ['#3d8bff', '#22c3a6', '#f5a524', '#e5484d', '#a46bff', '#ff7ab6'];

/* Zones de la silhouette : muscles concernés et emplacements ajoutés au programme */
const ZONES = {
  epaules: { name: 'Épaules', side: 'both', lower: false, slots: ['lat', 'reardelt'] },
  pecs: { name: 'Pectoraux', side: 'front', lower: false, slots: ['chestiso', 'hpush:incl'] },
  bras: { name: 'Bras', side: 'both', lower: false, slots: ['bic', 'tri'] },
  dos: { name: 'Dos', side: 'back', lower: false, slots: ['hpull:2', 'vpull'] },
  abdos: { name: 'Abdos et gainage profond', side: 'front', core: true, slots: ['deepcore', 'corerot'] },
  fessiers: { name: 'Fessiers', side: 'back', lower: true, slots: ['glute', 'abduct'] },
  quadriceps: { name: 'Cuisses (avant)', side: 'front', lower: true, slots: ['squat:2', 'lunge'] },
  ischios: { name: 'Cuisses (arrière)', side: 'back', lower: true, slots: ['hamiso', 'hinge:2'] },
  mollets: { name: 'Mollets', side: 'back', lower: true, slots: ['calf'] }
};
const ZONES_FEMME = ['fessiers', 'quadriceps', 'ischios', 'abdos'];
const LOWER_SPLITS = {
  2: ['full_a', 'full_b'], 3: ['bas_a', 'haut_a', 'bas_b'], 4: ['bas_a', 'haut_a', 'bas_b', 'full_a'],
  5: ['bas_a', 'haut_a', 'bas_b', 'haut_b', 'jambes'], 6: ['bas_a', 'haut_a', 'bas_b', 'haut_b', 'jambes', 'full_a'], 7: ['bas_a', 'haut_a', 'bas_b', 'haut_b', 'jambes', 'full_a', 'full_b']
};
/* Séance allégée (check-in) : remplace les mouvements lourds chargés sur la colonne */
const LIGHT_SWAP = { squat: ['presse', 'goblet', 'squat_pdc'], front_squat: ['goblet', 'presse'], sdt: ['rdl_halt', 'hip_thrust', 'pont'], good_morning: ['pont', 'rdl_halt'], dev_mil: ['dev_halt', 'dev_machine', 'dev_elast'], rowing_barre: ['rowing_halt', 'tirage_horiz'] };
