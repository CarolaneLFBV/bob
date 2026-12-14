# 📖 Guide des Commandes - Bob

Documentation complète de toutes les commandes disponibles pour Bob.

---

## 🤖 Botty, le persona (LLM local)

Quand on tague Botty, il répond avec son personnage : un « Directeur Général du Serveur » autoproclamé, froid et pince-sans-rire, qui clashe sur ce que la personne vient de dire. Les réponses sont générées par un modèle tournant en local sur le Mac d'Okeep : si le Mac est éteint, Botty ignore les tags (les notifications continuent depuis le VPS).

Garde-fous : pas de mentions ni de liens, pas de code (juste une piste pour les questions tech), pas d'attaques sur l'identité des gens, limite de 30 tags par heure et par personne.

**Mot-clé `[off]`** (Okeep uniquement) : `@Botty [off] ta question` → réponse sérieuse, hors personnage.

### `/botty-memoire`
Botty retient de courtes notes sur chaque personne qui le tague, pour varier ses réponses.

| Option | Description |
|---|---|
| *(aucune)* | Affiche ce que Botty sait de toi (visible par toi seul·e), avec un bouton pour tout effacer |
| `membre:` | Okeep uniquement : voir ou effacer la mémoire d'un autre membre |

### `/clone`
**Permissions requises** : Gérer le serveur (et réservé à Okeep)

| Sous-commande | Description |
|---|---|
| `interview` | Questions pour donner de la matière à Botty sur Okeep |
| `note texte:` | Ajouter une info sur Okeep |
| `oublier numero:` | Supprimer une info |
| `profil` | Voir le profil enregistré |
| `toggle actif:` | Couper ou réactiver les réponses de Botty (ouvert aux gestionnaires du serveur) |

---

## 📰 Publications automatiques

Les deux veilles sont publiées chaque jour à **9 h, heure de Paris** :

- **Tech Watch** : sélection Ars Technica, TechCrunch, Lobsters et GitHub Trending. Salon configuré dans `src/config/techwatch.ts`.
- **Apple News** : sélection MacRumors, 9to5Mac et Apple Newsroom, avec mention du rôle configuré dans `src/config/appleNews.ts`.

Ces publications n'ont pas de commande slash de configuration.

---

## ⚙️ Journaux d’activité

`/logs-setup` permet de configurer un salon, les types d'événements et les exclusions. Les gestionnaires présents sur cette installation couvrent les arrivées/départs, modifications/suppressions de messages, mouvements vocaux, changements de rôles/pseudos et bannissements/débannissements. Leur fonctionnement dépend des intents et permissions Discord nécessaires.

Les fichiers de `src/events/logs/` sont actuellement ignorés par Git ; un déploiement à partir du seul dépôt ne les inclut pas.

---

## 📰 Notifications Articles & Keepio

Bob annonce automatiquement dans le salon des annonces, avec `@here` :
- **Nouvel article** sur carolanelefebvre.com — uniquement à la première publication. Les brouillons, mises à jour et republications ne déclenchent rien (Bob lit le champ `announcedAt` des articles dans la base `portfolio`, vérifiée chaque minute).
- **Nouvelle version de Keepio iOS** sur l'App Store — vérifiée toutes les 10 minutes via l'API iTunes. Le cache d'Apple peut retarder la détection de quelques heures après la sortie.
- **Nouvelle version de Keepio Android** sur Google Play — vérifiée toutes les 10 minutes via l'API Google Play Developer, piste **production** uniquement (les tests fermés ne sont pas annoncés). La première mise en production sera annoncée.

**Configuration Android** (`.env.local`) :
1. Google Cloud Console : activer l'API *Google Play Android Developer*, créer un compte de service et télécharger sa clé JSON.
2. Play Console → Utilisateurs et autorisations : inviter l'e-mail du compte de service avec l'autorisation *Afficher les informations sur l'application* sur Keepio.
3. Renseigner `GOOGLE_PLAY_SERVICE_ACCOUNT_FILE` (chemin de la clé JSON, jamais commitée) et `KEEPIO_ANDROID_PACKAGE` (nom de package de Keepio), puis relancer `/notif-setup enable`.

### `/notif-setup`
**Configurer les notifications**

**Permissions requises** : Gérer le serveur

**Sous-commandes** :
| Sous-commande | Description |
|---------------|-------------|
| `enable channel:` | Active les notifications dans ce salon (mention `@here`) |
| `disable` | Désactive les notifications |
| `preview type:` | Affiche la notification du dernier article / de la version iOS ou Android actuelle, visible par vous seul et sans ping |
| `status` | Affiche la configuration |

**Exemples** :
```
/notif-setup enable channel:#📢・annonces
/notif-setup preview type:Dernier article
```

À l'activation, le dernier article et les versions actuelles de Keepio (iOS et Android) sont mémorisés : seules les publications suivantes sont annoncées.

**Depuis le serveur (sans Discord)** — même logique que `/notif-setup` :
```bash
bun src/scripts/notif-setup-now.ts check [--channel=<id>]   # diagnostic : MongoDB, App Store, Google Play, permissions
bun src/scripts/notif-setup-now.ts enable --channel=<id>    # activation
```

---

## 🎨 Guide des Couleurs Recommandées

Palette "Nature Fresh" utilisée par Bob :

```
#2ECC71  Vert Émeraude    → Succès
#27AE60  Vert Sapin       → Confirmation
#1ABC9C  Turquoise        → Informations
#16A085  Sarcelle         → Info secondaire
#F39C12  Orange Terre     → Attention
#E67E22  Orange Carotte   → Warning important
#D35400  Terracotta       → Erreurs
#8E44AD  Violet Aubergine → Événements spéciaux
#2980B9  Bleu Océan       → Informations
#ECF0F1  Blanc Nuage      → Neutre
```

---

## ⚙️ Permissions Requises pour Bob

Bob a besoin de ces permissions pour fonctionner correctement :

**Permissions globales** :
- ✅ Voir les salons
- ✅ Envoyer des messages
- ✅ Intégrer des liens
- ✅ Joindre des fichiers
- ✅ Lire l'historique des messages
- ✅ Utiliser des emojis externes
- ✅ Ajouter des réactions
- ✅ Mentionner @everyone et @here (pour les notifications d'articles et de Keepio)

**Intents activés** :
- ✅ Presence Intent
- ✅ Server Members Intent (journaux d'arrivées et de départs)
- ✅ Message Content Intent

---

## 🆘 Support et Dépannage

### Les commandes n'apparaissent pas
- Attends quelques minutes (Discord peut prendre du temps)
- Vérifie que Bob a la permission "Utiliser les commandes slash"
- Relance `bun run deploy` si nécessaire

## 📚 Ressources

- **Repository** : `/Users/carolanelefebvre/Developer/bots/discord-bot`
- **Documentation complète** : `README.md`
- **Guide de démarrage** : `QUICKSTART.md`
- **Base de données** : MongoDB Atlas

---

**Version** : 1.0.0
**Dernière mise à jour** : Novembre 2024
**Bot** : Bob
**Développé avec** : TypeScript + Bun + Discord.js + MongoDB
