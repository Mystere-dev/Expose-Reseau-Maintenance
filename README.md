# Maintenance Parc Informatique

Application mobile universitaire de planification et de suivi de maintenance d'un parc informatique. Les données métier et les médias restent sur l'appareil; les opérations principales ne nécessitent pas Internet.

## Technologies

- Expo SDK 58, React Native 0.88 et TypeScript
- Expo Router avec onglets natifs sur mobile et navigation Web adaptée
- `expo-sqlite` pour la base relationnelle locale
- Contacts, caméra, audio, fichiers, localisation, réseau, notifications et cartes Expo/React Native
- EAS Build pour préparer un APK Android autonome

## Prérequis et lancement

- Node.js compatible avec Expo SDK 58 et npm
- Android Studio/émulateur ou téléphone Android pour les fonctions natives

```bash
npm ci
npx expo install --check
npx expo start
npx expo start --android
npx expo start --web
npx expo lint
npx tsc --noEmit
npx expo-doctor
```

Le profil EAS `preview` génère un APK Android installable :

```bash
npx eas-cli@latest build --platform android --profile preview
```

Le correctif Metro nécessaire au worker SQLite sous Web est inclus dans la version SDK 58; aucun patch local ni script `postinstall` n'est requis.

Les permissions Contacts, caméra, microphone, localisation et notifications sont demandées au moment de l'utilisation. Les fonctions natives doivent être testées sur un appareil ou un development build; un rendu Web ne remplace pas ces vérifications.

## Fonctionnalités

- Tableau de bord alimenté par les données SQLite.
- Équipements : création, consultation, mise à jour, recherche et désactivation avec conservation de l'historique.
- Techniciens : création, édition, désactivation et préremplissage depuis un contact choisi sans modifier le carnet.
- Interventions : association équipement-technicien, date et type préventif/curatif, description, photos avant/après et mémo vocal.
- Planning : création avec sélection d'un équipement et d'un technicien actifs, modification, statuts, suppression confirmée et rappel de notification locale.
- Onglet Réseau : état réseau en direct, position du technicien et carte des équipements géolocalisés. La connectivité ne déclenche pas de synchronisation : aucun serveur n'est configuré.
- Profil de démonstration : aperçu, modification temporaire des informations, changement de mot de passe simulé et déconnexion fictive (aucun compte ni authentification).

## Architecture

```text
src/app/_layout.tsx      Root Layout, fournisseurs SQLite et thème
src/app/(tabs)/          Groupe des routes à onglets Expo Router
  _layout.tsx            Configuration des onglets natifs et Web
  index.tsx              Accueil
  explore.tsx             Équipe
  equipment.tsx           Parc
  interventions.tsx      Interventions
  planning.tsx            Planning
  connectivity.tsx        Réseau et cartographie
  profile.tsx             Profil
src/components/          Composants d'interface et de capture média
src/database/            Initialisation SQLite, migrations, types et accès CRUD
src/services/            Stockage persistant des médias
assets/                  Icônes et images de l'application
app.json                 Identité Expo et plugins natifs
app.config.ts            Ajout conditionnel de la clé Maps depuis l'environnement
eas.json                 Profils EAS development, preview APK et production AAB
```

## Schéma SQLite

- `equipements` — inventaire, état, IP et coordonnées; `active=0` désactive sans détruire.
- `techniciens` — informations minimales et identRemove-Item -Force package-lock.jsonifiant de contact facultatif.
- `interventions` — références vers équipement et technicien, description et chemins de preuve.
- `maintenance_planifiee` — équipement, technicien responsable, date/heure, type, commentaire, statut et identifiant de rappel.

Les clés étrangères sont activées à l'ouverture. Les références utilisent `ON DELETE RESTRICT`; l'initialisation est versionnée et ne réinitialise pas la base au démarrage.

## Cartes Google Maps

1. Créez un projet Google Cloud et activez **Maps SDK for Android** et **Maps SDK for iOS**.
2. Créez une clé API distincte pour Android et iOS, restreintes aux applications et au package/bundle `cd.upl.maintenanceparcinformatique` ainsi qu'aux services Google Maps appropriés.
3. Configurez `GOOGLE_MAPS_ANDROID_API_KEY` et `GOOGLE_MAPS_IOS_API_KEY` dans l'environnement local ou EAS utilisé pour la compilation. Ne placez aucune clé dans `app.json`, le code source ou Git.
4. Reconstruisez le binaire après changement de configuration. Android et iOS utiliseront Google Maps avec leur clé; iOS utilise Apple Plans si aucune clé Google iOS n'est fournie. Les cartes autonomes ne sont pas déclarées validées tant qu'elles n'ont pas été vérifiées sur un appareil.

La carte Web utilise l'intégration Google Maps. Une clé restreinte reste visible dans le binaire client; protégez-la par les restrictions d'application et de services Google appropriées.

## APK Android avec EAS

Le profil `preview` est configuré pour générer un APK installable :

```bash
npx eas-cli@latest build -p android --profile preview
```

La première compilation peut nécessiter un compte Expo, l'association du projet à EAS et des identifiants de signature. Après le build, installez l'APK téléchargé sur un appareil Android et vérifiez les permissions, SQLite, médias, carte et rappels locaux. Cette configuration ne signifie pas qu'un build a déjà été lancé ou publié.

## Tests et limites

- Lint complet : le dépôt de départ contient une erreur existante dans `src/hooks/use-color-scheme.web.ts`; les fichiers métier peuvent être lintés séparément.
- TypeScript, Expo Doctor et validation sur appareil doivent être exécutés avant livraison.
- Contacts réels, GPS, capture, enregistrement/lecture audio, affichage de notifications et carte autonome nécessitent un appareil et les permissions correspondantes.
- Les données et médias sont locaux : la désinstallation supprime les données de l'application. Aucun serveur ni sauvegarde cloud n'est configuré.
- La notification locale dépend des permissions et des règles d'économie d'énergie du système; son déclenchement n'est pas garanti.

## Documentation complémentaire

- [Architecture et modèle de données](./docs/architecture.md)
- [Scénarios de test](./docs/test-scenarios.md)
- [Synthèse des consignes du projet](./docs/prompt-summary.md)

## Démonstration conseillée

1. Créer un équipement avec des coordonnées, puis un technicien manuel ou importé.
2. Créer une intervention avec une photo avant/après et un court mémo vocal.
3. Planifier une maintenance future et vérifier son statut et son rappel local.
4. Couper le réseau pour vérifier que les listes et opérations SQLite restent disponibles.
5. Accorder la localisation et vérifier le marqueur du technicien ainsi que les équipements géolocalisés.
