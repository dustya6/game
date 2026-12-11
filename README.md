# 🏦 Business Tycoon

Un jeu vidéo de type **tycoon / simulateur** jouable dans le navigateur : tu incarnes un
businessman parti de rien. Travaille manuellement, achète des **business** (kiosque,
agence de trading, usine, banque...), spécule en **bourse** sur l'action MSTR et achète
des **biens immobiliers** (de la chambre d'étudiant à la tour de bureaux) qui te
rapportent des loyers passifs.

## Jouer

Ouvre simplement `index.html` dans un navigateur (Chrome, Firefox, Edge...).
Aucun serveur requis. La progression est sauvegardée automatiquement dans le
navigateur (localStorage).

## Fonctionnalités

- 💼 Clic manuel « Travailler » pour gagner tes premiers dollars
- 🏢 9 business acheatables en quantité, coût croissant (×1,15), revenus passifs /s
- 🏠 6 biens immobiliers achetables une fois, revenus de loyer /s
- 📈 Mini-jeu de trading : cours de l'action MSTR en temps réel avec graphique
- 📰 Événements aléatoires (bonus / malus)
- 🏆 Rangs de businessman selon le patrimoine (Stagiaire → Titan de l'immobilier)
- 💾 Sauvegarde automatique + bouton de réinitialisation

## Structure

- `index.html` — structure de la page
- `style.css` — thème sombre « business »
- `game.js` — logique complète du jeu
