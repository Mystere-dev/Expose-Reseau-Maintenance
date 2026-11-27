# Scénarios de test

Effectuer les scénarios natifs sur un téléphone ou un development build Android/iOS. Vérifier aussi les parcours Web pris en charge. Les tests de permissions doivent inclure le refus et, si possible, la révocation depuis les réglages.

## Parcours fonctionnels

1. **Démarrage hors ligne** — lancer l'application sans réseau; vérifier le tableau de bord et les onglets, puis confirmer qu'une nouvelle installation affiche des listes vides sans erreur.
2. **Équipements** — créer un équipement avec des coordonnées valides; le rechercher par nom, type et localisation; modifier ses informations; le désactiver et vérifier qu'il disparaît des listes actives sans perdre son historique.
3. **Validation des coordonnées** — refuser une latitude hors de `[-90, 90]`, une longitude hors de `[-180, 180]`, une seule coordonnée renseignée et des valeurs non numériques.
4. **Techniciens** — créer, modifier et désactiver un technicien. Sur mobile, autoriser les contacts, choisir un contact et vérifier que nom/téléphone sont préremplis sans création ni modification du contact source.
5. **Interventions** — créer une intervention avec un équipement et un technicien existants. Vérifier le refus des références manquantes et de la description vide; contrôler date, médias facultatifs et historique après redémarrage.
6. **Photos** — autoriser la caméra, capturer une photo avant et après, reprendre une photo, la conserver et vérifier son aperçu après fermeture/réouverture de l'application. Refuser la permission et vérifier que l'erreur est explicite.
7. **Mémo vocal** — autoriser le microphone, enregistrer puis arrêter un mémo; vérifier qu'il reste lisible après redémarrage. Vérifier qu'on ne peut pas fermer ou enregistrer l'intervention pendant un enregistrement actif. Refuser le microphone et vérifier le message.
8. **Planning** — créer une maintenance future et vérifier la date, l'heure, le type et le rappel; modifier puis supprimer la planification et vérifier l'annulation du rappel. Tester les statuts réalisée/annulée, une date passée et un refus de permission.
9. **Ressources appareil** — vérifier séparément l'état de connexion et l'accès Internet; refuser la localisation puis l'autoriser et vérifier l'affichage de la position disponible. Vérifier les marqueurs d'équipements géolocalisés.
10. **Intégrité et persistance** — redémarrer l'application et vérifier les enregistrements, relations et médias. Vérifier qu'un équipement/technicien lié à l'historique est archivé plutôt que supprimé.

## Vérifications automatisées

À exécuter depuis la racine du dépôt :

```bash
npx tsc --noEmit
npx eslint src/app src/components src/database src/services app.config.ts metro.config.js
npx expo-doctor
npx expo export --platform web
```

Le lint complet peut signaler la règle `react-hooks/set-state-in-effect` dans `src/hooks/use-color-scheme.web.ts`, préexistante dans le projet de démarrage. Documenter séparément tout échec lié à l'environnement. Les scénarios natifs et le build EAS ne sont pas remplacés par ces vérifications.
