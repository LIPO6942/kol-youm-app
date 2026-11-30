import type { DailyCapsule } from './capsule-types';

export const FALLBACK_DAILY_CAPSULES: DailyCapsule[] = [
  {
    id: 'capsule-serendipite',
    date: '2026-11-30',
    theme: "L'Art de l'Inattendu",
    tagline: "Quand le hasard sourit aux esprits audacieux.",
    expression: {
      expression: "A blessing in disguise",
      language: "en",
      pronunciation: "/ə ˈbles.ɪŋ ɪn dɪsˈɡaɪz/",
      meaningFR: "Un mal pour un bien : une mésaventure ou un imprévu qui se révèle finalement être une excellente opportunité.",
      meaningEN: "An apparent misfortune that eventually has good results.",
      equivalentFR: "Un mal pour un bien / À quelque chose malheur est bon",
      categoryLabel: "Sagesse & Destin",
      howToUse: {
        context: "À placer lors d'un échec temporaire ou d'un changement de plan qui finit par ouvrir une porte inespérée.",
        dialogue: {
          speakerA: { name: "Nadia", text: "J'étais furieuse d'avoir raté mon vol..." },
          speakerB: { name: "Karim", text: "Mais tu as rencontré ton futur associé dans la salle d'attente ! It was truly a blessing in disguise." }
        },
        tip: "L'expression remonte au poème de James Hervey en 1746 sur la Providence divine qui masque ses bienfaits derrière des épreuves."
      }
    },
    rareWord: {
      word: "Sérendipité",
      phonetic: "/se.ʁɑ̃.di.pi.te/",
      grammaticalType: "nom féminin",
      definition: "La capacité à découvrir par hasard et sagacité des choses précieuses ou surprenantes qu'on ne cherchait pas.",
      etymology: "Forgé par Horace Walpole en 1754 à partir du conte persan 'Les Trois Princes de Serendip'.",
      usageExample: "La découverte du post-it ou de la pénicilline relève de la pure sérendipité scientifique.",
      whyItsCool: "Il allie le hasard heureux à l'intelligence de celui qui sait remarquer ce que les autres ignorent."
    },
    brainGym: {
      title: "L'Intrus de l'Accident Heureux",
      challengeType: "intrus",
      prompt: "Trois de ces inventions mondialement célèbres sont nées d'une erreur fortuite (sérendipité). Une seule a été planifiée exactement comme prévu. Trouvez l'intrus :",
      options: [
        "Le four à micro-ondes (un radar qui a fondu une barre de chocolat)",
        "Le vaccin contre la rage par Louis Pasteur",
        "Le velcro (des graines de bardane collées aux poils d'un chien)",
        "La pénicilline (une boîte de Petri contaminée oubliée)"
      ],
      correctIndex: 1,
      explanation: "Bravo ! Le vaccin de Pasteur est le fruit d'une démarche expérimentale méthodiquement ciblée, tandis que le micro-ondes, le velcro et la pénicilline sont nés d'accidents remarqués par sérendipité !"
    },
    flashQuiz: {
      question: "Si votre vol annulé vous amène à rencontrer votre mentor, comment qualifieriez-vous au mieux cet événement avec le vocabulaire du jour ?",
      options: [
        "Un moment d'amphigouri",
        "Une éclatante sérendipité ('a blessing in disguise')",
        "Un anachronisme involontaire",
        "Un paradoxe d'Ockham"
      ],
      correctIndex: 1,
      explanation: "Exactement ! Vous avez su tirer parti d'un heureux hasard : une vraie sérendipité qui s'est avérée être 'a blessing in disguise'."
    },
    climax: {
      storyTitle: "Le Mystère du Laboratoire Fleming",
      storyText: "Septembre 1928. Le docteur Alexander Fleming rentre de vacances et trouve son laboratoire londonien en désordre. Une de ses cultures bactériennes est couverte d'une moisissure verte indésirable. N'importe qui l'aurait jetée à la poubelle. Mais avec sagacité, Fleming remarque que les staphylocoques meurent tout autour de cette matière. Cette trouvaille inopinée allait sauver plus de 200 millions de vies. Quel était ce miracle bactériologique ?",
      mysteryClue: "Le don de transformer l'imprévu en coup de maître (11 lettres).",
      targetWord: "SERENDIPITE",
      extraLetters: ["X", "O", "K"],
      storyResolution: "En isolant ce champignon (Penicillium notatum), Fleming venait d'offrir au monde le tout premier antibiotique. Un chef-d'œuvre de sérendipité qui a changé le cours de l'humanité !"
    }
  },
  {
    id: 'capsule-aporie',
    date: '2026-12-01',
    theme: "L'Art de Débloquer l'Impasse",
    tagline: "Comment renverser un problème réputé insoluble.",
    expression: {
      expression: "To turn the tables",
      language: "en",
      pronunciation: "/tuː tɜːrn ðə ˈteɪ.bəlz/",
      meaningFR: "Renverser la vapeur : inverser complètement un rapport de force en sa faveur alors qu'on était en position d'infériorité.",
      meaningEN: "To change a situation so that you now have an advantage over someone who previously had an advantage over you.",
      equivalentFR: "Renverser la vapeur / Faire basculer la situation",
      categoryLabel: "Stratégie & Maîtrise",
      howToUse: {
        context: "Parfait dans le sport, les affaires ou une négociation où vous reprenez l'ascendant après avoir été dominé.",
        dialogue: {
          speakerA: { name: "Samy", text: "Notre concurrent avait 80% du marché..." },
          speakerB: { name: "Inès", text: "Avec notre nouvelle fonctionnalité, we completely turned the tables !" }
        },
        tip: "Cette métaphore provient des jeux de plateau anciens (comme le backgammon), où retourner la table inversait les positions des joueurs."
      }
    },
    rareWord: {
      word: "Aporie",
      phonetic: "/a.pɔ.ʁi/",
      grammaticalType: "nom féminin",
      definition: "Une contradiction insoluble ou une difficulté logique qui paraît sans issue dans un raisonnement ou une situation.",
      etymology: "Du grec 'aporia' (a- privatif et poros: passage, issue), littéralement 'absence d'issue'.",
      usageExample: "Les négociateurs semblaient pris dans une aporie diplomatique jusqu'au compromis de minuit.",
      whyItsCool: "C'est le mot parfait pour décrire une impasse élégante plutôt que de dire bêtement 'on est bloqués'."
    },
    brainGym: {
      title: "L'Énigme des Deux Portes",
      challengeType: "deduction",
      prompt: "Vous êtes face à deux portes : l'une mène à la liberté, l'autre au précipice. Deux gardes gardent les portes : l'un ment toujours, l'autre dit toujours la vérité, mais vous ignorez qui est qui. Vous n'avez droit qu'à UNE SEULE question à UN SEUL garde pour sortir de cette aporie. Que demandez-vous ?",
      options: [
        "« Si je demandais à l'autre garde quelle porte mène à la liberté, que répondrait-il ? »",
        "« Es-tu le garde qui dit la vérité ? »",
        "« La porte de gauche mène-t-elle au trésor ? »",
        "« Quelle est la probabilité que tu mentes ? »"
      ],
      correctIndex: 0,
      explanation: "Brillant ! En demandant ce que dirait l'autre garde, le menteur mentira sur la vérité, et le véridique dira la vérité sur le mensonge : tous deux vous désigneront la mauvaise porte ! Il suffit donc d'emprunter l'autre porte pour vous échapper !"
    },
    flashQuiz: {
      question: "Quelle attitude permet le mieux de 'turn the tables' face à une apparente aporie ?",
      options: [
        "Abandonner immédiatement pour éviter l'échec",
        "Changer d'angle de vue par la pensée latérale pour trouver une issue inédite",
        "Répéter exactement la même action en attendant un résultat différent",
        "Ignorer le problème jusqu'à ce qu'il disparaisse"
      ],
      correctIndex: 1,
      explanation: "Exactement ! Sortir d'une aporie exige de casser le cadre préétabli pour inverser le rapport de force."
    },
    climax: {
      storyTitle: "Le Casse-Tête de Bletchley Park",
      storyText: "En 1939, les forces alliées font face à une machine nazie jugée indéchiffrable : Enigma. Avec 158 milliards de milliards de combinaisons changeant chaque nuit à minuit, les cryptographes étaient enfermés dans une véritable impasse mathématique. Alan Turing décida alors de refuser les méthodes humaines traditionnelles pour construire 'La Bombe', un calculateur électromécanique. Pour vaincre le monstre, il fallait concevoir un piège méthodique capable de briser toute...",
      mysteryClue: "Le mot rare désignant une impasse insoluble qui a été vaincue (6 lettres).",
      targetWord: "APORIE",
      extraLetters: ["T", "M", "L"],
      storyResolution: "En brisant cette aporie, Turing et son équipe ont raccourci la guerre de plus de deux ans et épargné quatorze millions de vies humaines. Une victoire historique où l'intelligence a 'turned the tables' !"
    }
  },
  {
    id: 'capsule-perspicacite',
    date: '2026-12-02',
    theme: "La Force de la Lucidité",
    tagline: "Voir clair là où les autres s'aveuglent.",
    expression: {
      expression: "Ne pas être dupe",
      language: "fr",
      pronunciation: "/nə pa.z‿ɛtʁ dyp/",
      meaningFR: "Faire preuve d'un esprit critique aiguisé et ne pas se laisser tromper par les apparences trompeuses.",
      meaningEN: "To not be fooled or taken in by appearances or false promises.",
      equivalentEN: "Not to be taken for a ride / To see through someone",
      categoryLabel: "Clarté d'Esprit",
      howToUse: {
        context: "À employer quand vous décelez les véritables intentions de quelqu'un derrière de faux compliments.",
        dialogue: {
          speakerA: { name: "Mehdi", text: "Ils prétendent baisser les prix de 50%, mais ils ont doublé le tarif hier !" },
          speakerB: { name: "Sarra", text: "Je ne suis pas dupe, c'est une technique marketing bien rodée." }
        },
        tip: "Le mot 'dupe' provient du nom d'un oiseau (la huppe), réputé crédule et facile à piéger dans les fables médiévales."
      }
    },
    rareWord: {
      word: "Perspicacité",
      phonetic: "/pɛʁs.pi.ka.si.te/",
      grammaticalType: "nom féminin",
      definition: "Pénétration et promptitude d'esprit qui permet de discerner ce qui échappe au commun des mortels.",
      etymology: "Du latin 'perspicacitas', dérivé de 'perspicere' (regarder à travers, scruter avec netteté).",
      usageExample: "Sa perspicacité lui a permis de détecter l'erreur comptable en quelques secondes.",
      whyItsCool: "Ce n'est pas juste l'intelligence brute, c'est l'acuité du regard et la finesse du jugement."
    },
    brainGym: {
      title: "Le Test de Perspicacité Visuelle",
      challengeType: "paradoxe",
      prompt: "Un marchand d'art affirme posséder une pièce d'or romaine authentique gravée avec la mention : '44 AV. J.-C.'. Un historien perspicace refuse immédiatement de l'acheter en affirmant sans hésiter qu'il s'agit d'un faux grossier. Comment l'a-t-il su ?",
      options: [
        "Les Romains n'utilisaient jamais de pièces en or",
        "En l'an 44 avant J.-C., personne ne savait que Jésus-Christ allait naître 44 ans plus tard !",
        "Le chiffre romain 44 s'écrivait uniquement en lettres grecques",
        "La gravure était faite avec un laser moderne"
      ],
      correctIndex: 1,
      explanation: "Élémentaire ! La datation 'Avant Jésus-Christ' n'a été inventée que des siècles après la naissance du Christ. Une pièce antique n'aurait jamais pu porter cette inscription !"
    },
    flashQuiz: {
      question: "Laquelle de ces phrases illustre le mieux une grande 'perspicacité' ?",
      options: [
        "Elle a acheté sans regarder le contrat en faisant confiance aveugle",
        "Il a immédiatement deviné le non-dit derrière le silence gêné de son interlocuteur",
        "Il a répété la rumeur sans vérifier la source",
        "Elle a oublié où elle avait garé sa voiture"
      ],
      correctIndex: 1,
      explanation: "Parfait ! La perspicacité réside précisément dans la capacité à lire entre les lignes et percevoir ce qui est dissimulé."
    },
    climax: {
      storyTitle: "L'Énigme du Voleur d'Art de Florence",
      storyText: "En 1911, la Joconde disparaît mystérieusement du musée du Louvre. La police soupçonne des artistes renommés dont Guillaume Apollinaire et Pablo Picasso. Pourtant, deux ans plus tard à Florence, un marchand d'art reçoit une lettre d'un certain 'Léonard' proposant de lui vendre le chef-d'œuvre. Grâce à un flair infaillible et une prudence exemplaire, le marchand tend un piège à l'escroc et alerte la police. Quel trait d'esprit a permis de sauver le tableau le plus célèbre du monde ?",
      mysteryClue: "Le talent de voir clair et de déjouer les pièges (6 lettres).",
      targetWord: "FLAIR",
      extraLetters: ["B", "Z", "Q"],
      storyResolution: "Le voleur Vincenzo Peruggia est arrêté sur-le-champ, et Mona Lisa retrouve son sourire et sa place d'honneur au Louvre. La perspicacité d'un homme a sauvé le patrimoine mondial !"
    }
  }
];

export function getFallbackCapsuleForDate(dateStr: string): DailyCapsule {
  // Hash simple et déterministe de la date pour choisir une capsule
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % FALLBACK_DAILY_CAPSULES.length;
  const capsule = FALLBACK_DAILY_CAPSULES[index];
  return {
    ...capsule,
    id: `capsule-${dateStr}`,
    date: dateStr,
  };
}
