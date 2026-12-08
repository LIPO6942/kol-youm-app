import type { DailyCapsule, ExpressionLanguage } from './capsule-types';
import { areWordsRelated } from './word-guard';

export const FALLBACK_FR_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-fr-lucidite',
    date: '2026-12-02',
    language: 'fr',
    universe: 'true_fact',
    theme: 'La Force de la Lucidité',
    tagline: "Voir clair là où les autres s'aveuglent.",
    heroSearchTerm: 'La Joconde',
    heroImageUrl: '/images/5amem/capsule-hero.jpg',
    expression: {
      expression: 'Ne pas être dupe',
      dialogueTarget: 'ne suis pas dupe',
      language: 'fr',
      pronunciation: '/nə pa.z‿ɛtʁ dyp/',
      meaningFR: 'Garder un esprit critique aiguisé et ne jamais se laisser tromper par les apparences.',
      equivalentEN: 'Not to be fooled',
      categoryLabel: "Clarté d'Esprit",
      distractorExpressions: ['me jette à l’eau', 'pars sur un coup de tête'],
      meaningDistractors: [
        'Répéter exactement ce que tout le monde dit sans réfléchir.',
        'Accepter une offre douteuse par simple politesse.',
      ],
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
      distractorWords: ['Désinvolture', 'Indolence'],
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
    universe: 'psychology_strategy',
    theme: "L'Art de la Décision Nette",
    tagline: 'Dire oui ou non sans se cacher derrière des détours.',
    heroSearchTerm: 'Passage du Rubicon',
    heroImageUrl: '/images/5amem/anecdote-fallback.jpg',
    expression: {
      expression: 'Tourner autour du pot',
      dialogueTarget: 'tourner autour du pot',
      language: 'fr',
      pronunciation: '/tuʁ.ne o.tuʁ dy po/',
      meaningFR: 'Hésiter à aborder franchement le vrai sujet en multipliant les détours inutiles.',
      equivalentEN: 'To beat around the bush',
      categoryLabel: 'Éloquence & Clarté',
      distractorExpressions: ['dormir sur mes lauriers', 'couper les cheveux en quatre'],
      meaningDistractors: [
        'Parler très vite sous le coup de l’émotion.',
        'Confier un secret important au premier venu.',
      ],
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
      distractorWords: ['Acquiescer', 'Trancher'],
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
  {
    id: 'capsule-fr-islande',
    date: '2026-12-04',
    language: 'fr',
    universe: 'country_culture',
    theme: 'Escales Insolites : Les Secrets de l’Islande',
    tagline: 'Là où le feu souterrain apprivoise la glace.',
    heroSearchTerm: 'Islande',
    heroImageUrl: '/images/5amem/trivia.png',
    expression: {
      expression: 'Faire d’une pierre deux coups',
      dialogueTarget: 'faisons d’une pierre deux coups',
      language: 'fr',
      pronunciation: '/fɛʁ dyn pjɛʁ dø ku/',
      meaningFR: 'Résoudre deux objectifs différents en une seule action habile.',
      equivalentEN: 'Kill two birds with one stone',
      categoryLabel: 'Ingéniosité',
      distractorExpressions: ['mettons les pieds dans le plat', 'jetons l’éponge'],
      meaningDistractors: [
        'Prendre un risque inutile sans réfléchir.',
        'Répéter deux fois la même erreur.',
      ],
      howToUse: {
        context: 'Parfait quand une solution simple produit deux avantages à la fois.',
        dialogue: {
          speakerA: { name: 'Amine', text: 'Pourquoi cette route est-elle tiède même en hiver à Reykjavik ?' },
          speakerB: {
            name: 'Nour',
            text: 'Ils font passer l’eau géothermique dessous : nous faisons d’une pierre deux coups en chauffant maisons et trottoirs !',
            beforeBlank: 'Ils font passer l’eau géothermique dessous : nous ',
            afterBlank: ' en chauffant maisons et trottoirs !',
          },
        },
        tip: 'En Islande, près de 90 % des logements sont chauffés naturellement grâce à l’énergie géothermique.',
      },
    },
    rareWord: {
      word: 'Sérénité',
      phonetic: '/se.ʁe.ni.te/',
      grammaticalType: 'nom féminin',
      definition: 'Calme profond de l’esprit face au tumulte extérieur ou aux éléments.',
      etymology: 'Du latin « serenus » : ciel clair, sans nuage.',
      usageExample: 'Face aux sources fumantes d’Islande, une sérénité rare s’installe instantanément.',
      whyItsCool: 'Un mot apaisant qui évoque autant la météo claire que l’équilibre intérieur.',
      distractorWords: ['Frénésie', 'Tumulte'],
      nuanceQuestion: {
        prompt: 'La « sérénité » décrit avant tout :',
        choices: ['L’agitation permanente', 'La paix calme et lucide', 'La colère retenue'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Énigme Nordique : Sans Armée',
      challengeType: 'intrus',
      mechanic: 'grid',
      optionBadges: ['compass', 'landmark', 'sparkles', 'shield'],
      prompt: 'Trois de ces affirmations sur l’Islande sont authentiques. Laquelle est fausse ?',
      options: [
        'Elle possède l’un des plus anciens parlements du monde (l’Althing, 930)',
        'Il n’y existe ni moustiques ni armée permanente',
        'On y trouve plus de déserts brûlants que de glaciers',
        'Plus de 85 % de son électricité vient d’énergies renouvelables',
      ],
      correctIndex: 2,
      explanation: 'L’Islande est célèbre pour ses grands glaciers et ses champs volcaniques, pas pour des déserts brûlants.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: 'L’Islande n’abrite quasiment aucun moustique dans la nature.',
          isTrue: true,
          feedback: 'Vrai : ses cycles rapides de gel et de dégel empêchent les larves de moustiques de se développer durablement.',
        },
        {
          statement: 'À Reykjavik, l’eau chaude vient principalement de centrales au charbon.',
          isTrue: false,
          feedback: 'Faux (piège) : la chaleur vient directement des nappes géothermiques volcaniques sous la terre.',
        },
        {
          statement: 'Certains trottoirs islandais sont chauffés l’hiver pour faire fondre la neige.',
          isTrue: true,
          feedback: 'Vrai : les réseaux d’eau géothermique circulent sous des rues du centre-ville pour éviter le verglas.',
        },
      ],
      question: 'Quelle énergie chauffe la grande majorité des foyers en Islande ?',
      options: ['Le charbon', 'La géothermie', 'Le gaz importé', 'Le pétrole'],
      correctIndex: 1,
      explanation: 'La géothermie profite de l’activité volcanique naturelle de l’île.',
    },
    climax: {
      storyTitle: 'Les Flammes du Ciel Polaire',
      storyContext:
        'Contexte : En Islande, île volcanique de l’Atlantique Nord, les anciens racontent comment le ciel nocturne s’embrase pendant les nuits polaires.',
      wikiSearchTerm: 'Aurore polaire',
      imageUrl: '/images/5amem/trivia.png',
      imageCaption: 'Islande, nuit polaire',
      storyUrl: 'https://fr.wikipedia.org/wiki/Aurore_polaire',
      storyText: 'Lorsque le vent solaire frappe la haute atmosphère au-dessus des fjords sombres, le ciel déploie soudain des rubans verts et violets comme une immense...',
      mysteryClue: 'Voile lumineux ondulant la nuit dans le ciel près des pôles.',
      secondaryClue: 'Commence par A et partage son nom avec la lueur de l’aube.',
      wordExplanation: 'Une aurore boréale est un phénomène lumineux naturel provoqué par les particules solaires rencontrant le champ magnétique terrestre.',
      targetWord: 'AURORE',
      extraLetters: ['E', 'N', 'S', 'T'],
      storyResolution: 'Ces aurores visibles en Islande naissent en réalité à plus de 100 km d’altitude grâce aux boucliers magnétiques de la Terre.',
    },
  },
];

export const FALLBACK_EN_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-en-serendipity',
    date: '2026-12-02',
    language: 'en',
    universe: 'science_invention',
    theme: 'The Art of Happy Accidents',
    tagline: 'When unexpected detours become breakthroughs.',
    heroSearchTerm: 'Alexander Fleming',
    heroImageUrl: '/images/5amem/capsule-hero.jpg',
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
      meaningDistractors: [
        'A minor problem blown way out of proportion.',
        'An endless effort that produces almost no visible result.',
      ],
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
      word: 'Spark',
      phonetic: '/spɑːrk/',
      grammaticalType: 'noun',
      definition: 'A sudden bright idea or moment of inspiration that starts something exciting.',
      etymology: 'From Old English "spearca", meaning a glowing ember that can light a fire.',
      usageExample: 'Her question became the spark behind our entire weekend project.',
      whyItsCool: 'Short, vivid, and energetic—it shows how one small idea can light up a whole room.',
      meaningFR: 'Étincelle / déclic inspirant',
      distractorWords: ['Silence', 'Delay'],
      nuanceQuestion: {
        prompt: 'What does a creative "spark" usually do?',
        choices: ['Slow down every plan', 'Trigger a fresh burst of energy and ideas', 'Repeat old habits'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Spot the Planned Invention',
      challengeType: 'intrus',
      mechanic: 'grid',
      optionBadges: ['zap', 'shield', 'compass', 'sparkles'],
      prompt: 'Three of these famous inventions started by happy accident. Which one was planned carefully from day one?',
      options: [
        'Microwave oven (melted chocolate near a radar tube)',
        'Louis Pasteur’s targeted rabies vaccine',
        'Velcro (plant burrs sticking to a dog’s fur)',
        'Penicillin (mold dissolving bacteria in a dish)',
      ],
      correctIndex: 1,
      explanation: 'Pasteur worked step by step toward a vaccine, whereas the other three began as lucky surprises.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: 'Calling a missed train "a blessing in disguise" means the delay ended up helping you.',
          isTrue: true,
          feedback: 'True: turning an apparent setback into a lucky break is the exact meaning of "a blessing in disguise".',
        },
        {
          statement: '"A blessing in disguise" means a problem that ruins your whole week.',
          isTrue: false,
          feedback: 'False (trap): it means the opposite—something that looks bad at first, then turns out well.',
        },
        {
          statement: 'Paying attention to small surprises often reveals good opportunities others miss.',
          isTrue: true,
          feedback: 'True: curious minds turn unexpected detours into real advantages instead of just complaining.',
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
        'Context: In London (1928), before modern antibiotics existed, one messy dish met sharp curiosity.',
      wikiSearchTerm: 'Alexander Fleming',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'London, September 1928',
      storyUrl: 'https://en.wikipedia.org/wiki/Alexander_Fleming',
      storyText: 'London, 1928. Back from holiday, Alexander Fleming notices green mold on an old lab dish—and sees that every germ nearby has vanished. Instead of throwing it away, he uses that tiny clue to build a medical...',
      mysteryClue: 'A wonderful and surprising event that saves the day when nothing else works.',
      secondaryClue: "It starts with M and describes an amazing medical breakthrough.",
      wordExplanation: 'A miracle is an extraordinary, joyful breakthrough that surprises everyone and changes lives.',
      targetWord: 'MIRACLE',
      extraLetters: ['N', 'S'],
      storyResolution: 'That stray Penicillium mold launched penicillin—history’s first antibiotic, saving over 200 million lives.',
    },
  },
  {
    id: 'capsule-en-tables',
    date: '2026-12-03',
    language: 'en',
    universe: 'psychology_strategy',
    theme: 'Breaking the Ice',
    tagline: 'One friendly question can open any room.',
    heroSearchTerm: 'Brooklyn Bridge',
    heroImageUrl: '/images/5amem/talla3.png',
    expression: {
      expression: 'Break the ice',
      dialogueTarget: 'broke the ice',
      language: 'en',
      pronunciation: '/breɪk ði aɪs/',
      meaningFR: 'Briser la glace : détendre l’atmosphère et lancer la conversation facilement.',
      meaningEN: 'To make people feel relaxed and start talking comfortably in a new situation.',
      equivalentFR: 'Briser la glace',
      categoryLabel: 'Everyday English',
      distractorExpressions: ['missed the bus', 'called it a day'],
      meaningDistractors: [
        'To leave a meeting early without saying goodbye.',
        'To forget an important name at work.',
      ],
      howToUse: {
        context: 'Great when you meet new people or start an awkward meeting.',
        dialogue: {
          speakerA: { name: 'Leo', text: 'Everyone was so quiet at the start of the workshop!' },
          speakerB: {
            name: 'Maya',
            text: 'Yes, Sam’s funny question really broke the ice.',
            beforeBlank: 'Yes, Sam’s funny question really ',
            afterBlank: '.',
          },
        },
        tip: 'Comes from old ships that broke frozen sea paths so other boats could follow safely.',
      },
    },
    rareWord: {
      word: 'Calm',
      phonetic: '/kɑːm/',
      grammaticalType: 'adjective / noun',
      definition: 'Peaceful, relaxed, and free from worry or panic.',
      etymology: 'From Greek "kauma", originally meaning the quiet heat of midday rest.',
      usageExample: 'She stayed calm during the interview and answered every question clearly.',
      whyItsCool: 'Short, gentle, and super useful in both work and everyday life.',
      meaningFR: 'Calme / serein',
      distractorWords: ['Noise', 'Hurry'],
      nuanceQuestion: {
        prompt: 'If a friend stays "calm" before a big talk, how do they feel?',
        choices: ['Panicked and rushed', 'Steady and relaxed', 'Angry at everyone'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Order of a Good Welcome',
      challengeType: 'order',
      mechanic: 'order',
      optionBadges: ['search', 'puzzle', 'zap', 'award'],
      prompt: 'Put these 4 simple steps in order to welcome someone new:',
      options: [
        'Invite them to share a quick opinion',
        'Greet them with a warm smile',
        'Find one simple topic you both enjoy',
        'Listen closely to their answer',
      ],
      correctIndex: 0,
      correctOrder: [1, 2, 0, 3],
      explanation: 'Start with a warm smile, find a simple shared topic, invite them to talk, and really listen.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: '"Break the ice" means helping people feel comfortable and start chatting.',
          isTrue: true,
          feedback: 'True: a friendly joke or easy question breaks awkward silence so everyone can relax.',
        },
        {
          statement: '"Break the ice" means arguing with strangers at dinner.',
          isTrue: false,
          feedback: 'False (trap): breaking the ice is all about kindness and opening a friendly conversation.',
        },
        {
          statement: 'Asking a simple open question is one of the easiest ways to start a talk.',
          isTrue: true,
          feedback: 'True: people enjoy answering easy questions about food, travel, or favorite films.',
        },
      ],
      question: 'What does "break the ice" mean?',
      options: ['Cancel a plan', 'Make people feel relaxed at the start', 'Speak very loudly', 'Eat cold food'],
      correctIndex: 1,
      explanation: 'To break the ice means removing awkward silence so conversation flows.',
    },
    climax: {
      storyTitle: 'How Two Strangers Built a Town',
      storyContext:
        'Context: Across a wide river in 1883, two neighborhoods stayed apart until an engineer linked them.',
      wikiSearchTerm: 'Brooklyn Bridge',
      imageUrl: '/images/5amem/anecdote-fallback.jpg',
      imageCaption: 'New York, 1883',
      storyUrl: 'https://en.wikipedia.org/wiki/Brooklyn_Bridge',
      storyText: 'For years, people could only cross the East River by slow boat in fog and ice. Then engineers spun steel cables across the water to open a grand...',
      mysteryClue: 'A strong road built high over water or a gap so people can cross easily.',
      secondaryClue: 'It starts with B and connects two sides of a river.',
      wordExplanation: 'A bridge is a structure connecting two separated places — and also a metaphor for connecting people.',
      targetWord: 'BRIDGE',
      extraLetters: ['N', 'T'],
      storyResolution: 'On opening day in 1883, over 150,000 people walked across the Brooklyn Bridge to celebrate being connected.',
    },
  },
  {
    id: 'capsule-en-lovelace',
    date: '2026-12-04',
    language: 'en',
    universe: 'remarkable_figure',
    theme: 'Extraordinary Lives: Ada Lovelace',
    tagline: 'She saw poetry inside numbers before computers existed.',
    heroSearchTerm: 'Ada Lovelace',
    heroImageUrl: '/images/5amem/daily_quiz.png',
    expression: {
      expression: 'Ahead of her time',
      dialogueTarget: 'ahead of her time',
      language: 'en',
      pronunciation: '/əˈhed əv hɜːr taɪm/',
      meaningFR: 'En avance sur son temps : avoir des idées modernes longtemps avant les autres.',
      meaningEN: 'Having fresh ideas long before the rest of society is ready for them.',
      equivalentFR: 'En avance sur son temps',
      categoryLabel: 'People & Ideas',
      distractorExpressions: ['out of order', 'behind the scenes'],
      meaningDistractors: [
        'To always arrive late at important meetings.',
        'To copy a famous work from the past.',
      ],
      howToUse: {
        context: 'Use when an inventor or artist imagined today’s world decades earlier.',
        dialogue: {
          speakerA: { name: 'Tom', text: 'Did Ada really write ideas for computer music in 1843?' },
          speakerB: {
            name: 'Claire',
            text: 'Yes, she was completely ahead of her time!',
            beforeBlank: 'Yes, she was completely ',
            afterBlank: '!',
          },
        },
        tip: 'In 1843, Ada Lovelace published the first algorithm designed for a mechanical engine.',
      },
    },
    rareWord: {
      word: 'Pattern',
      phonetic: '/ˈpæt.ərn/',
      grammaticalType: 'noun',
      definition: 'A repeated shape, sound, or rule that helps you predict what comes next.',
      etymology: 'From Old French "patron", meaning an original model or guide.',
      usageExample: 'Once you notice the daily pattern, solving the puzzle becomes much faster.',
      whyItsCool: 'Simple and practical—used in math, design, habits, and computing.',
      meaningFR: 'Motif / structure répétée',
      distractorWords: ['Shadow', 'Suitcase'],
      nuanceQuestion: {
        prompt: 'What helps you spot a "pattern"?',
        choices: ['Random noise with no order', 'Something repeating in a clear order', 'Closing your eyes'],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: 'Ada’s Logic Check',
      challengeType: 'intrus',
      mechanic: 'grid',
      optionBadges: ['sparkles', 'puzzle', 'compass', 'award'],
      prompt: 'Three facts about Ada Lovelace are true. Which one is false?',
      options: [
        'She wrote the first published computer algorithm in 1843',
        'She was the daughter of poet Lord Byron',
        'She imagined machines composing music and art',
        'She launched the first internet website in 1995',
      ],
      correctIndex: 3,
      explanation: 'Ada lived in the 1800s—the World Wide Web was invented over a century later.',
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: 'Ada Lovelace believed calculating machines could work with music, words, and images.',
          isTrue: true,
          feedback: 'True: she famously wrote that machines could weave patterns just like music notes, not only numbers.',
        },
        {
          statement: 'Saying someone is "ahead of her time" means they forget every appointment.',
          isTrue: false,
          feedback: 'False (trap): it means having brilliant modern ideas long before other people understand them.',
        },
        {
          statement: 'Every computer program follows step-by-step instructions.',
          isTrue: true,
          feedback: 'True: step-by-step rules (algorithms) are the foundation of all modern software.',
        },
      ],
      question: 'What did Ada Lovelace write in 1843?',
      options: ['A travel novel', 'The first machine algorithm', 'A train schedule', 'A cookbook'],
      correctIndex: 1,
      explanation: 'She wrote the first algorithm meant for Charles Babbage’s Analytical Engine.',
    },
    climax: {
      storyTitle: 'The Note Writer of 1843',
      storyContext:
        'Context: In Victorian London (1843), a young mathematician imagined how a brass gear machine could write notes and music.',
      wikiSearchTerm: 'Ada Lovelace',
      imageUrl: '/images/5amem/daily_quiz.png',
      imageCaption: 'London, 1843',
      storyUrl: 'https://en.wikipedia.org/wiki/Ada_Lovelace',
      storyText: 'While others only saw a giant calculator made of brass gears, Ada realized the machine could follow symbols for art and music—if only someone gave it the right secret...',
      mysteryClue: 'System of rules or instructions written for a computer.',
      secondaryClue: 'Starts with C and has 4 letters.',
      wordExplanation: 'Code is a system of clear instructions and symbols that tells a computer or machine what to do.',
      targetWord: 'CODE',
      extraLetters: ['N', 'T'],
      storyResolution: 'Over 170 years later, every line of modern software still echoes Ada Lovelace’s leap of imagination.',
    },
  },
];

export function getFallbackCapsuleForDate(
  dateStr: string,
  language: ExpressionLanguage = 'fr',
  excludeWords: string[] = []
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
  const startIndex = isBonus ? (baseIndex + 1) % pool.length : baseIndex;

  let capsule = pool[startIndex];
  if (excludeWords.length > 0) {
    for (let offset = 0; offset < pool.length; offset++) {
      const candidate = pool[(startIndex + offset) % pool.length];
      const collidesRare = excludeWords.some((w) =>
        areWordsRelated(w, candidate.rareWord.word)
      );
      const collidesTarget = excludeWords.some((w) =>
        areWordsRelated(w, candidate.climax.targetWord)
      );
      if (!collidesRare && !collidesTarget) {
        capsule = candidate;
        break;
      }
    }
  }

  return {
    ...capsule,
    id: `capsule-${dateStr}-${language}`,
    date: baseDate,
    language,
  };
}
