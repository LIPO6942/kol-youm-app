export type ExpressionLanguage = 'fr' | 'en';

export interface DailyExpression {
  id: string;
  expression: string;
  language: ExpressionLanguage;
  pronunciation?: string;
  meaningFR: string;
  meaningEN: string;
  equivalentFR?: string;
  equivalentEN?: string;
  category: 'pro' | 'quotidien' | 'humour' | 'argot_chic' | 'sagesse';
  categoryLabelFR: string;
  categoryLabelEN: string;
  howToUse: {
    contextFR: string;
    contextEN: string;
    dialogue: {
      speakerA: { textFR: string; textEN: string };
      speakerB: { textFR: string; textEN: string };
    };
    tipFR: string;
    tipEN: string;
  };
}

export const DAILY_EXPRESSIONS: DailyExpression[] = [
  // --- EXPRESSIONS EN ANGLAIS ---
  {
    id: 'bite-the-bullet',
    expression: 'Bite the bullet',
    language: 'en',
    pronunciation: '/baɪt ðə ˈbʊl.ɪt/',
    meaningFR: 'Prendre son courage à deux mains et affronter une situation inévitable mais désagréable.',
    meaningEN: 'To face a difficult or unpleasant situation with courage and fortitude.',
    equivalentFR: 'Serrer les dents / Prendre son courage à deux mains',
    equivalentEN: 'Face the music / Suck it up',
    category: 'sagesse',
    categoryLabelFR: 'Courage & Résolution',
    categoryLabelEN: 'Grit & Courage',
    howToUse: {
      contextFR: 'À utiliser lorsque vous devez prendre une décision difficile ou accomplir une tâche pénible que vous repoussez depuis longtemps.',
      contextEN: 'Use it when you need to endure a painful or unavoidable task you have been procrastinating on.',
      dialogue: {
        speakerA: {
          textFR: "Je redoute d'aller chez le dentiste pour cette dent de sagesse...",
          textEN: "I dread going to the dentist for that wisdom tooth...",
        },
        speakerB: {
          textFR: "Tu devrais juste serrer les dents et prendre rendez-vous aujourd'hui.",
          textEN: "You should just bite the bullet and book the appointment today.",
        },
      },
      tipFR: "Origine militaire : à l'époque où les anesthésiants n'existaient pas, on faisait mordre une balle en plomb aux soldats blessés pendant les opérations.",
      tipEN: "Historical origin: Before anesthesia, wounded soldiers bit on a lead bullet during surgery to endure pain.",
    },
  },
  {
    id: 'hit-the-nail-on-the-head',
    expression: 'Hit the nail on the head',
    language: 'en',
    pronunciation: '/hɪt ðə neɪl ɒn ðə hed/',
    meaningFR: 'Décrire exactement la cause d’un problème ou avoir totalement raison.',
    meaningEN: 'To describe exactly what is causing a situation or problem; be precisely right.',
    equivalentFR: 'Taper dans le mille / Mettre le doigt dessus',
    equivalentEN: 'Right on the money / Spot on',
    category: 'pro',
    categoryLabelFR: 'Précision & Affaires',
    categoryLabelEN: 'Work & Accuracy',
    howToUse: {
      contextFR: 'Idéal en réunion de travail ou en débat quand un collègue résume parfaitement le cœur du problème.',
      contextEN: 'Perfect during meetings or debates when someone identifies the root issue with surgical accuracy.',
      dialogue: {
        speakerA: {
          textFR: "Le problème n'est pas le prix, mais notre communication qui n'est pas claire.",
          textEN: "The real issue isn't pricing, it's that our messaging isn't clear.",
        },
        speakerB: {
          textFR: "Tu as tapé dans le mille ! C'est exactement ce que révèlent les retours clients.",
          textEN: "You hit the nail on the head! That's exactly what user feedback confirms.",
        },
      },
      tipFR: "Parfait pour exprimer un accord fort et enthousiaste dans une discussion formelle ou décontractée.",
      tipEN: "Great for giving enthusiastic validation to a smart observation in both formal and casual settings.",
    },
  },
  {
    id: 'under-the-weather',
    expression: 'Under the weather',
    language: 'en',
    pronunciation: '/ˈʌn.dər ðə ˈweð.ər/',
    meaningFR: 'Se sentir légèrement malade, fatigué ou pas dans son assiette.',
    meaningEN: 'Feeling slightly unwell, fatigued, or in low spirits.',
    equivalentFR: 'Ne pas être dans son assiette / Être patraque',
    equivalentEN: 'A bit off-color / Feeling down',
    category: 'quotidien',
    categoryLabelFR: 'Santé & Quotidien',
    categoryLabelEN: 'Health & Everyday',
    howToUse: {
      contextFR: 'À employer pour expliquer poliment une baisse d’énergie ou annuler une sortie sans trop entrer dans les détails médicaux.',
      contextEN: 'Polite and natural way to decline an invitation or explain low energy without oversharing medical details.',
      dialogue: {
        speakerA: {
          textFR: "Tu viens au dîner ce soir ?",
          textEN: "Are you coming to dinner tonight?",
        },
        speakerB: {
          textFR: "Je suis un peu patraque aujourd'hui, je préfère rester au chaud.",
          textEN: "I'm feeling a bit under the weather, I'd rather stay in tonight.",
        },
      },
      tipFR: "Les marins en mer se réfugiaient sous le pont pour s'abriter du mauvais temps quand ils avaient le mal de mer.",
      tipEN: "Sailors used to go below deck during storms to shelter from the weather when seasick.",
    },
  },
  {
    id: 'call-it-a-day',
    expression: 'Call it a day',
    language: 'en',
    pronunciation: '/kɔːl ɪt ə deɪ/',
    meaningFR: 'Décider d’arrêter de travailler ou de mettre fin à une activité pour le reste de la journée.',
    meaningEN: 'To stop working on something, especially because you have done enough or are tired.',
    equivalentFR: "S'arrêter là / Remballer / Boucler la journée",
    equivalentEN: 'Wrap things up / Clock off',
    category: 'pro',
    categoryLabelFR: 'Travail & Rythme',
    categoryLabelEN: 'Work & Balance',
    howToUse: {
      contextFR: 'À prononcer en fin d’après-midi ou tard le soir quand l’équipe a bien avancé et qu’il est temps de se reposer.',
      contextEN: 'Said at the end of a long productive session when everyone has reached diminishing returns.',
      dialogue: {
        speakerA: {
          textFR: "Il est 20h et nous avons validé la maquette.",
          textEN: "It's 8 PM and we just finalized the prototype.",
        },
        speakerB: {
          textFR: "Super boulot ! On s'arrête là pour aujourd'hui et on reprend demain à tête reposée.",
          textEN: "Great job! Let's call it a day and pick this up with fresh eyes tomorrow.",
        },
      },
      tipFR: "Variante : 'Call it a night' si l'événement ou la fête se déroule en soirée.",
      tipEN: "Variant: Say 'Call it a night' if it is a late evening gathering or party.",
    },
  },
  {
    id: 'blessing-in-disguise',
    expression: 'A blessing in disguise',
    language: 'en',
    pronunciation: '/ə ˈbles.ɪŋ ɪn dɪsˈɡaɪz/',
    meaningFR: 'Un événement qui semblait négatif au départ mais qui apporte finalement un résultat très positif.',
    meaningEN: 'An apparent misfortune that eventually has good or beneficial results.',
    equivalentFR: 'Un mal pour un bien',
    equivalentEN: 'Silver lining',
    category: 'sagesse',
    categoryLabelFR: 'Sagesse & Philosophie',
    categoryLabelEN: 'Wisdom & Life',
    howToUse: {
      contextFR: 'Idéal pour réconforter un ami ou porter un regard philosophique sur un échec apparent.',
      contextEN: 'Used to bring optimism after an initial disappointment that opened up better opportunities.',
      dialogue: {
        speakerA: {
          textFR: "J'étais effondré de ne pas avoir eu ce poste le mois dernier...",
          textEN: "I was devastated when I didn't land that role last month...",
        },
        speakerB: {
          textFR: "Finalement c'était un mal pour un bien, cette nouvelle offre est bien plus stimulante !",
          textEN: "It turned out to be a blessing in disguise, this new offer is twice as exciting!",
        },
      },
      tipFR: "S'utilise toujours a posteriori, quand le recul permet de voir les bienfaits de l'incident.",
      tipEN: "Always used in retrospect, once the positive outcome has become clear.",
    },
  },
  {
    id: 'burn-the-midnight-oil',
    expression: 'Burn the midnight oil',
    language: 'en',
    pronunciation: '/bɜːn ðə ˈmɪd.naɪt ɔɪl/',
    meaningFR: 'Travailler ou étudier tard dans la nuit.',
    meaningEN: 'To read, work, or study late into the night.',
    equivalentFR: 'Passer une nuit blanche / Travailler d’arrache-pied',
    equivalentEN: 'Pull an all-nighter',
    category: 'pro',
    categoryLabelFR: 'Effort & Études',
    categoryLabelEN: 'Study & Hustle',
    howToUse: {
      contextFR: 'Pour décrire une période d’examen intense ou la finalisation d’un projet urgent.',
      contextEN: 'Describing intense exam preparation or late-night sprint before a product release.',
      dialogue: {
        speakerA: {
          textFR: "Tu as l'air épuisé ce matin !",
          textEN: "You look exhausted this morning!",
        },
        speakerB: {
          textFR: "J'ai bûché jusqu'à 3h du matin pour boucler la présentation du client.",
          textEN: "I burned the midnight oil finishing up the client presentation.",
        },
      },
      tipFR: "Fait référence à l'huile de la lampe que l'on brûlait pour s'éclairer la nuit avant l'électricité.",
      tipEN: "Refers to burning lamp oil for light before electricity existed.",
    },
  },
  {
    id: 'elephant-in-the-room',
    expression: 'The elephant in the room',
    language: 'en',
    pronunciation: '/ði ˈel.ɪ.fənt ɪn ðə ruːm/',
    meaningFR: 'Un problème évident et gênant dont tout le monde est conscient mais dont personne ne veut parler.',
    meaningEN: 'An obvious major problem or controversial issue that people avoid discussing.',
    equivalentFR: 'Le sujet qui fâche / Le tabou évident',
    equivalentEN: 'Taboo topic / The unaddressed reality',
    category: 'pro',
    categoryLabelFR: 'Communication & Diplomatie',
    categoryLabelEN: 'Communication & Work',
    howToUse: {
      contextFR: 'Pour crever l’abcès avec tact lors d’une discussion où tout le monde tourne autour du pot.',
      contextEN: 'Useful to courageously address an awkward reality everyone is tip-toeing around.',
      dialogue: {
        speakerA: {
          textFR: "Tout le monde sourit mais personne ne parle du retard de budget...",
          textEN: "Everyone is smiling, but nobody mentions the budget deficit...",
        },
        speakerB: {
          textFR: "Il faut qu'on aborde ce sujet qui fâche dès maintenant avant que la situation n'empire.",
          textEN: "Let's address the elephant in the room before things escalate any further.",
        },
      },
      tipFR: "Image humoristique : comment ignorer un éléphant assis au milieu du salon ?",
      tipEN: "Imagery: Picture how absurd it would be to pretend not to see an elephant standing in your living room.",
    },
  },
  {
    id: 'spill-the-beans',
    expression: 'Spill the beans',
    language: 'en',
    pronunciation: '/spɪl ðə biːnz/',
    meaningFR: 'Révéler un secret ou divulguer une surprise de manière involontaire ou prématurée.',
    meaningEN: 'To reveal a secret or confidential information, often unintentionally.',
    equivalentFR: 'Vendre la mèche / Cracher le morceau',
    equivalentEN: 'Let the cat out of the bag',
    category: 'humour',
    categoryLabelFR: 'Secrets & Confidences',
    categoryLabelEN: 'Secrets & Gossip',
    howToUse: {
      contextFR: 'Quand un proche menace de gâcher une fête surprise ou pour demander à un ami de tout vous raconter.',
      contextEN: 'Playfully demanding secrets from a friend or warning someone not to spoil a surprise party.',
      dialogue: {
        speakerA: {
          textFR: "Surtout ne dis rien à Sarah pour sa fête surprise vendredi !",
          textEN: "Whatever you do, don't tell Sarah about Friday's surprise party!",
        },
        speakerB: {
          textFR: "Promis, je ne vendrai pas la mèche !",
          textEN: "Don't worry, my lips are sealed. I won't spill the beans!",
        },
      },
      tipFR: "En Grèce antique, les votes secrets se faisaient parfois avec des fèves blanches ou noires dans une urne.",
      tipEN: "Ancient Greek voting involved dropping white or black beans in a jar to vote anonymously.",
    },
  },

  // --- EXPRESSIONS EN FRANÇAIS ---
  {
    id: 'poser-un-lapin',
    expression: 'Poser un lapin',
    language: 'fr',
    pronunciation: '[po-ze œ̃ la-pɛ̃]',
    meaningFR: 'Ne pas venir à un rendez-vous convenu sans prévenir l’autre personne.',
    meaningEN: 'To fail to show up for a planned date or appointment without warning.',
    equivalentFR: 'Faux bond',
    equivalentEN: 'To stand someone up / To flake on someone',
    category: 'quotidien',
    categoryLabelFR: 'Rencontres & Vie sociale',
    categoryLabelEN: 'Dating & Social Life',
    howToUse: {
      contextFR: 'Quand quelqu’un vous fait attendre pour rien au restaurant, au café ou pour une réunion.',
      contextEN: 'When someone fails to show up for lunch, coffee, or a date and leaves you hanging.',
      dialogue: {
        speakerA: {
          textFR: "Où étais-tu hier soir ? Je t'ai attendu une demi-heure devant le cinéma !",
          textEN: "Where were you last night? I waited outside the cinema for thirty minutes!",
        },
        speakerB: {
          textFR: "Je suis tellement désolé de t'avoir posé un lapin, mon téléphone n'avait plus de batterie.",
          textEN: "I'm so sorry for standing you up, my phone battery completely died.",
        },
      },
      tipFR: "Au XIXe siècle, 'poser un lapin' signifiait ne pas payer les faveurs d'une femme galante. Le sens a évolué vers le rendez-vous non honoré.",
      tipEN: "In 19th-century French slang, it meant leaving without paying a courtesan; it later shifted to missing a rendez-vous.",
    },
  },
  {
    id: 'avoir-le-compas-dans-loeil',
    expression: "Avoir le compas dans l'œil",
    language: 'fr',
    pronunciation: '[a-vwaʁ lə kɔ̃-pa dɑ̃ lœj]',
    meaningFR: 'Évaluer une distance, une proportion ou une mesure avec une grande précision sans instrument.',
    meaningEN: 'To judge distances, sizes, or proportions with extreme accuracy just by sight.',
    equivalentFR: 'Avoir l’œil juste / Juger au millimètre',
    equivalentEN: 'To have a good eye for measure / Spot on spatial awareness',
    category: 'quotidien',
    categoryLabelFR: 'Habileté & Précision',
    categoryLabelEN: 'Skills & Precision',
    howToUse: {
      contextFR: 'Pour complimenter quelqu’un qui gare une voiture au millimètre ou qui coupe un gâteau en parts parfaitement égales.',
      contextEN: 'Complimenting someone parking in a tight space or slicing a cake into perfectly identical parts.',
      dialogue: {
        speakerA: {
          textFR: "Tu as réussi à faire entrer ce meuble dans le coffre pile au millimètre !",
          textEN: "You fit that desk into the trunk with literally zero millimeters to spare!",
        },
        speakerB: {
          textFR: "On m'a toujours dit que j'avais le compas dans l'œil.",
          textEN: "People always told me I have a remarkably sharp eye for measurements.",
        },
      },
      tipFR: "Le compas étant l'outil de géométrie par excellence, c'est comme si vos yeux possédaient cet instrument intégré.",
      tipEN: "A compass ('compas') is the geometry tool of choice, implying your eyes have an innate measuring tool.",
    },
  },
  {
    id: 'mettre-les-pieds-dans-le-plat',
    expression: 'Mettre les pieds dans le plat',
    language: 'fr',
    pronunciation: '[mɛtʁ le pje dɑ̃ lə pla]',
    meaningFR: 'Aborder un sujet délicat ou tabou avec une franchise brutale, souvent par maladresse.',
    meaningEN: 'To inadvertently or bluntly bring up an awkward, sensitive, or embarrassing topic.',
    equivalentFR: 'Faire une gaffe / Parler sans filtre',
    equivalentEN: 'Put your foot in your mouth / Spill an awkward truth',
    category: 'humour',
    categoryLabelFR: 'Gaffes & Franchise',
    categoryLabelEN: 'Social Blunders',
    howToUse: {
      contextFR: 'À dire quand quelqu’un fait une gaffe retentissante en posant une question indiscrète devant tout le monde.',
      contextEN: 'Used when someone drops a social clanger or asks an indiscreet question in front of a group.',
      dialogue: {
        speakerA: {
          textFR: "J'ai demandé à Thomas des nouvelles de sa copine... j'ignorais qu'ils venaient de rompre.",
          textEN: "I asked Thomas how his girlfriend was doing... had no idea they had just split up.",
        },
        speakerB: {
          textFR: "Ah oui, là tu as vraiment mis les pieds dans le plat !",
          textEN: "Ouch, you really put your foot in your mouth there!",
        },
      },
      tipFR: "Le 'plat' ne désigne pas une assiette, mais une étendue boueuse peu profonde en vieux dialecte : y marcher fort éclabousse tout le monde.",
      tipEN: "In old dialect, 'plat' referred to muddy shallow waters: stepping abruptly into it splashed mud everywhere.",
    },
  },
  {
    id: 'avoir-du-pain-sur-la-planche',
    expression: 'Avoir du pain sur la planche',
    language: 'fr',
    pronunciation: '[a-vwaʁ dy pɛ̃ syʁ la plɑ̃ʃ]',
    meaningFR: 'Avoir une grande quantité de travail ou de tâches à accomplir dans les prochains jours.',
    meaningEN: 'To have a large amount of tasks, duties, or workload ahead.',
    equivalentFR: 'Être débordé / Avoir fort à faire',
    equivalentEN: 'To have a lot on one’s plate / To have one’s work cut out',
    category: 'pro',
    categoryLabelFR: 'Travail & Charge',
    categoryLabelEN: 'Workload & Productivity',
    howToUse: {
      contextFR: 'Quand votre to-do list déborde et que vous devez vous concentrer pour tout terminer.',
      contextEN: 'When facing a daunting to-do list before a big deadline or launch.',
      dialogue: {
        speakerA: {
          textFR: "Tu as fini tes préparatifs pour le lancement de l'application ?",
          textEN: "Are you done preparing for the app launch?",
        },
        speakerB: {
          textFR: "Loin de là ! Entre les tests et la documentation, j'ai encore du pain sur la planche.",
          textEN: "Far from it! Between tests and documentation, I still have a lot on my plate.",
        },
      },
      tipFR: "Autrefois, avoir du pain sur la planche signifiait avoir de quoi manger pour l'avenir (signe de repos). Le sens s'est inversé au XXe siècle.",
      tipEN: "Originally in the 19th century, it meant having food reserves for days ahead. The meaning reversed in modern times.",
    },
  },
  {
    id: 'couter-les-yeux-de-la-tete',
    expression: 'Coûter les yeux de la tête',
    language: 'fr',
    pronunciation: '[ku-te le-z-jø də la tɛt]',
    meaningFR: 'Être extrêmement cher ou hors de prix.',
    meaningEN: 'To be exorbitantly expensive or overpriced.',
    equivalentFR: 'Coûter un bras / Être hors de prix',
    equivalentEN: 'To cost an arm and a leg / Cost a fortune',
    category: 'quotidien',
    categoryLabelFR: 'Budget & Valeur',
    categoryLabelEN: 'Shopping & Budget',
    howToUse: {
      contextFR: 'Pour commenter un produit, une addition ou un service dont le prix est jugé excessif.',
      contextEN: 'Expressing shock at an astronomical bill, ticket, or luxury item price tag.',
      dialogue: {
        speakerA: {
          textFR: "Tu as vu le prix des billets d'avion pour les vacances ?",
          textEN: "Did you check the flight tickets for the holidays?",
        },
        speakerB: {
          textFR: "Oui, c'est insensé, ça coûte les yeux de la tête !",
          textEN: "Yeah, it's insane, it costs an arm and a leg!",
        },
      },
      tipFR: "En anglais, on sacrifie un bras et une jambe ('an arm and a leg'), en français ce sont les yeux !",
      tipEN: "While English trades 'an arm and a leg', French figuratively trades the eyes in your head.",
    },
  },
  {
    id: 'faire-la-grasse-matinee',
    expression: 'Faire la grasse matinée',
    language: 'fr',
    pronunciation: '[fɛʁ la ɡʁas ma-ti-ne]',
    meaningFR: 'Rester au lit tard le matin pour dormir ou se reposer.',
    meaningEN: 'To stay in bed and sleep late in the morning.',
    equivalentFR: 'Dormir tard / Traîner au lit',
    equivalentEN: 'To sleep in / To have a lie-in',
    category: 'quotidien',
    categoryLabelFR: 'Détente & Week-end',
    categoryLabelEN: 'Weekend & Rest',
    howToUse: {
      contextFR: 'Le samedi ou dimanche matin, quand on savoure le fait de ne pas mettre de réveil.',
      contextEN: 'Sunday morning bliss when alarms are off and you lounge lazily in bed.',
      dialogue: {
        speakerA: {
          textFR: "Qu'as-tu prévu pour ce dimanche ?",
          textEN: "What are your plans for this Sunday?",
        },
        speakerB: {
          textFR: "Rien du tout ! Je vais commencer par faire la grasse matinée jusqu'à midi.",
          textEN: "Absolutely nothing! First, I'm going to sleep in until noon.",
        },
      },
      tipFR: "L'adjectif 'gras' évoquait l'épaisseur, le moelleux et l'abondance (comme un lit douillet).",
      tipEN: "Historically, 'gras' (fat/rich) evoked soft, comfortable abundance, akin to sinking into a cozy bed.",
    },
  },
  {
    id: 'avoir-le-coup-de-foudre',
    expression: 'Avoir le coup de foudre',
    language: 'fr',
    pronunciation: '[a-vwaʁ lə ku də fudʁ]',
    meaningFR: 'Éprouver une passion amoureuse soudaine et irrésistible dès la première rencontre.',
    meaningEN: 'To fall suddenly and overwhelmingly in love at first glance.',
    equivalentFR: 'Tomber amoureux instantanément',
    equivalentEN: 'Love at first sight / Struck by lightning',
    category: 'argot_chic',
    categoryLabelFR: 'Émotions & Romance',
    categoryLabelEN: 'Romance & Feelings',
    howToUse: {
      contextFR: 'Pour décrire une rencontre amoureuse magique ou même une passion immédiate pour un lieu, un tableau ou un livre.',
      contextEN: 'Describing an instant romantic spark, or metaphorical passion for an art piece or city.',
      dialogue: {
        speakerA: {
          textFR: "Comment as-tu su que c'était la bonne personne ?",
          textEN: "How did you know she was the one?",
        },
        speakerB: {
          textFR: "Dès la première seconde où nos regards se sont croisés, ça a été le coup de foudre.",
          textEN: "From the very first moment our eyes met, it was love at first sight.",
        },
      },
      tipFR: "S'utilise aussi pour les objets ou les maisons : 'J'ai eu un coup de foudre pour cet appartement.'",
      tipEN: "Can also apply to objects, houses, or places you immediately fell in love with.",
    },
  },
  {
    id: 'ce-nest-pas-la-mer-a-boire',
    expression: "Ce n'est pas la mer à boire",
    language: 'fr',
    pronunciation: '[sə nɛ pa la mɛʁ a bwaʁ]',
    meaningFR: "Ce n'est pas si difficile, insurmontable ou excessif que cela.",
    meaningEN: "It's not that difficult or insurmountable; not an impossible task.",
    equivalentFR: 'C’est faisable / Rien de dramatique',
    equivalentEN: "It's not rocket science / Not the end of the world",
    category: 'sagesse',
    categoryLabelFR: 'Relativiser & Motivation',
    categoryLabelEN: 'Perspective & Motivation',
    howToUse: {
      contextFR: 'Pour motiver quelqu’un qui dramatise un petit effort ou une corvée rapide.',
      contextEN: 'Encouraging someone who is overcomplicating or whining about a simple task.',
      dialogue: {
        speakerA: {
          textFR: "Je n'ai vraiment pas le courage de ranger ce bureau aujourd'hui...",
          textEN: "I really don't feel like organizing this desk today...",
        },
        speakerB: {
          textFR: "Allez, ça va te prendre dix minutes, ce n'est pas la mer à boire !",
          textEN: "Come on, it will take you ten minutes, it's not the end of the world!",
        },
      },
      tipFR: "Référence à la fable de La Fontaine 'Les Deux Chiens et l'Âne Mort' où des chiens tentent vainement d'assécher la mer.",
      tipEN: "Traces back to Jean de La Fontaine's fables where dogs hopelessly tried to drink up the sea.",
    },
  },
];

/**
 * Calcule un index déterministe à partir d'une date (YYYY-MM-DD)
 */
function getDeterministicIndex(dateStr: string, length: number): number {
  if (length === 0) return 0;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % length;
}

/**
 * Récupère l'expression du jour selon la date du calendrier et un filtre de langue optionnel
 */
export function getDailyExpression(
  dateStr?: string,
  filterLang: 'all' | 'fr' | 'en' = 'all'
): DailyExpression {
  const resolvedDate = dateStr || new Date().toISOString().slice(0, 10);
  const pool =
    filterLang === 'all'
      ? DAILY_EXPRESSIONS
      : DAILY_EXPRESSIONS.filter((exp) => exp.language === filterLang);

  const list = pool.length > 0 ? pool : DAILY_EXPRESSIONS;
  const index = getDeterministicIndex(resolvedDate, list.length);
  return list[index];
}

/**
 * Récupère une expression aléatoire différente de l'actuelle ou de l'historique récent
 */
export function getRandomExpression(
  excludeIdOrText?: string | string[],
  filterLang: 'all' | 'fr' | 'en' = 'all'
): DailyExpression {
  const pool =
    filterLang === 'all'
      ? DAILY_EXPRESSIONS
      : DAILY_EXPRESSIONS.filter((exp) => exp.language === filterLang);

  const excluded = Array.isArray(excludeIdOrText)
    ? new Set(excludeIdOrText.map((s) => s.toLowerCase()))
    : excludeIdOrText
      ? new Set([excludeIdOrText.toLowerCase()])
      : new Set<string>();

  const available = pool.filter(
    (exp) => !excluded.has(exp.id.toLowerCase()) && !excluded.has(exp.expression.toLowerCase())
  );

  const list = available.length > 0 ? available : pool;
  if (list.length === 0) return DAILY_EXPRESSIONS[0];

  const randomIndex = Math.floor(Math.random() * list.length);
  return list[randomIndex];
}
