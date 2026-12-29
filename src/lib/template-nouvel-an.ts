// Modèle « Nouvel An » proposé dans l'admin (serveur uniquement : contient les réponses).
const vote = (text: string) => ({ text, vote: true });
const est = (text: string, price: number, unit: string, emoji: string) => ({ text, price, unit, emoji, estimate: true });
const quiz = (text: string, choices: string[], correct: number) => ({ text, choices, correct });

export const TEMPLATE_NOUVEL_AN = {
  title: "Quiz du Nouvel An",
  theme: "nouvelan",
  mode: "enfants",
  final: false,
  boxes: 0,
  rounds: [
    {
      type: "quiz",
      title: "Spécial Nouvel An",
      rules: "Réponds vite : plus tu es rapide, plus tu gagnes de points !",
      timeLimitMs: 20000,
      questions: [
        quiz("Quel est l'autre nom du 31 décembre ?", ["La Saint-Nicolas", "La Saint-Sylvestre", "L'Épiphanie", "La Chandeleur"], 1),
        quiz("En Espagne, que mange-t-on aux 12 coups de minuit ?", ["12 huîtres", "12 chocolats", "12 olives", "12 grains de raisin"], 3),
        quiz("Dans quelle ville une boule lumineuse descend-elle à Times Square ?", ["New York", "Londres", "Las Vegas", "Sydney"], 0),
        quiz("Comment s'appelle le Nouvel An en Écosse ?", ["Samhain", "Burns Night", "Hogmanay", "Boxing Day"], 2),
        quiz("Quel sera l'animal de l'année chinoise 2027 ?", ["Le dragon", "La chèvre", "Le tigre", "Le lapin"], 1),
      ],
    },
    {
      type: "vote",
      title: "Qui de nous ?",
      rules: "Vote pour quelqu'un de la partie. Si tu votes comme la majorité, tu marques 1000 points !",
      timeLimitMs: 20000,
      questions: [
        vote("Qui abandonnera ses bonnes résolutions en premier ?"),
        vote("Qui sera le premier à s'endormir ce soir ?"),
        vote("Qui est toujours en retard ?"),
        vote("Qui danse le mieux ?"),
        vote("Qui passe le plus de temps sur son téléphone ?"),
        vote("Qui survivrait le plus longtemps sur une île déserte ?"),
      ],
    },
    {
      type: "estimation",
      title: "Estimation",
      rules: "Tape un nombre. Le plus proche gagne, même s'il dépasse !",
      timeLimitMs: 30000,
      questions: [
        est("Combien y a-t-il de minutes dans une journée ?", 1440, "minutes", "⏰"),
        est("Combien d'os a un adulte ?", 206, "os", "🦴"),
        est("En quelle année l'homme a-t-il marché sur la Lune pour la première fois ?", 1969, "", "🌕"),
        est("Combien mesure la tour Eiffel, antennes comprises ?", 330, "mètres", "🗼"),
      ],
    },
  ],
};
