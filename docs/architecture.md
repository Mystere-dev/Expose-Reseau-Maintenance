# Architecture et modèle de données

## Architecture applicative

- `src/app/` contient les routes Expo Router : tableau de bord, équipements, interventions, planning et équipe/ressources.
- `src/components/` regroupe l'interface partagée, les onglets, la carte et les contrôles de capture multimédia.
- `src/database/` initialise SQLite, applique les migrations et expose les opérations métier paramétrées.
- `src/services/` conserve les photos et fichiers audio dans le répertoire Documents de l'application.
- Les données métier et les fichiers restent sur l'appareil. Aucun compte, serveur distant ou mécanisme de synchronisation n'est configuré.

Le layout racine fournit la connexion SQLite avec `SQLiteProvider`. `initializeDatabase` active les clés étrangères, applique les migrations de façon versionnée et échoue explicitement si la base est plus récente que l'application. Les onglets natifs sont utilisés sur mobile; une présentation adaptée est fournie sur Web.

## Modèle relationnel

| Table | Champs principaux | Contraintes et rôle |
|---|---|---|
| `equipements` | `nom`, `type`, `localisation`, `date_installation`, `ip`, `latitude`, `longitude`, `statut`, `active` | Coordonnées absentes ensemble ou dans les plages latitude/longitude valides. `active=0` archive sans effacer l'historique. |
| `techniciens` | `nom`, `specialite`, `telephone`, `contact_source_id`, `active` | `contact_source_id` est facultatif; la sélection d'un contact ne modifie pas le carnet. |
| `interventions` | `equipement_id`, `technicien_id`, `date`, `description`, `photo_avant_path`, `photo_apres_path`, `audio_path` | Références protégées par clés étrangères `ON DELETE RESTRICT`; médias stockés comme URI de fichiers locaux. |
| `maintenance_planifiee` | `equipement_id`, `date`, `heure`, `type`, `commentaire`, `statut`, `notification_id` | Types et statuts contraints; l'identifiant de notification locale est facultatif. |

Les suppressions de techniciens et équipements sont des désactivations logiques afin de préserver les interventions et planifications existantes. Les dates sont enregistrées au format `AAAA-MM-JJ`, l'heure au format `HH:MM`. Les entrées utilisateur passent par des requêtes SQLite paramétrées.

## Migrations

- Version 1 : tables, clés étrangères, contraintes et index initiaux.
- Version 2 : ajout de l'heure sur les maintenances planifiées.
- Version 3 : triggers de validation des coordonnées en insertion et mise à jour.

Une mise à niveau conserve les données; le démarrage ne supprime pas la base. Les migrations peuvent être testées en supprimant uniquement la base de développement ou en ouvrant une copie de sauvegarde sur une version antérieure de l'application.

## Ressources natives

Contacts, caméra, microphone, localisation, notifications et cartes sont sollicités au moment où l'utilisateur accède à la fonction. Les photos et enregistrements sont copiés sous `Documents/maintenance-media/`; leur URI est ensuite conservée dans SQLite. Le Web fournit une navigation utilisable mais ne remplace pas les validations des modules natifs.

La clé Google Maps Android est lue depuis `GOOGLE_MAPS_ANDROID_API_KEY` au moment de la configuration native. Elle doit être restreinte au package et au certificat du binaire, et ne doit pas être enregistrée dans Git.
