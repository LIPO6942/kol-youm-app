import type { DailyCapsule, ExpressionLanguage } from './capsule-types';

export const FALLBACK_FR_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-fr-lucidite',
    date: '2026-12-02',
    language: 'fr',
    theme: 'La Force de la Lucidité',
    tagline: "Voir clair là où les autres s'aveuglent.",
    expression: {
      expression: 'Ne pas être dupe',
      dialogueTarget: 'ne suis pas dupe',
      language: 'fr',
      pronunciation: '/nə pa.z‿ɛtʁ dyp/',
      meaningFR: 'Garder un esprit critique aiguisé et ne jamais se laisser tromper par les apparences.',
      equivalentEN: 'Not to be fooled',
      categoryLabel: "Clarté d'Esprit",
      distractorExpressions: ['me jette à l’eau', 'pars sur un coup de tête'],
      howToUse: {
        context: 'Quand vous percez immédiatement à jour les vraies intentions derrière un beau discours.',
        dialogue: {
          speakerA: { name: 'Mehdi', text: 'Ils affichent -50 %, mais ils ont doublé le tarif hier !' },
          speakerB: {
            name: 'Sarra',
            text: 'Je ne suis pas dupe, c’est un vieux tour marketing.',
            beforeBlank: 'Je ',
            afterBlank: ', c’est un vieux tour marketing.',
          },
        },
        tip: 'Le mot « dupe » vient d’un oiseau (la huppe), réputé crédule et facile à piéger au Moyen Âge.',
      },
    },
    rareWord: {
      word: 'Perspicacité',
      phonetic: '/pɛʁs.pi.ka.si.te/',
      grammaticalType: 'nom féminin',
      definition: "Acuité d'esprit permettant de discerner ce qui échappe au premier regard.",
      etymology: 'Du latin « perspicere » : regarder à travers avec netteté.',
      usageExample: "Sa perspicacité lui a permis de repérer l'incohérence du contrat en dix secondes.",
      whyItsCool: 'Désigne un regard perçant capable de lire entre les lignes.',
      nuanceQuestion: {
        prompt: 'La « perspicacité » désigne avant tout :',
        choices: ['La naïveté spontanée', 'La clairvoyance et le flair', 'La précipitation'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: "Le Détecteur d'Anachronisme",
      challengeType: 'paradoxe',
      mechanic: 'grid',
      optionBadges: ['gem', 'landmark', 'clock', 'search'],
      prompt: "Un brocanteur jure qu'une pièce d'or gravée « 44 AV. J.-C. » est authentique. Quel détail prouve instantanément l'arnaque ?",
      options: [
        "L'or n'existait pas à Rome",
        'Personne en -44 ne savait compter avant J.-C.',
        "Le chiffre 44 s'écrivait en grec",
        'Les pièces romaines étaient carrées',
      ],
      correctIndex: 1,
      explanation: 'Évidemment ! La datation « Avant Jésus-Christ » n’a été inventée que des siècles plus tard.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: 'Une personne perspicace détecte facilement le non-dit derrière un compliment.',
          isTrue: true,
          feedback: 'Vrai : la perspicacité permet d’observer les détails, le contexte et les intentions cachées derrière des paroles flatteuses.',
        },
        {
          statement: '« Être dupe » signifie posséder un esprit critique infaillible.',
          isTrue: false,
          feedback: 'Faux (piège) : être dupe veut justement dire se laisser abuser naïvement ; garder l’œil ouvert, c’est ne pas être dupe.',
        },
        {
          statement: 'Vérifier la date ou la source d’un objet protège des illusions.',
          isTrue: true,
          feedback: 'Vrai : confronter une affirmation à sa chronologie et à ses sources matérielles révèle aussitôt les anachronismes et contrefaçons.',
        },
      ],
      question: 'Quel comportement illustre le mieux la perspicacité ?',
      options: [
        'Signer sans lire',
        'Lire entre les lignes et vérifier les faits',
        'Relayer une rumeur',
        'Oublier ses clés',
      ],
      correctIndex: 1,
      explanation: 'La perspicacité consiste à voir au-delà de la surface.',
    },
    climax: {
      storyTitle: 'Le Voleur de la Joconde',
      storyContext:
        'Contexte : Dans l’Italie d’avant-guerre en 1913, le plus grand vol d’art du siècle met à l’épreuve la perspicacité d’un simple marchand face à un escroc.',
      wikiSearchTerm: 'La Joconde',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'Florence, décembre 1913',
      storyUrl: 'https://fr.wikipedia.org/wiki/La_Joconde',
      storyText: "En 1913, deux ans après le vol de la Joconde au Louvre, un inconnu propose en secret de vendre le chef-d'œuvre à un marchand d'art florentin. Sans tomber dans le panneau, ce dernier tend un piège au voleur grâce à sa...",
      mysteryClue: 'Qualité rare permettant de percer à jour un faux-semblant avant les autres.',
      secondaryClue: "Du latin « sagax » (flair perçant) : l'art d'avoir une longueur d'avance en lisant entre les lignes.",
      wordExplanation: "La sagacité désigne une finesse d'esprit pénétrante capable de discerner le vrai sous les apparences et de déjouer un piège avec justesse.",
      targetWord: 'SAGACITE',
      extraLetters: ['R', 'N', 'O', 'M'],
      storyResolution: "Vincenzo Peruggia est arrêté sur-le-champ, et Mona Lisa retrouve son cadre d'honneur au Louvre.",
    },
  },
  {
    id: 'capsule-fr-franchise',
    date: '2026-12-03',
    language: 'fr',
    theme: "L'Art de la Décision Nette",
    tagline: 'Dire oui ou non sans se cacher derrière des détours.',
    expression: {
      expression: 'Tourner autour du pot',
      dialogueTarget: 'tourner autour du pot',
      language: 'fr',
      pronunciation: '/tuʁ.ne o.tuʁ dy po/',
      meaningFR: 'Hésiter à aborder franchement le vrai sujet en multipliant les détours inutiles.',
      equivalentEN: 'To beat around the bush',
      categoryLabel: 'Éloquence & Clarté',
      distractorExpressions: ['dormir sur mes lauriers', 'couper les cheveux en quatre'],
      howToUse: {
        context: 'Idéal lorsque quelqu’un évite de répondre franchement ou que vous souhaitez aller droit au but.',
        dialogue: {
          speakerA: { name: 'Léa', text: 'Tu n’as toujours pas donné ta réponse pour le projet ?' },
          speakerB: {
            name: 'Marc',
            text: 'Je ne vais pas tourner autour du pot, je préfère décliner.',
            beforeBlank: 'Je ne vais pas ',
            afterBlank: ', je préfère décliner.',
          },
        },
        tip: 'Viendrait des chiens de chasse qui hésitaient à s’approcher du gibier ou du pot fumant au XVIIe siècle.',
      },
    },
    rareWord: {
      word: 'Tergiverser',
      phonetic: '/tɛʁ.ʒi.vɛʁ.se/',
      grammaticalType: 'verbe intransitif',
      definition: 'User de détours et d’hésitations calculées pour retarder une décision ou une réponse claire.',
      etymology: 'Du latin « tergum vertere » : tourner le dos.',
      usageExample: 'Plutôt que de tergiverser toute la semaine, tranchons ce point dès aujourd’hui.',
      whyItsCool: 'Un verbe ciselé pour dénoncer avec classe l’indécision ou les manœuvres dilatoires.',
      nuanceQuestion: {
        prompt: 'Que fait quelqu’un qui « tergiverse » ?',
        choices: ['Il tranche immédiatement', 'Il multiplie les prétextes pour différer', 'Il félicite son équipe'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'La Décision Sans Détour',
      challengeType: 'order',
      mechanic: 'order',
      optionBadges: ['search', 'compass', 'zap', 'award'],
      prompt: 'Remettez dans l’ordre logique les 4 étapes d’une réponse nette :',
      options: [
        'Formuler la réponse claire en une phrase directe',
        'Écouter le vrai enjeu de la demande',
        'Proposer une alternative constructive après le refus',
        'Écarter les justifications superflues',
      ],
      correctIndex: 0,
      correctOrder: [1, 3, 0, 2],
      explanation: 'Comprendre d’abord l’enjeu, retirer le superflu, formuler le choix net, puis offrir une suite constructive.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: '« Ne pas tourner autour du pot » signifie aller droit au but sans faux-semblants.',
          isTrue: true,
          feedback: 'Exact ! C’est la définition même de la franchise directe.',
        },
        {
          statement: '« Tergiverser » signifie agir dans l’urgence sans réfléchir.',
          isTrue: false,
          feedback: 'Piège ! Tergiverser veut dire hésiter et reculer par des détours.',
        },
        {
          statement: 'Supprimer les longs préambules rend souvent un refus plus respectueux.',
          isTrue: true,
          feedback: 'Tout juste ! La clarté évite les malentendus.',
        },
      ],
      question: 'Quel synonyme se rapproche le plus de « tourner autour du pot » ?',
      options: ['Trancher net', 'Tergiverser', 'Convaincre', 'Acquiescer'],
      correctIndex: 1,
      explanation: 'Tergiverser traduit précisément cette attitude de détour et d’hésitation.',
    },
    climax: {
      storyTitle: 'La Réponse de César au Rubicon',
      storyContext:
        'Contexte : En pleine crise politique romaine en 49 av. J.-C., César doit choisir entre reculer ou assumer une décision nette et sans retour.',
      wikiSearchTerm: 'Passage du Rubicon',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'Italie, janvier 49 av. J.-C.',
      storyUrl: 'https://fr.wikipedia.org/wiki/Passage_du_Rubicon',
      storyText: "Janvier 49 av. J.-C. Arrivé devant le petit fleuve du Rubicon avec une seule légion, Jules César sait que le franchir déclenchera la guerre civile. Refusant de tergiverser davantage face à son destin, il avance et scelle ce basculement historique d'une rare...",
      mysteryClue: 'Hardiesse qui pousse à braver le point de non-retour sans filet.',
      secondaryClue: "Une décision si audacieuse face au risque qu'elle frôle l'imprudence assumée.",
      wordExplanation: "La témérité désigne une hardiesse intrépide qui pousse à oser une action périlleuse et irréversible sans céder à la peur ni au calcul frileux.",
      targetWord: 'TEMERITE',
      extraLetters: ['N', 'S', 'O', 'L'],
      storyResolution: "« Alea jacta est » — les dés sont jetés. Ce coup de témérité a mis fin à la République romaine.",
    },
  },
];

export const FALLBACK_EN_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-en-serendipity',
    date: '2026-12-02',
    language: 'en',
    theme: 'The Art of Happy Accidents',
    tagline: 'When unexpected detours become breakthroughs.',
    expression: {
      expression: 'A blessing in disguise',
      dialogueTarget: 'a blessing in disguise',
      language: 'en',
      pronunciation: '/ə ˈbles.ɪŋ ɪn dɪsˈɡaɪz/',
      meaningFR: 'Un mal pour un bien : une mésaventure qui se révèle finalement être une excellente opportunité.',
      meaningEN: 'An apparent setback that unexpectedly turns into a fortunate outcome.',
      equivalentFR: 'Un mal pour un bien / À quelque chose malheur est bon',
      categoryLabel: 'Wisdom & Mindset',
      distractorExpressions: ['a storm in a teacup', 'a drop in the ocean'],
      howToUse: {
        context: 'Use when a frustrating delay or rejection ends up opening a far better door.',
        dialogue: {
          speakerA: { name: 'Nadia', text: 'I was furious when my flight got canceled yesterday.' },
          speakerB: {
            name: 'Sam',
            text: 'Yet you met your future co-founder at the gate—it was truly a blessing in disguise.',
            beforeBlank: 'Yet you met your future co-founder at the gate—it was truly ',
            afterBlank: '.',
          },
        },
        tip: 'Popularized from James Hervey’s 1746 poem describing hidden providence behind hardship.',
      },
    },
    rareWord: {
      word: 'Serendipity',
      phonetic: '/ˌser.ənˈdɪp.ə.ti/',
      grammaticalType: 'noun',
      definition: 'The occurrence of finding valuable or agreeable things by chance and sharp observation.',
      etymology: 'Coined by Horace Walpole in 1754 after the Persian fairy tale "The Three Princes of Serendip".',
      usageExample: 'Discovering penicillin on a forgotten dish remains history’s finest example of serendipity.',
      whyItsCool: 'It pairs pure luck with the intelligence to notice what everyone else overlooked.',
      nuanceQuestion: {
        prompt: 'What turns plain luck into true "serendipity"?',
        choices: ['Blind guesswork', 'Sharp curiosity recognizing an unexpected clue', 'Strict rigid planning'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Spot the Planned Invention',
      challengeType: 'intrus',
      mechanic: 'grid',
      optionBadges: ['zap', 'shield', 'compass', 'sparkles'],
      prompt: 'Three of these world-changing breakthroughs happened by accident. Which one was deliberately engineered from day one?',
      options: [
        'Microwave oven (a melted chocolate bar near radar)',
        'The rabies vaccine designed by Louis Pasteur',
        'Velcro (burrs stuck to a dog’s coat)',
        'Penicillin (mold in an unwashed Petri dish)',
      ],
      correctIndex: 1,
      explanation: 'Pasteur’s vaccine followed systematic targeted research, whereas the other three were sparked by serendipity.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: 'Calling a missed train "a blessing in disguise" means the delay ended up helping you.',
          isTrue: true,
          feedback: 'Spot on! An apparent misfortune turned fortunate.',
        },
        {
          statement: '"Serendipity" describes an avoidable mistake caused by carelessness.',
          isTrue: false,
          feedback: 'Trap! Serendipity is a lucky, insightful discovery you were not searching for.',
        },
        {
          statement: 'Paying attention to anomalies often reveals breakthroughs others throw away.',
          isTrue: true,
          feedback: 'Exactly right—curiosity captures the lucky spark.',
        },
      ],
      question: 'Which phrase best captures an unexpected setback leading to success?',
      options: ['A wild goose chase', 'A blessing in disguise', 'A storm in a teacup', 'Once in a blue moon'],
      correctIndex: 1,
      explanation: 'A blessing in disguise means a bad start that proves fortunate in the end.',
    },
    climax: {
      storyTitle: 'Fleming’s Messy Lab Bench',
      storyContext:
        'Context: In post-WWI London (1928), before modern antibiotics existed, one careless lab accident met the sharpest scientific curiosity—serendipity in action.',
      wikiSearchTerm: 'Alexander Fleming',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'London, September 1928',
      storyUrl: 'https://en.wikipedia.org/wiki/Alexander_Fleming',
      storyText: 'London, 1928. Returning from holiday, Alexander Fleming spots green mold contaminating an old bacteria dish—yet every germ near the mold has dissolved. Instead of tossing the plate aside, his curious eye turns a spoiled sample into a lasting medical...',
      mysteryClue: 'Spark that accelerates a major transformation from an unexpected event.',
      secondaryClue: 'Borrowed from chemistry: something added that triggers a chain reaction much larger than itself.',
      wordExplanation: 'A catalyst is an event, person, or insight that dramatically accelerates a breakthrough or transformation by setting key elements into motion.',
      targetWord: 'CATALYST',
      extraLetters: ['E', 'R', 'N', 'M'],
      storyResolution: 'Acting as the catalyst for modern antibiotics, that stray Penicillium mold launched penicillin and saved over 200 million lives.',
    },
  },
  {
    id: 'capsule-en-tables',
    date: '2026-12-03',
    language: 'en',
    theme: 'Reversing the Odds',
    tagline: 'Turning an impossible deadlock into decisive momentum.',
    expression: {
      expression: 'To turn the tables',
      dialogueTarget: 'turned the tables',
      language: 'en',
      pronunciation: '/tuː tɜːrn ðə ˈteɪ.bəlz/',
      meaningFR: 'Renverser la vapeur : inverser complètement le rapport de force en sa faveur.',
      meaningEN: 'To completely reverse a situation so you hold the advantage over a rival.',
      equivalentFR: 'Renverser la vapeur / Faire basculer la situation',
      categoryLabel: 'Strategy & Edge',
      distractorExpressions: ['threw in the towel', 'missed the boat'],
      howToUse: {
        context: 'Great for business, negotiations, or sports when the underdog takes full control.',
        dialogue: {
          speakerA: { name: 'Leo', text: 'Their team held 80% of the market last quarter.' },
          speakerB: {
            name: 'Maya',
            text: 'With last week’s product launch, we completely turned the tables.',
            beforeBlank: 'With last week’s product launch, we completely ',
            afterBlank: '.',
          },
        },
        tip: 'Comes from medieval board games like backgammon, where rotating the board swapped each player’s side.',
      },
    },
    rareWord: {
      word: 'Acumen',
      phonetic: '/ˈæk.jʊ.mən/',
      grammaticalType: 'noun',
      definition: 'The ability to make sharp, sound judgments quickly in complex situations.',
      etymology: 'From Latin "acumen" (sharp point, needle), related to "acuere" (to sharpen).',
      usageExample: 'Her strategic acumen helped the small studio outmaneuver industry giants.',
      whyItsCool: 'Shorter and sharper than "smartness"—it evokes laser-precise practical judgment.',
      nuanceQuestion: {
        prompt: 'Which trait matches "acumen" best?',
        choices: ['Slow hesitation', 'Sharp strategic judgment', 'Blind optimism'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Sequence of a Comeback',
      challengeType: 'order',
      mechanic: 'order',
      optionBadges: ['search', 'puzzle', 'zap', 'award'],
      prompt: 'Put these 4 strategic steps in logical order to overcome a deadlock:',
      options: [
        'Break the conventional rule everyone assumes is fixed',
        'Pinpoint the exact bottleneck trapping the situation',
        'Lock in the decisive advantage before rivals react',
        'Pause to map the rival’s hidden assumption',
      ],
      correctIndex: 0,
      correctOrder: [3, 1, 0, 2],
      explanation: 'Map assumptions first, isolate the bottleneck, challenge the fixed rule, then secure the lead.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: '"We turned the tables" means we gave up after falling behind.',
          isTrue: false,
          feedback: 'False (trap): turning the tables comes from rotating a board game so the underdog takes the winning position.',
        },
        {
          statement: 'Strong strategic "acumen" allows faster, sharper decisions under pressure.',
          isTrue: true,
          feedback: 'True: acumen comes from the Latin word for a sharp edge, describing quick, sound practical judgment.',
        },
        {
          statement: 'Challenging an unspoken rule is often how underdogs shift the balance.',
          isTrue: true,
          feedback: 'True: competitors prepare for conventional moves, so breaking an assumed rule disrupts their entire strategy.',
        },
      ],
      question: 'What does "turn the tables" mean?',
      options: ['Surrender early', 'Reverse an advantage in your favor', 'Delay a meeting', 'Split the bill'],
      correctIndex: 1,
      explanation: 'To turn the tables means completely reversing who has the upper hand.',
    },
    climax: {
      storyTitle: 'Breaking Enigma at Bletchley Park',
      storyContext:
        'Context: At the outbreak of WWII in 1939, Allied intelligence faced an unbreakable code—until lateral thinking turned the tables.',
      wikiSearchTerm: 'Alan Turing',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'Bletchley Park, 1940',
      storyUrl: 'https://en.wikipedia.org/wiki/Alan_Turing',
      storyText: 'In 1939, the Enigma machine generated 158 quintillion possible settings every night at midnight. Instead of decoding by hand, Alan Turing built "The Bombe", an electromechanical machine designed to crack the impossible...',
      mysteryClue: 'Hidden architecture of scrambled symbols shielding wartime secrets.',
      secondaryClue: "Traces back to the Arabic word 'sifr' (zero), before naming secret military coding systems.",
      wordExplanation: 'A cipher is a structured method of encrypting readable messages into disguised characters so only initiated readers holding the key can decode them.',
      targetWord: 'CIPHER',
      extraLetters: ['A', 'N', 'S', 'T'],
      storyResolution: 'Cracking the Enigma cipher shortened World War II by over two years and saved millions of lives.',
    },
  },
];

export function getFallbackCapsuleForDate(
  dateStr: string,
  language: ExpressionLanguage = 'fr'
): DailyCapsule {
  const isBonus = dateStr.endsWith('-bonus');
  const baseDate = isBonus ? dateStr.replace(/-bonus$/, '') : dateStr;
  const pool = language === 'en' ? FALLBACK_EN_CAPSULES : FALLBACK_FR_CAPSULES;

  let hash = 0;
  for (let i = 0; i < baseDate.length; i++) {
    hash = (hash << 5) - hash + baseDate.charCodeAt(i);
    hash |= 0;
  }
  const baseIndex = Math.abs(hash) % pool.length;
  const index = isBonus ? (baseIndex + 1) % pool.length : baseIndex;
  const capsule = pool[index];

  return {
    ...capsule,
    id: `capsule-${dateStr}-${language}`,
    date: baseDate,
    language,
  };
}
