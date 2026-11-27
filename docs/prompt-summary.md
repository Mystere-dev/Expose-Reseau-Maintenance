# Synthèse des consignes du projet

Ce document résume les demandes de réalisation; il ne reproduit pas mot à mot le texte source.

1. **Auditer avant modification** : examiner le projet Expo existant, ses routes et sa configuration, relever les écarts et conserver les travaux déjà présents.
2. **Construire une application de maintenance informatique** : fournir une application mobile Expo utilisable hors ligne, avec persistance SQLite et navigation Expo Router conservée.
3. **Couvrir les fonctions métier** : tableau de bord, gestion du parc, interventions associées aux équipements et techniciens, planning et statuts.
4. **Intégrer les ressources natives** : accès au carnet de contacts pour préremplissage, caméra et enregistrement audio pour les preuves, localisation, connectivité, cartes et rappels locaux; gérer les permissions et erreurs.
5. **Préserver les données** : créer des migrations SQLite, des relations et contraintes d'intégrité; conserver l'historique à l'archivage et stocker les médias localement.
6. **Préparer et documenter la livraison** : configurer Web et Android/EAS, fournir les instructions de configuration, les scénarios de validation et expliciter ce qui n'a pas été testé sur appareil ou compilé.

Les exemples de structure ou d'écran du texte d'origine ont été adaptés à l'arborescence réelle du dépôt, qui utilisait déjà une navigation racine Expo Router différente de celle d'un modèle à onglets standard.
