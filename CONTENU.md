# 🎁 Remplir le contenu des épreuves

Tout le contenu est dans `src/content/` (un fichier JSON par épreuve). Après chaque modification :

```bash
npm run check:content
```

Il liste les fichiers manquants et les erreurs (mauvaise réponse hors des choix, prix invalide…).

> Dans les questions à 4 choix, `"correct"` est la **position** de la bonne réponse : `0` = 1er choix (▲ rouge),
> `1` = 2e (◆ bleu), `2` = 3e (● vert), `3` = 4e (■ jaune). Pense à varier la position.

## ✨ Le plus simple : créer un quiz depuis le site
Ouvre `/admin`, connecte-toi, puis pars d'un quiz vide ou d'une copie du jeu enfants / adultes. Musiques et photos
s'envoient depuis la page. Les fichiers ci-dessous ne servent qu'aux deux jeux de base.

## 🧠 Quiz sur tonton — `quiz-tonton.json`
Déjà rempli et validé.

## 🎵 Blind test — `blindtest.json` (enfants) et `blindtest-adultes.json`
Rempli : 10 morceaux enfants dans `public/audio/blindtest/enfant/`, 7 adultes dans `public/audio/blindtest/adulte/`
(les noms de fichiers d'origine sont gardés, l'URL est encodée par la télé).
- `choices` = les 4 titres, `correct` = position du bon.
- `start` = seconde de départ de l'extrait (calée sur le moment où le morceau démarre vraiment, après
  l'intro du clip) : à ajuster à l'oreille si besoin.
Le son est joué **par la télé uniquement**. Si la télé affiche « 🔊 Activer le son », clique dessus.
Le blind test adultes sera branché avec le mode adultes.

## 👀 Mémoire — `memoire.json`
2 séries (`sets`) de 10 objets (emoji + nom), chacune avec sa question (`"set": 0` ou `1`) :
1. Les objets (guitare, pizza…) ; 2. Les persos d'anime (Naruto, Luffy, Goku…).
Déroulé pour chaque série : écran d'annonce → l'animateur clique **Lancer** → 20 s pour mémoriser
(`displayMs`) → tout disparaît → **À la question**. Tu peux ajouter une série ou des questions par série.

## 💶 Juste prix — `justeprix.json`
Prix en **euros entiers**. ⚠️ **Vérifie les prix** avant le jour J, ce sont des estimations.
Tu peux ajouter une photo avec `"image": "/photos/justeprix/xxx.jpg"` (sinon l'emoji est affiché).
Points : le plus proche sans dépasser 1000, puis 700, 500, 350, 250, 150, 100 ; dépassé = 0.
Même prix proposé = mêmes points (deux 1ers ex aequo ont 1000 chacun, le suivant 700).

## 🕵️ Qui est-ce ? — `quiestce.json`
Rempli : 5 photos dans `public/photos/quiestce/`, nommées par la personne (= la bonne réponse).
La photo apparaît très floue et devient nette à la fin du chrono. Elle n'est affichée que sur la télé.

## 🍷 Mode adultes — `programme-adultes.json`
Épreuves : blind test adultes → quiz de Noël → bébé mystère. Pas de finale ni de box : on termine sur la
gagnante (femmes) et le gagnant (hommes).
- **Quiz de Noël** (`quiz-noel.json`) : 8 questions sur la famille.
- **Bébé mystère** (`bebe-mystere.json`) : photos de bébé des adultes dans `public/photos/bebe/`, nommées
  rempli : 12 photos, nommées par le prénom du bébé (= la bonne réponse).

## 💣 Finale et 🎁 box — `programme-enfants.json`
- `rounds` : l'ordre des épreuves (tu peux en retirer une).
- `final` : 20 boutons, 6 bombes, le dernier survivant +3000, le dernier éliminé +1500.
  Le dernier du classement commence.
- `boxes` : nombre de box (7). Le classement donne l'ordre de choix.

## Plan B (bouton ⚙ sur la télé)
- **Sauter cette épreuve** (son ou photos qui ne marchent pas), **Aller à la finale**, **Aller aux box**.
- Pendant la finale et les box, l'animateur peut cliquer sur la télé à la place d'un joueur
  dont le téléphone est en panne.
