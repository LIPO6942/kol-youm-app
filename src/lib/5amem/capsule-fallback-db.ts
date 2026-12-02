import type { DailyCapsule } from './capsule-types';

export const FALLBACK_DAILY_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-serendipite',
    date: '2026-11-30',
    theme: "L'Art de l'Inattendu",
    tagline: "Quand le hasard sourit aux esprits audacieux.",
    expression: {
      expression: "A blessing in disguise",
      dialogueTarget: "a blessing in disguise",
      language: "en",
      pronunciation: "/ə ˈbles.ɪŋ ɪn dɪsˈɡaɪz/",
      meaningFR: "Un mal pour un bien : une mésaventure qui se révèle finalement être une excellente opportunité.",
      meaningEN: "An apparent misfortune that eventually has good results.",
      equivalentFR: "Un mal pour un bien / À quelque chose malheur est bon",
      categoryLabel: "Sagesse & Destin",
      distractorExpressions: ["a storm in a teacup", "a drop in the ocean"],
      howToUse: {
        context: "À placer lors d'un contretemps qui ouvre finalement une meilleure porte.",
        dialogue: {
          speakerA: { name: "Nadia", text: "J'étais furieuse d'avoir raté mon vol..." },
          speakerB: {
            name: "Karim",
            text: "Mais tu y as croisé ton futur associé ! It was truly a blessing in disguise.",
            beforeBlank: "Mais tu y as croisé ton futur associé ! It was truly ",
            afterBlank: ".",
          },
        },
        tip: "Expression popularisée par le poème de James Hervey en 1746 sur les bienfaits cachés derrière les épreuves.",
      },
    },
    rareWord: {
      word: "Sérendipité",
      phonetic: "/se.ʁɑ̃.di.pi.te/",
      grammaticalType: "nom féminin",
      definition: "La capacité à découvrir par hasard et sagacité des choses précieuses qu'on ne cherchait pas.",
      etymology: "Forgé par Horace Walpole en 1754 d'après le conte persan « Les Trois Princes de Serendip ».",
      usageExample: "La découverte du post-it ou de la pénicilline relève de la pure sérendipité scientifique.",
      whyItsCool: "Il allie la chance à l'intelligence de celui qui sait observer.",
      nuanceQuestion: {
        prompt: "Selon vous, la « sérendipité » repose sur :",
        choices: ["Un pur coup de chance passif", "Un hasard saisi par un esprit attentif", "Une erreur irréparable"],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: "L'Intrus de l'Accident Heureux",
      challengeType: "intrus",
      mechanic: "grid",
      optionBadges: ["zap", "shield", "compass", "sparkles"],
      prompt: "Trois de ces inventions sont nées d'un accident heureux. Laquelle a été planifiée de bout en bout ?",
      options: [
        "Le four à micro-ondes (barre chocolatée fondue)",
        "Le vaccin contre la rage par Louis Pasteur",
        "Le velcro (graines collées sur un chien)",
        "La pénicilline (boîte de Petri oubliée)",
      ],
      correctIndex: 1,
      explanation: "Le vaccin de Pasteur est issu d'une recherche ciblée, tandis que les trois autres sont des chefs-d'œuvre de sérendipité !",
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: "Dire « Losing that contract was a blessing in disguise » signifie que cette perte s'est finalement révélée positive.",
          isTrue: true,
          feedback: "Exact ! Un mal pour un bien.",
        },
        {
          statement: "Une « sérendipité » désigne un échec causé par un manque de préparation.",
          isTrue: false,
          feedback: "Piège ! C'est au contraire une trouvaille heureuse et inattendue.",
        },
        {
          statement: "Observer avec curiosité un imprévu permet souvent de transformer un obstacle en découverte.",
          isTrue: true,
          feedback: "Bien vu ! C'est tout l'esprit du thème du jour.",
        },
      ],
      question: "Si votre vol annulé vous fait rencontrer votre mentor, comment le qualifier ?",
      options: [
        "Un moment d'amphigouri",
        "Une éclatante sérendipité ('a blessing in disguise')",
        "Un anachronisme",
        "Un sophisme",
      ],
      correctIndex: 1,
      explanation: "Vous avez saisi la chance cachée derrière un imprévu : une vraie sérendipité.",
    },
    climax: {
      storyTitle: "Le Laboratoire de Fleming",
      wikiSearchTerm: "Alexander Fleming",
      imageUrl: "/images/5amem/anecdote-fallback.jpg",
      imageCaption: "Londres, septembre 1928",
      storyUrl: "https://fr.wikipedia.org/wiki/Alexander_Fleming",
      storyText: "Septembre 1928, Londres. Alexander Fleming retrouve une culture oubliée couverte d'une moisissure verte qui tue les bactéries autour d'elle. Plutôt que de jeter la boîte, il observe ce hasard miracle qui sauvera 200 millions de vies : c'est la...",
      mysteryClue: "L'art de trouver quelque chose de génial sans le chercher (11 lettres).",
      targetWord: "SERENDIPITE",
      extraLetters: ["X", "O", "K"],
      storyResolution: "En isolant Penicillium notatum, Fleming venait d'inventer la pénicilline, le tout premier antibiotique de l'histoire !",
    },
  },
  {
    id: 'capsule-aporie',
    date: '2026-12-01',
    theme: "Débloquer l'Impasse",
    tagline: "Comment renverser un problème réputé insoluble.",
    expression: {
      expression: "To turn the tables",
      dialogueTarget: "turned the tables",
      language: "en",
      pronunciation: "/tuː tɜːrn ðə ˈteɪ.bəlz/",
      meaningFR: "Renverser la vapeur : inverser un rapport de force en sa faveur alors qu'on était dominé.",
      meaningEN: "To reverse a situation so that you gain the advantage.",
      equivalentFR: "Renverser la vapeur / Faire basculer la situation",
      categoryLabel: "Stratégie & Maîtrise",
      distractorExpressions: ["threw in the towel", "missed the boat"],
      howToUse: {
        context: "Idéal dans une négociation ou un défi où vous reprenez soudainement l'avantage.",
        dialogue: {
          speakerA: { name: "Samy", text: "Notre concurrent avait 80 % du marché..." },
          speakerB: {
            name: "Inès",
            text: "Avec cette innovation, we completely turned the tables !",
            beforeBlank: "Avec cette innovation, we completely ",
            afterBlank: " !",
          },
        },
        tip: "Vient des anciens jeux de plateau (comme le backgammon) où l'on retournait littéralement le tablier.",
      },
    },
    rareWord: {
      word: "Aporie",
      phonetic: "/a.pɔ.ʁi/",
      grammaticalType: "nom féminin",
      definition: "Contradiction logique ou impasse qui semble n'offrir aucune issue.",
      etymology: "Du grec « aporia » (a- privatif + poros : passage), littéralement « sans issue ».",
      usageExample: "Les diplomates semblaient prisonniers d'une aporie jusqu'à l'accord surprise de minuit.",
      whyItsCool: "Le mot chic et philosophique pour remplacer « on est complètement bloqués ».",
      nuanceQuestion: {
        prompt: "Si vous êtes face à une « aporie », vous faites face à :",
        choices: ["Une victoire facile", "Une impasse logique sans issue apparente", "Un excès d'enthousiasme"],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: "L'Ordre de la Ruse",
      challengeType: "order",
      mechanic: "order",
      optionBadges: ["search", "puzzle", "zap", "award"],
      prompt: "Remettez dans l'ordre logique les 4 étapes pour renverser une situation bloquée :",
      options: [
        "Briser le cadre habituel pour tenter l'angle opposé",
        "Identifier le verrou précis qui crée l'impasse",
        "Capturer l'avantage décisif une fois la faille ouverte",
        "Observer le système sans agir précipitamment",
      ],
      correctIndex: 0,
      correctOrder: [3, 1, 0, 2],
      explanation: "Observer d'abord, isoler le verrou ensuite, casser le cadre habituel, puis saisir l'avantage !",
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: "« Turning the tables » signifie abandonner face à un adversaire plus fort.",
          isTrue: false,
          feedback: "Piège ! Cela veut dire inverser le rapport de force en sa faveur.",
        },
        {
          statement: "Une aporie est un problème qui semble logiquement insoluble à première vue.",
          isTrue: true,
          feedback: "Exact ! « A-poros » = sans passage.",
        },
        {
          statement: "La pensée latérale sert justement à contourner une aporie.",
          isTrue: true,
          feedback: "Bien joué ! Changer d'angle ouvre l'issue.",
        },
      ],
      question: "Quelle attitude permet de 'turn the tables' face à une aporie ?",
      options: [
        "Abandonner vite",
        "Changer d'angle par la pensée latérale",
        "Répéter la même erreur",
        "Ignorer le problème",
      ],
      correctIndex: 1,
      explanation: "Sortir d'une aporie exige de casser le cadre établi.",
    },
    climax: {
      storyTitle: "Le Code de Bletchley Park",
      wikiSearchTerm: "Alan Turing",
      imageUrl: "/images/5amem/anecdote-fallback.jpg",
      imageCaption: "Bletchley Park, 1940",
      storyUrl: "https://fr.wikipedia.org/wiki/Alan_Turing",
      storyText: "En 1939, la machine Enigma génère 158 milliards de milliards de combinaisons par nuit. Plutôt que de décrypter à la main, Alan Turing bâtit « La Bombe », un calculateur électromécanique conçu pour briser cette...",
      mysteryClue: "Impasse mathématique réputée sans issue (6 lettres).",
      targetWord: "APORIE",
      extraLetters: ["T", "M", "L"],
      storyResolution: "En brisant cette aporie, Turing et son équipe ont raccourci la guerre de plus de deux ans et sauvé des millions de vies.",
    },
  },
  {
    id: 'capsule-perspicacite',
    date: '2026-12-02',
    theme: "La Force de la Lucidité",
    tagline: "Voir clair là où les autres s'aveuglent.",
    expression: {
      expression: "Ne pas être dupe",
      dialogueTarget: "ne suis pas dupe",
      language: "fr",
      pronunciation: "/nə pa.z‿ɛtʁ dyp/",
      meaningFR: "Garder un esprit critique aiguisé et ne jamais se laisser tromper par les apparences.",
      meaningEN: "Not to be fooled by appearances or false promises.",
      equivalentEN: "To see right through someone",
      categoryLabel: "Clarté d'Esprit",
      distractorExpressions: ["me jette dans la gueule du loup", "pars sur un coup de tête"],
      howToUse: {
        context: "Quand vous percez immédiatement à jour les vraies intentions derrière un beau discours.",
        dialogue: {
          speakerA: { name: "Mehdi", text: "Ils affichent -50 %, mais ils ont doublé le prix hier !" },
          speakerB: {
            name: "Sarra",
            text: "Je ne suis pas dupe, c'est un vieux tour marketing.",
            beforeBlank: "Je ",
            afterBlank: ", c'est un vieux tour marketing.",
          },
        },
        tip: "Le mot « dupe » vient d'un oiseau (la huppe), réputé crédule et facile à piéger au Moyen Âge.",
      },
    },
    rareWord: {
      word: "Perspicacité",
      phonetic: "/pɛʁs.pi.ka.si.te/",
      grammaticalType: "nom féminin",
      definition: "Acuité d'esprit permettant de discerner ce qui échappe au premier regard.",
      etymology: "Du latin « perspicere » : regarder à travers avec netteté.",
      usageExample: "Sa perspicacité lui a permis de repérer l'incohérence du contrat en dix secondes.",
      whyItsCool: "Désigne un regard perçant capable de lire entre les lignes.",
      nuanceQuestion: {
        prompt: "La « perspicacité » est proche de :",
        choices: ["La naïveté", "La clairvoyance et le flair", "La précipitation"],
        correctIndex: 1,
      },
    },
    brainGym: {
      title: "Le Détecteur d'Anachronisme",
      challengeType: "paradoxe",
      mechanic: "grid",
      optionBadges: ["gem", "landmark", "clock", "search"],
      prompt: "Un brocanteur jure qu'une pièce d'or gravée « 44 AV. J.-C. » est authentique. Quel détail prouve instantanément l'arnaque ?",
      options: [
        "L'or n'existait pas à Rome",
        "Personne en -44 ne savait compter avant J.-C.",
        "Le chiffre 44 s'écrivait en grec",
        "Les pièces romaines étaient carrées",
      ],
      correctIndex: 1,
      explanation: "Évidemment ! La datation « Avant Jésus-Christ » n'a été inventée que des siècles plus tard.",
    },
    flashQuiz: {
      swipeCards: [
        {
          statement: "Une personne perspicace détecte facilement le non-dit derrière un beau compliment.",
          isTrue: true,
          feedback: "Exact ! Elle voit à travers les apparences.",
        },
        {
          statement: "« Être dupe » signifie posséder un esprit critique infaillible.",
          isTrue: false,
          feedback: "Piège ! Être dupe, c'est justement se laisser tromper.",
        },
        {
          statement: "Vérifier la date ou la source d'un objet protège des illusions.",
          isTrue: true,
          feedback: "Tout juste !",
        },
      ],
      question: "Quel comportement montre le mieux la perspicacité ?",
      options: [
        "Signer sans lire",
        "Lire entre les lignes et vérifier les faits",
        "Relayer une rumeur",
        "Oublier ses clés",
      ],
      correctIndex: 1,
      explanation: "La perspicacité consiste à voir au-delà de la surface.",
    },
    climax: {
      storyTitle: "Le Voleur de la Joconde",
      wikiSearchTerm: "Mona Lisa",
      imageUrl: "/images/5amem/anecdote-fallback.jpg",
      imageCaption: "Florence, décembre 1913",
      storyUrl: "https://fr.wikipedia.org/wiki/La_Joconde",
      storyText: "En 1913, deux ans après le vol de la Joconde au Louvre, un inconnu propose en secret de vendre le chef-d'œuvre à un marchand d'art florentin. Sans tomber dans le panneau, ce dernier tend un piège au voleur grâce à son...",
      mysteryClue: "Instinct sûr et lucidité pour déjouer un piège (5 lettres).",
      targetWord: "FLAIR",
      extraLetters: ["B", "Z", "Q"],
      storyResolution: "Vincenzo Peruggia est arrêté sur-le-champ, et Mona Lisa retrouve son cadre d'honneur au Louvre.",
    },
  },
];

export function getFallbackCapsuleForDate(dateStr: string): DailyCapsule {
  const isBonus = dateStr.endsWith('-bonus');
  const baseDate = isBonus ? dateStr.replace(/-bonus$/, '') : dateStr;

  let hash = 0;
  for (let i = 0; i < baseDate.length; i++) {
    hash = (hash << 5) - hash + baseDate.charCodeAt(i);
    hash |= 0;
  }
  const baseIndex = Math.abs(hash) % FALLBACK_DAILY_CAPSULES.length;
  const index = isBonus ? (baseIndex + 1) % FALLBACK_DAILY_CAPSULES.length : baseIndex;
  const capsule = FALLBACK_DAILY_CAPSULES[index];
  return {
    ...capsule,
    id: `capsule-${dateStr}`,
    date: baseDate,
  };
}
