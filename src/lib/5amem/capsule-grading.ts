import type {
  CapsuleSchoolGrade,
  CompletedCapsuleRecord,
  ExpressionLanguage,
} from '@/lib/5amem/capsule-types';

export interface CapsuleGradingInput {
  language: ExpressionLanguage;
  step1FirstTry: boolean;
  /** Nombre total de tentatives incorrectes à l'étape 1 (expression / révision 10e capsule) */
  step1Mistakes?: number;
  /** True si l'étape 2 (mot rare) était présente dans les 5 jeux tirés */
  hasRareWord?: boolean;
  step2FirstTry: boolean;
  /** Nombre total de tentatives incorrectes / lettres erronées / retournement direct à l'étape 2 */
  step2Mistakes?: number;
  /** True si l'étape 3 (Brain Gym) était présente dans les 5 jeux tirés */
  hasBrainGym?: boolean;
  step3FirstTry: boolean;
  /** Nombre d'erreurs sur une séquence logique complète (pénalité progressive : -0,5, -1, -2, -3...) */
  step3OrderMistakes?: number;
  /** Nombre d'erreurs en mode Élimination ou grille BrainGym */
  step3Mistakes?: number;
  /** True si l'utilisateur a activé l'indice 50/50 à l'étape 3 (−0,5 pt) */
  step3FiftyFiftyUsed?: boolean;
  /** True si le quiz réflexe (étape 4) était présent dans les 5 jeux tirés */
  hasFlashQuiz?: boolean;
  step4CorrectCount: number;
  step4TotalCount: number;
  hasWordRecall: boolean;
  step6FirstTry?: boolean;
  /** Nombre total de tentatives incorrectes dans le jeu Rappel de mots (étape 6) */
  step6Mistakes?: number;
  /** True si le jeu Coffre à Indices (étape 7) était présent dans les 5 jeux tirés */
  hasMatchingPairs?: boolean;
  step7FirstTry?: boolean;
  /** Nombre total d'erreurs dans Coffre à Indices (étape 7) */
  step7Mistakes?: number;
  /** True si le jeu Chrono-Flash (étape 8) était présent dans les 5 jeux tirés */
  hasSpeedBlitz?: boolean;
  step8FirstTry?: boolean;
  step8Mistakes?: number;
  /** True si le jeu Swap Chronologique (étape 9) était présent dans les 5 jeux tirés */
  hasWordSearch?: boolean;
  step9FirstTry?: boolean;
  /** Nombre de validations incorrectes dans Swap Chronologique (−1 pt chacune) */
  step9Mistakes?: number;
  /** Nombre d'indices utilisés dans Swap Chronologique (−0,5 pt chacun, plafond global 6 pts) */
  step9Hints?: number;
  scrabbleHintsUsed?: number;
  scrabbleWrongAttempts?: number;
  scrabbleRevealedSolution?: boolean;
  /** Graine optionnelle (ex: id capsule) pour varier l'appréciation manuscrite selon la note */
  remarkSeed?: string;
  /** Nom ou email de l'utilisateur pour glisser de temps en temps son prénom avec une touche rigolote */
  userName?: string;
}

/**
 * Pénalité marginale appliquée lors de la N-ième erreur de séquence logique :
 * 1re erreur : 0.5 pt, 2e : 1 pt, 3e : 2 pts, 4e : 3 pts, 5e+ : 4 pts.
 */
export function getOrderPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  if (n === 3) return 2;
  if (n === 4) return 3;
  return 4;
}

/**
 * Pénalité cumulée pour `mistakeCount` erreurs en mode Séquence Logique
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 3.5, 4 -> 6.5, plafonnée à 8 pts).
 */
export function computeOrderSequencePenalty(mistakeCount: number): number {
  if (!Number.isFinite(mistakeCount) || mistakeCount <= 0) return 0;
  const count = Math.floor(mistakeCount);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getOrderPenaltyForNthMistake(i);
    if (total >= 8) return 8;
  }
  return Math.min(8, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors du N-ième indice (hint) dans le puzzle final Scrabble :
 * 1er indice : 0.5 pt, 2e indice : 1 pt (cumul 1.5), 3e+ : 0.5 pt chacun (plafond 3 pts).
 */
export function getScrabbleHintPenaltyForNthHint(nthHint: number): number {
  if (!Number.isFinite(nthHint) || nthHint <= 0) return 0;
  const n = Math.floor(nthHint);
  if (n === 1) return 0.5;
  if (n === 2) return 1;
  return 0.5;
}

/**
 * Pénalité cumulée pour `hintsUsed` indices utilisés au puzzle final Scrabble
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.0, 4 -> 2.5, 5+ -> 3.0).
 */
export function computeScrabbleHintPenalty(hintsUsed: number): number {
  if (!Number.isFinite(hintsUsed) || hintsUsed <= 0) return 0;
  const count = Math.floor(hintsUsed);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleHintPenaltyForNthHint(i);
    if (total >= 3) return 3;
  }
  return Math.min(3, Math.round(total * 2) / 2);
}

/**
 * Pénalité marginale appliquée lors de la N-ième tentative complète erronée au Scrabble final :
 * 1re erreur : 0.5 pt, 2e et suivantes : 1 pt chacune (plafond 5 pts).
 */
export function getScrabbleWrongAttemptPenaltyForNthMistake(nthMistake: number): number {
  if (!Number.isFinite(nthMistake) || nthMistake <= 0) return 0;
  const n = Math.floor(nthMistake);
  if (n === 1) return 0.5;
  return 1;
}

/**
 * Pénalité cumulée pour `wrongAttempts` mots complets soumis incorrects au Scrabble final
 * (0 -> 0, 1 -> 0.5, 2 -> 1.5, 3 -> 2.5, 4 -> 3.5, 5 -> 4.5, 6+ -> 5.0).
 */
export function computeScrabbleWrongAttemptPenalty(wrongAttempts: number): number {
  if (!Number.isFinite(wrongAttempts) || wrongAttempts <= 0) return 0;
  const count = Math.floor(wrongAttempts);
  let total = 0;
  for (let i = 1; i <= count; i++) {
    total += getScrabbleWrongAttemptPenaltyForNthMistake(i);
    if (total >= 5) return 5;
  }
  return Math.min(5, Math.round(total * 2) / 2);
}

const GENERIC_USER_NAMES = new Set([
  'user',
  'anon',
  'anonymous',
  'guest',
  'admin',
  'test',
  'email',
  'utilisateur',
  'invite',
  'invité',
]);

function extractFirstName(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().split(/[\s._\-@]+/)[0] || '';
  const lettersOnly = cleaned.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (lettersOnly.length < 2 || lettersOnly.length > 20) return '';
  if (GENERIC_USER_NAMES.has(lettersOnly.toLowerCase())) return '';
  return lettersOnly.charAt(0).toUpperCase() + lettersOnly.slice(1).toLowerCase();
}

function hashRemarkSeed(seedStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function pickVariedRemark(options: string[], seedStr: string): string {
  if (options.length === 0) return '';
  return options[hashRemarkSeed(seedStr) % options.length];
}

function pickBracketRemark(params: {
  classic: string[];
  playfulWithName?: (name: string) => string[];
  seed: string;
  userName?: string;
}): string {
  const firstName = extractFirstName(params.userName);
  // Inclut le prénom de temps en temps (~40 % des notes : 2 sur 5 de façon déterministe)
  if (firstName && params.playfulWithName) {
    const roll = hashRemarkSeed(`${params.seed}:name`) % 5;
    if (roll < 2) {
      return pickVariedRemark(params.playfulWithName(firstName), `${params.seed}:named`);
    }
  }
  return pickVariedRemark(params.classic, params.seed);
}

export function getGradeMentionAndAppreciation(
  score: number,
  language: ExpressionLanguage,
  remarkSeed = '',
  userName?: string
): { mention: string; appreciation: string } {
  const isEn = language === 'en';
  const seed = `${language}:${score}:${remarkSeed}`;

  if (score === 20) {
    return {
      mention: isEn ? 'Flawless' : 'Félicitations',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Outstanding work! Not a single slip.',
              'Flawless copy — sharp instinct from start to finish.',
              'Perfect 20/20! Every clue, idiom, and letter clicked.',
              'Masterclass! Zero hesitation, pure precision.',
              'Textbook perfection — ready for a tougher challenge!',
              'Pure brilliance! Even the red pen stayed in its cap.',
              'Not a scratch! You sailed through every single trap.',
              'Gold-standard run — crisp logic and killer vocabulary.',
              'Unstoppable today! That capsule didn’t stand a chance.',
              'Smooth, spotless, effortless. Take a bow!',
              'Surgical accuracy — you read every clue like a pro.',
              'Absolute clinic! Zero wrong turns from start to finish.',
              'Not a blink, not a miss. Hall-of-fame material!',
              'Crystal clear mind — that score practically sparkles.',
              'Pure finesse! Every single step bent to your logic.',
              '100% locked in! Tomorrow’s level is going to sweat.',
            ]
          : [
              'Copie parfaite ! Zéro faute du début à la fin.',
              'Un sans-faute remarquable, esprit vif et rigoureux !',
              '20/20 mérité ! Une maîtrise impressionnante à chaque étape.',
              'Chapeau bas : finesse d’analyse et précision absolue.',
              'Perfection totale ! Prêt(e) pour le palier supérieur.',
              'Éblouissant ! Le stylo rouge n’a même pas eu à sortir.',
              'Aucune hésitation, que du chirurgical du premier au dernier jeu.',
              'Du grand art ! La culture générale te va comme un gant.',
              'Propre, net, impérial : une copie à encadrer.',
              'Tu as déjoué chaque piège avec une élégance rare !',
              'Démonstration totale : pas une fausse note sur le parcours.',
              'Lucidité maximale ! Cette capsule n’a pas fait le poids.',
              'Ciselé au millimètre — la copie modèle de la semaine !',
              'Un récital du prologue jusqu’à la toute dernière lettre.',
              'Brillant et limpide : ton intuition a fait mouche partout.',
              'Rien à redire, sinon bravo ! La barre est tout en haut.',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Easy ${name}, leave some brains for the rest of us!`,
                `Flawless ${name}! Frame this one on the fridge.`,
                `20/20, ${name} — did you peek at the answers?`,
                `Calm down ${name}, Wikipedia might hire you next!`,
                `Zero mistakes, ${name}? Are you secretly a dictionary?`,
                `Show-off alert: ${name} just aced everything!`,
                `Okay ${name}, drop the genius tutorial already.`,
                `Even the traps asked ${name} for an autograph!`,
                `Plot twist: ${name} wrote this capsule in their sleep.`,
                `Red pen just retired after grading ${name}!`,
              ]
            : [
                `Doucement ${name}, tu vas faire jalouser le dictionnaire !`,
                `Parfait ${name} ! On encadre cette copie ?`,
                `Zéro faute, ${name}… même pas un soupçon de bluff !`,
                `Tranquille ${name}, Wikipédia va finir par t’embaucher !`,
                `On appelle un médecin pour le quiz, ${name} l’a pulvérisé !`,
                `20/20, ${name} ! Tu carbures au génie pur ou au café double ?`,
                `Les pièges ont demandé un autographe à ${name} !`,
                `Le stylo rouge vient de poser sa démission face à ${name}.`,
                `Allô la NASA ? ${name} a encore plié le jeu sans forcer !`,
                `Avoue ${name}, tu as révisé en rêvant cette nuit ?`,
              ],
      }),
    };
  }
  if (score >= 18) {
    return {
      mention: isEn ? 'Excellent' : 'Félicitations',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Excellent work! Sharp mind & fluency.',
              'Brilliant run — barely a scratch on the whole capsule!',
              'Impressive command of nuance and vocabulary.',
              'Top-tier effort! Just a hair away from perfection.',
              'Superb focus and quick reasoning throughout.',
              'Laser-sharp! Only a tiny wobble on the whole course.',
              'High-flying performance — elegance and wit in action.',
              'Very slick work; your memory game is elite.',
              'Almost untouchable today — seriously well played!',
              'Crisp thinking from the prologue to the final letter.',
              'Big-league performance! That tiny slip barely counts.',
              'Commanding run — cool head, sharp eyes, fast recall.',
              'You crushed the hardest moments like a seasoned player.',
              'Polished and confident — pure pleasure to grade!',
              'Effortless rhythm! Tomorrow’s 20/20 is practically knocking.',
              'Elite curiosity on display from tile one to the finale.',
            ]
          : [
              'Excellent travail ! Belle rigueur et intuition.',
              'Très haute volée, à un souffle de la copie parfaite !',
              'Une aisance remarquable sur le fond comme sur la forme.',
              'Bravo ! Votre culture et votre flair font la différence.',
              'Magnifique régularité, continuez sur cette belle lancée !',
              'Un niveau olympique ! À un détail près du sans-faute.',
              'Tête bien faite et réflexes d’acier — superbe parcours.',
              'Une copie brillante qui respire la curiosité.',
              'Quelle maîtrise ! Les pièges n’ont presque rien pu faire.',
              'Vivement la suite avec un tel élan !',
              'Très grande classe ! Ce mini-accroc fait même plus humain.',
              'Un tempo d’horloger et des déductions au laser.',
              'Tu tiens une forme étincelante — le 20 arrive très vite !',
              'Une lecture fine et rapide qui impressionne franchement.',
              'Copie superbe, tout en justesse et en élégance.',
              'Rien ne t’effraie : une véritable partition de virtuose !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Sharp as ever, ${name} — pure brainpower!`,
                `Almost flawless, ${name}! Save some glory for tomorrow.`,
                `Nice flex, ${name} — barely a single wobble!`,
                `Whoa ${name}, your neurons woke up choosing greatness!`,
                `Top shelf, ${name}! That single slip was just for suspense.`,
                `Respect, ${name} — even the traps clapped on the way out.`,
                `Chief detective ${name}, reporting for duty!`,
                `Almost cheated perfection, ${name} — stellar work!`,
                `Give ${name} a cape already, that was heroic.`,
                `Smooth operator ${name} barely broke a sweat!`,
              ]
            : [
                `Chapeau ${name}, ton cerveau avait mis le turbo !`,
                `Presque parfait ${name} — le dictionnaire applaudit.`,
                `Joli coup ${name}, tu frôles la légende !`,
                `La petite erreur, ${name}, c’était pour laisser du suspense ?`,
                `Classe internationale, ${name} ! Les neurones sont en feu.`,
                `Très fort ${name} — encore un poil et tu détrônais Larousse !`,
                `Inspecteur ${name}, l’enquête est pliée avec brio !`,
                `Oulà ${name}, le bouton « niveau boss » se prépare !`,
                `Une petite égratignure histoire de rester modeste, ${name} !`,
                `On applaudit debout pour ${name} — du très haut niveau !`,
              ],
      }),
    };
  }
  if (score >= 16) {
    return {
      mention: isEn ? 'Very Good' : 'Très Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Very good grasp, keep this pace!',
              'Strong showing — you caught almost every subtlety.',
              'Solid command of today’s idioms and story clues.',
              'Great instincts! A couple of slips won’t hold you back.',
              'Well done — confident, thoughtful, and consistent.',
              'Very sharp! The tough twists barely slowed you down.',
              'Clever work throughout — curiosity clearly pays off.',
              'Impressive rhythm; you’re cruising right near the top.',
              'Smooth performance with plenty of smart reads.',
              'Quality run! One tiny tweak and you’re in 18+ territory.',
              'Smart, agile, and steady — a really rewarding score!',
              'You nailed the essence of every challenge today.',
              'Sharp eye for nuance; the tricky bits fell quickly.',
              'Real mastery shining through — very impressive pace!',
              'Clean finish with strong intuition all along.',
              'You clearly enjoyed decoding this one — it shows!',
            ]
          : [
              'Très bien ! Ensemble solide et maîtrisé.',
              'Jolie copie ! L’essentiel est compris avec finesse.',
              'Belle intuition sur l’ensemble des défis du jour.',
              'Très bon niveau, seulement quelques légères hésitations.',
              'Travail sérieux et fluide — très encourageant !',
              'De très beaux réflexes, les subtilités ne t’échappent pas.',
              'Copie très convaincante, le plaisir d’apprendre se voit.',
              'Beau tempo ! Quelques détails en moins et tu touches les sommets.',
              'Solide et inspiré — tu gères comme un chef !',
              'Une belle performance tout en finesse.',
              'De la vivacité et du flair du début jusqu’au Climax !',
              'Franchement carré : tu as su garder la tête froide.',
              'Une belle aisance sur les nuances comme sur l’image.',
              'Encore un mini-effort et tu débarques dans le club des 18+ !',
              'Très belle lecture : tu captes vite le cœur des histoires.',
              'Rien d’approximatif ici, du beau travail réfléchi !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Nice one, ${name} — your instincts are on point!`,
                `Strong run, ${name}! That brain’s wide awake today.`,
                `Smooth sailing, ${name} — dodged almost every trap!`,
                `Bravo ${name}! Officially smarter than before coffee.`,
                `Pretty slick, ${name} — detective badge earned!`,
                `Look at you, ${name}, turning tricky clues into snacks.`,
                `Solid flex, ${name} — the puzzle definitely noticed!`,
                `High five, ${name}! Only two tiny plots got away.`,
                `Good stuff, ${name} — curiosity meter at max.`,
                `Smooth victory lap, ${name}! Next stop: 19+!`,
              ]
            : [
                `Bien joué ${name}, la mémoire chauffe déjà !`,
                `Très solide ${name} — un vrai flair de détective !`,
                `Joli score ${name}, on sent le talent !`,
                `Pas mal du tout ${name}, même avant le deuxième café !`,
                `Bien visé ${name} — les pièges commencent à te craindre.`,
                `Propre ${name}, le bouton « facile » va bientôt te réclamer !`,
                `Sympa la démo ${name}, tu avances comme un avion !`,
                `Bien vu ${name}, un poil plus calme et c’est le podium !`,
                `Classe ${name} ! Les neurones étaient clairement réveillés.`,
                `Joli tir groupé ${name}, le 18 te fait déjà coucou !`,
              ],
      }),
    };
  }
  if (score >= 14) {
    return {
      mention: isEn ? 'Good' : 'Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Good effort — steady progress.',
              'Nice work! You’re building real momentum.',
              'Respectable score — watch the trickier clues next time.',
              'Good instincts overall, keep sharpening the details.',
              'Balanced run — every capsule strengthens your memory.',
              'Solid groundwork! A calmer second read unlocks even more.',
              'Well played! You navigated most twists with poise.',
              'Nice curiosity today — a few more clues locked in for good.',
              'Consistent focus; the jump to Very Good is right there.',
              'Honest, smart work — keep stacking those daily wins.',
              'Sturdy finish! A touch more patience earns easy bonus points.',
              'You read the story well — only the sneakiest traps bit.',
              'Good rhythm! The tough idioms are starting to feel familiar.',
              'Reliable score! Tomorrow you can push straight past 16.',
              'Pleasant, thoughtful copy with plenty of sharp moments.',
              'Right on track — steady curiosity always compounds fast!',
            ]
          : [
              'Bien ! Travail sérieux et régulier.',
              'Bonne copie ! Quelques détours, mais le raisonnement tient.',
              'Jolis réflexes, continuez à affiner les nuances.',
              'Ensemble satisfaisant : vos acquis s’ancrent solidement.',
              'Beau parcours ! Encore un peu d’attention sur les pièges.',
              'Bien joué ! Tu avances à un rythme très sûr.',
              'Une bonne dose d’intuition malgré une ou deux feintes.',
              'Solide ! Le Très Bien est vraiment à portée de main.',
              'Copie équilibrée et plaisante — bravo pour la constance.',
              'Bon cap ! La curiosité finit toujours par payer.',
              'Parcours honnête et malin : deux secondes de recul rapportent gros.',
              'Tu tiens la bonne cadence, les pièges glissent de plus en plus.',
              'Bien défendu ! L’essentiel est imprimé durablement.',
              'Belle progression dans le rythme et la concentration.',
              'Des choix réfléchis qui annoncent un très beau rebond.',
              'Une séance efficace et enrichissante — continue ainsi !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Solid, ${name}! One more coffee and that’s an 18.`,
                `Good hustle, ${name} — nice dodge on the twists!`,
                `Respectable, ${name}! Curious mind at work.`,
                `Cruising along, ${name} — just watch the sneaky traps!`,
                `Good vibes, ${name}! Your trivia radar is warming up.`,
                `Nice haul, ${name} — new idioms bagged and tagged!`,
                `Not shabby at all, ${name} — sneaky clues barely won.`,
                `Steady hands, ${name}! Tomorrow we aim higher.`,
                `Good energy, ${name} — brain gym session complete!`,
                `Passed with style, ${name} — nice detective hustle!`,
              ]
            : [
                `Propre ${name} ! Un café de plus et c’était 18 !`,
                `Bien vu ${name}, jolis réflexes sur les pièges.`,
                `Joli parcours ${name}, ton radar chauffe !`,
                `Ça roule ${name} ! Juste deux-trois feintes bien vicieuses.`,
                `Honnête et futé, ${name} — on valide avec le sourire.`,
                `Bien défendu ${name}, le mot de demain va trembler !`,
                `Propre et carré, ${name} — séance de sport mental validée !`,
                `Bien joué ${name}, deux clics plus lents et ça tutoyait 17.`,
                `Bonne pioche ${name}, ton Carnet s’étoffe bien !`,
                `Solide ${name} ! Tu tiens une belle vitesse de croisière.`,
              ],
      }),
    };
  }
  if (score >= 12) {
    return {
      mention: isEn ? 'Fair' : 'Assez Bien',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Solid attempt, watch the subtle traps.',
              'Decent effort — slow down slightly on the twists.',
              'You’ve got the core idea; review the idioms once more.',
              'Fair run — curiosity beats haste every time.',
              'Promising base! The next capsule is yours to nail.',
              'Good fight! Today’s traps were dressed up nicely.',
              'You kept your footing — a bit more patience will skyrocket this.',
              'Fair copy! The key story details are already sticking.',
              'Nice persistence; double-checking clues will win extra points.',
              'Halfway to mastery — tomorrow’s run will feel smoother.',
              'Honest effort! One calm reread would have saved 2+ points.',
              'You survived the tricky middle — build from here!',
              'Solid spine, just a few hasty taps along the way.',
              'Respectable run on a surprisingly twisty story.',
              'Keep showing up like this — big jumps happen quietly.',
              'Every clue you noticed today makes tomorrow easier.',
            ]
          : [
              'Assez bien ! Attention aux petits pièges.',
              'Effort honorable : prenez le temps de relire chaque indice.',
              'Les bases sont là, quelques nuances restent à apprivoiser.',
              'Copie honnête ! Un peu plus de calme paiera vite.',
              'Encourageant — la prochaine sera nettement plus fluide !',
              'De bonnes idées ! Quelques feintes t’ont pris de vitesse.',
              'Tu tiens le fil — avec deux secondes de recul, ça décolle.',
              'Correct ! L’essentiel de l’histoire est bien retenu.',
              'Persévérant et curieux : exactement le bon état d’esprit.',
              'Un petit échauffement réussi avant le grand décollage !',
              'Quelques clics trop rapides, mais la logique est bien là.',
              'Bien accroché ! La capsule avait du mordant aujourd’hui.',
              'Bonne attitude : tu prends le rythme, les points vont suivre.',
              'Assez bien mérité — une relecture attentive et tu gagnes 3 points.',
              'L’essentiel est sauvé, et la courbe pointe vers le haut.',
              'Séance utile : chaque piège repéré ne t’aura plus deux fois !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Not bad, ${name}! Those traps played dirty today.`,
                `Decent run, ${name} — brains need warm-ups too!`,
                `Fair play, ${name}! Almost outsmarted the twist.`,
                `Plot twist won a round, ${name} — rematch tomorrow!`,
                `Chill, ${name}, still sharper than a Monday alarm clock.`,
                `Respectable, ${name}! Two seconds slower and it’s a 16.`,
                `Solid swing, ${name}! Those sneaky tiles put up a fight.`,
                `Good hustle, ${name} — zero panic, full completion!`,
                `Fair win, ${name}! Blame the tricky wording slightly.`,
                `Warm-up logged, ${name} — unleash the beast next time!`,
              ]
            : [
                `Pas mal ${name}, les pièges étaient fourbes aujourd’hui !`,
                `Honnête ${name} ! Le mot final t’a donné du fil à retordre ?`,
                `Correct ${name} — ton flair est juste en mode sieste.`,
                `Petite bagarre serrée, ${name} — revanche au prochain tour !`,
                `Tranquille ${name}, même les détectives vérifient deux fois.`,
                `Pas grave ${name}, le cerveau faisait juste son échauffement !`,
                `Tu t’en sors bien ${name}, l’énigme avait mis son armure.`,
                `Allez ${name}, deux secondes de réflexion et ça part en 16 !`,
                `On garde le sourire ${name} : capsule finie et digérée !`,
                `Tour de chauffe officiel pour ${name} — la suite va piquer !`,
              ],
      }),
    };
  }
  if (score >= 10) {
    return {
      mention: isEn ? 'Keep Going' : 'Encouragements',
      appreciation: pickBracketRemark({
        seed,
        userName,
        classic: isEn
          ? [
              'Tricky capsule today — keep practicing, it clicks fast!',
              'You crossed the pass mark! Now build from these clues.',
              'Tough round, good grit finishing it all the way.',
              'Take a quick glance at your Notebook and bounce back!',
              'Every stumble teaches something memorable for next time.',
              'Above average! That alone counts on a spicy capsule.',
              'You held the line! Tomorrow’s pace will feel lighter.',
              'Brave run — tricky wording couldn’t stop you finishing.',
              'Passed! Revisit today’s idiom once and it’ll stick forever.',
              'Solid stubbornness — the best learners keep showing up.',
              'You cleared the hurdle — now aim for cleaner swaps!',
              'Spicy riddle today, zero surrender. Nice resilience!',
              'That was a real brain workout — recovery round incoming.',
              'A win is a win! Tomorrow’s clues will feel far clearer.',
              'Good persistence; take your time and watch the score jump.',
              'You kept swinging till the final tile — respect!',
            ]
          : [
              'Moyenne atteinte ! Relisez les explications pour ancrer ces acquis.',
              'Capsule corsée aujourd’hui, bravo d’être allé(e) jusqu’au bout.',
              'C’est en trébuchant qu’on mémorise vraiment les expressions rares !',
              'Persévérez : le déclic arrive très vite au fil des capsules.',
              'Un petit coup d’œil au Carnet et la prochaine brillera !',
              'Validé ! Sur une capsule aussi épicée, ça compte déjà.',
              'Tu n’as rien lâché, et c’est ça qui fait la différence.',
              'Moyenne en poche ! Un mini-rappel suffira pour tout ancrer.',
              'Belle ténacité malgré des indices bien malicieux.',
              'C’est le métier qui rentre — la courbe va vite remonter !',
              'Obstacle franchi ! Prends un souffle plus calme la prochaine fois.',
              'Une capsule coriace, mais elle n’a pas eu le dernier mot.',
              'Bien battu(e) ! Les erreurs d’aujourd’hui deviennent des réflexes demain.',
              'Moyenne validée — garde surtout le plaisir de la découverte.',
              'Un score qui prouve ta persévérance jusqu’au bout !',
              'Tu as tenu la ligne sur un parcours piégeux : chapeau !',
            ],
        playfulWithName: (name) =>
          isEn
            ? [
                `Phew, ${name} — passed with style and suspense!`,
                `Tough one, ${name}! Feels like a Monday quiz.`,
                `You made it, ${name}! Comeback arc starts now.`,
                `Photo finish, ${name} — still counts as a win!`,
                `Barely escaped the trap dungeon, ${name}. Respect!`,
                `Okay ${name}, that one clearly wrote its own rules.`,
                `Cliffhanger ending, ${name} — and you still passed!`,
                `Brave soul, ${name}! That riddle brought extra chili.`,
                `We take those, ${name}! Onward to smoother waters.`,
                `Survival badge unlocked for ${name}!`,
              ]
            : [
                `Ça passe ${name} ! Ambiance capsule du lundi matin.`,
                `Ouf ${name}, sauvée de justesse — mais c’est validé !`,
                `Bien battu(e) ${name}, la revanche arrive vite !`,
                `Arrivée à la photo-finish, ${name} — et ça compte !`,
                `Celle-là était pimentée, ${name}, respect d’avoir fini !`,
                `Bon, ${name}, on va dire que c’était un tour de chauffe !`,
                `Badge « survivant(e) des pièges » décerné à ${name} !`,
                `Suspense digne d’un thriller, ${name} — mais ça passe !`,
                `Tu as dompté le mode épicé, ${name} !`,
                `Allez ${name}, demain on récupère le souffle et le 16 !`,
              ],
      }),
    };
  }
  return {
    mention: isEn ? 'Keep Going' : 'À retravailler',
    appreciation: pickBracketRemark({
      seed,
      userName,
      classic: isEn
        ? [
            'Tough session — the next capsule will be gentler to help you rebound.',
            'Don’t mind the score! What matters is every new word you unlocked.',
            'Rough ride today, but finishing strong shows real persistence.',
            'Save these tricky idioms in mind — your comeback starts tomorrow.',
            'Bumpy road, bright horizon — every expert had days like this.',
            'The puzzles played hardball today! You still added great lore.',
            'Reset, breathe, and watch the next capsule click effortlessly.',
            'No stress — curious minds bounce back stronger every single time.',
            'You stayed until the end, and that already beats skipping it.',
            'Consider this your plot-twist origin story before the comeback!',
            'Off days happen to everyone — your streak and grit matter more.',
            'Those traps were savage today; tomorrow’s level adjusts automatically.',
            'Shake it off! The weirdest failures make the best memories.',
            'Full points for determination — the scoreboard resets fresh tomorrow.',
            'Hard capsule, valuable lessons. Onward!',
            'The curve always dips right before the biggest climb.',
          ]
        : [
            'Séance difficile — la prochaine sera adaptée pour vous relancer en douceur.',
            'Ne vous arrêtez pas au chiffre : vous venez d’ajouter de vraies pépites !',
            'Courage ! Finir une capsule exigeante forge la mémoire durable.',
            'Peut mieux faire, persévère : le rebond est tout proche !',
            'Les énigmes avaient la main lourde aujourd’hui — rien de grave.',
            'Une petite tempête passagère, le beau temps revient vite !',
            'Le plus dur est fait : tu as découvert l’histoire et l’expression.',
            'Pas de panique, même les champions ratent un virage de temps en temps.',
            'Tu es allé(e) jusqu’au bout, et ça vaut déjà une médaille d’endurance.',
            'Ce score n’est qu’un tremplin pour la belle remontée de demain !',
            'Journée sans, apprentissage avec : le niveau s’adoucit au prochain tour.',
            'Les pièges avaient sorti les griffes — on efface et on repart !',
            'Tu as gardé le cap jusqu’au bout : c’est l’essentiel.',
            'Parfois il faut trébucher une fois pour ne plus jamais oublier la réponse.',
            'Compteurs remis à zéro demain : la remontada est lancée !',
            'Ne lâche rien : les plus belles séries survivent aux jours gris.',
          ],
      playfulWithName: (name) =>
        isEn
          ? [
              `Ouch, ${name} — rough twist, comeback tomorrow!`,
              `Chin up, ${name}! Even geniuses whiff a round.`,
              `Forget the score, ${name} — cool words unlocked!`,
              `Okay ${name}, let’s blame the algorithm and blame-free reset!`,
              `Plot armor took a nap, ${name}. Tomorrow we strike back!`,
              `Official diagnosis, ${name}: acute case of sneaky-capsule-itis.`,
              `Confidential file, ${name}: we never speak of this score again.`,
              `Rest easy ${name} — even Einstein burned toast sometimes!`,
              `Plot twist approved, ${name}: time for the sequel comeback!`,
              `We’ll hide this grade under the rug for ${name}. Deal?`,
            ]
          : [
              `Aïe ${name}, celle-là était piégée — revanche demain !`,
              `Courage ${name}, même les génies ont un jour sans !`,
              `Oublie le chiffre ${name}, garde les pépites !`,
              `Chut ${name}, on dira que c’était un test secret de l’appli.`,
              `Ton cerveau était clairement en mode week-end, ${name} !`,
              `Pas grave ${name} — demain on débarque avec un café triple !`,
              `Dossier classé secret défense pour ${name} — motus !`,
              `On glisse discrètement cette copie sous le tapis, ${name} ?`,
              `Même Einstein ratait parfois sa recette de pâtes, ${name} !`,
              `Allez ${name}, demain la remontada va faire du bruit !`,
            ],
    }),
  };
}

/**
 * Calcule une note scolaire authentique sur 20 (par demi-points, comme au lycée)
 * propre à la session jouée (Français ou English).
 */
export function computeCapsuleSchoolGrade(input: CapsuleGradingInput): CapsuleSchoolGrade {
  const {
    language,
    step1FirstTry,
    step1Mistakes,
    hasRareWord = true,
    step2FirstTry,
    step2Mistakes,
    hasBrainGym = true,
    step3FirstTry,
    step3OrderMistakes,
    step3Mistakes,
    step3FiftyFiftyUsed = false,
    hasFlashQuiz = true,
    step4CorrectCount,
    step4TotalCount,
    hasWordRecall,
    step6FirstTry = true,
    step6Mistakes,
    hasMatchingPairs = false,
    step7FirstTry = true,
    step7Mistakes,
    hasSpeedBlitz = false,
    step8FirstTry = true,
    step8Mistakes,
    hasWordSearch = false,
    step9FirstTry = true,
    step9Mistakes,
    step9Hints = 0,
    scrabbleHintsUsed = 0,
    scrabbleWrongAttempts = 0,
    scrabbleRevealedSolution = false,
    remarkSeed = '',
    userName,
  } = input;

  let deduction = 0;

  // Étape 1 : chaque tentative erronée retire 1 pt (1re) puis 0,75/1 pt cumulé exact (1 pt par erreur)
  const effectiveStep1Mistakes =
    typeof step1Mistakes === 'number' && step1Mistakes > 0
      ? Math.floor(step1Mistakes)
      : !step1FirstTry
        ? 1
        : 0;
  if (effectiveStep1Mistakes > 0) {
    deduction += effectiveStep1Mistakes * 1;
  }

  // Étape 2 : chaque lettre/choix erroné ou retournement direct sans répondre retire 1 pt (uniquement si tirée)
  if (hasRareWord) {
    const effectiveStep2Mistakes =
      typeof step2Mistakes === 'number' && step2Mistakes > 0
        ? Math.floor(step2Mistakes)
        : !step2FirstTry
          ? 1
          : 0;
    if (effectiveStep2Mistakes > 0) {
      deduction += effectiveStep2Mistakes * 1;
    }
  }

  // Étape 3 : séquence logique (pénalité progressive) OU élimination/grille (1 pt par erreur) + indice 50/50 (−0,5 pt)
  if (hasBrainGym) {
    if (typeof step3OrderMistakes === 'number' && step3OrderMistakes > 0) {
      deduction += computeOrderSequencePenalty(step3OrderMistakes);
    } else if (typeof step3Mistakes === 'number' && step3Mistakes > 0) {
      deduction += Math.floor(step3Mistakes) * 1;
    } else if (!step3FirstTry) {
      deduction += 1;
    }
    if (step3FiftyFiftyUsed) {
      deduction += 0.5;
    }
  }

  // Étape 6 (Rappel de mots) : chaque tentative incorrecte retire 1 pt
  if (hasWordRecall) {
    const effectiveStep6Mistakes =
      typeof step6Mistakes === 'number' && step6Mistakes > 0
        ? Math.floor(step6Mistakes)
        : !step6FirstTry
          ? 1
          : 0;
    if (effectiveStep6Mistakes > 0) {
      deduction += effectiveStep6Mistakes * 1;
    }
  }

  // Étape 7 (Coffre à Indices) : chaque code erroné retire 1 pt
  if (hasMatchingPairs) {
    const effectiveStep7Mistakes =
      typeof step7Mistakes === 'number' && step7Mistakes > 0
        ? Math.floor(step7Mistakes)
        : !step7FirstTry
          ? 1
          : 0;
    if (effectiveStep7Mistakes > 0) {
      deduction += effectiveStep7Mistakes * 1;
    }
  }

  // Étape 8 (Chrono-Flash) : chaque erreur ou délai expiré retire 1 pt
  if (hasSpeedBlitz) {
    const effectiveStep8Mistakes =
      typeof step8Mistakes === 'number' && step8Mistakes > 0
        ? Math.floor(step8Mistakes)
        : !step8FirstTry
          ? 1
          : 0;
    if (effectiveStep8Mistakes > 0) {
      deduction += effectiveStep8Mistakes * 1;
    }
  }

  // Étape 9 (Swap Chronologique Avant/Tournant/Après) : −1 pt par validation fausse, −0,5 pt par indice (plafond 6 pts)
  if (hasWordSearch) {
    const effectiveStep9Mistakes =
      typeof step9Mistakes === 'number' && step9Mistakes > 0
        ? Math.floor(step9Mistakes)
        : !step9FirstTry
          ? 1
          : 0;
    const effectiveStep9Hints =
      typeof step9Hints === 'number' && step9Hints > 0
        ? Math.floor(step9Hints)
        : 0;
    if (effectiveStep9Mistakes > 0 || effectiveStep9Hints > 0) {
      deduction += Math.min(6, effectiveStep9Mistakes * 1 + effectiveStep9Hints * 0.5);
    }
  }

  // Étape 4 (Swipe / Mythes / Dossiers) : chaque carte erronée retire 1 pt (uniquement si tirée dans les 5 jeux)
  if (hasFlashQuiz) {
    const wrongCards = Math.max(0, (step4TotalCount || 0) - (step4CorrectCount || 0));
    deduction += wrongCards * 1;
  }

  // Étape 5 (Scrabble climax) : chaque indice et chaque tentative complète incorrecte sont pénalisés
  const hintPenalty = computeScrabbleHintPenalty(scrabbleHintsUsed);
  const wrongAttemptPenalty = computeScrabbleWrongAttemptPenalty(scrabbleWrongAttempts);
  if (scrabbleRevealedSolution) {
    deduction += Math.max(3.5, hintPenalty) + wrongAttemptPenalty;
  } else {
    deduction += hintPenalty + wrongAttemptPenalty;
  }

  const rawScore = Math.max(0, Math.min(20, 20 - deduction));
  const roundedScore = Math.round(rawScore * 2) / 2;
  const { mention, appreciation } = getGradeMentionAndAppreciation(
    roundedScore,
    language,
    remarkSeed || `${step1FirstTry}-${step2FirstTry}-${step4CorrectCount}-${scrabbleHintsUsed}-${scrabbleWrongAttempts}`,
    userName
  );

  return {
    score: roundedScore,
    outOf: 20,
    mention,
    appreciation,
  };
}

export interface LanguageGradeSummary {
  language: ExpressionLanguage;
  count: number;
  average: number;
  best: number;
  mention: string;
  appreciation: string;
}

export interface MonthlyGradeCertificate {
  monthIndex: number; // 0 to 11
  year: number;
  fr: LanguageGradeSummary | null;
  en: LanguageGradeSummary | null;
  totalGraded: number;
}

/**
 * Calcule le bulletin / attestation mensuelle des notes moyennes par langue (FR et EN séparément).
 */
export function computeMonthlyGradeCertificate(
  capsules: CompletedCapsuleRecord[],
  year: number,
  monthIndex: number
): MonthlyGradeCertificate {
  const buckets: Record<ExpressionLanguage, number[]> = { fr: [], en: [] };

  for (const c of Array.isArray(capsules) ? capsules : []) {
    if (!c?.date || !c.schoolGrade || typeof c.schoolGrade.score !== 'number') continue;
    if (!Number.isFinite(c.schoolGrade.score)) continue;
    const parts = c.date.split('-');
    if (parts.length !== 3) continue;
    const rYear = parseInt(parts[0], 10);
    const rMonth = parseInt(parts[1], 10) - 1;
    if (rYear !== year || rMonth !== monthIndex) continue;

    const lang: ExpressionLanguage = c.language || c.expression?.lang || 'fr';
    buckets[lang === 'en' ? 'en' : 'fr'].push(c.schoolGrade.score);
  }

  const buildSummary = (lang: ExpressionLanguage): LanguageGradeSummary | null => {
    const scores = buckets[lang];
    if (scores.length === 0) return null;
    const sum = scores.reduce((acc, s) => acc + s, 0);
    const average = Math.round((sum / scores.length) * 10) / 10;
    const best = Math.max(...scores);
    const { mention, appreciation } = getGradeMentionAndAppreciation(average, lang);
    return {
      language: lang,
      count: scores.length,
      average,
      best,
      mention,
      appreciation,
    };
  };

  const fr = buildSummary('fr');
  const en = buildSummary('en');

  return {
    monthIndex,
    year,
    fr,
    en,
    totalGraded: buckets.fr.length + buckets.en.length,
  };
}

export function formatSchoolGradeScore(score: number, language: ExpressionLanguage = 'fr'): string {
  const formatted = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return language === 'en' ? formatted : formatted.replace('.', ',');
}
