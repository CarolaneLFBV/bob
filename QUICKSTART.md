# 🚀 Guide de Démarrage Rapide

## Étape 1 : Configuration Discord

### Créer l'application Discord

1. Allez sur https://discord.com/developers/applications
2. Cliquez sur "New Application"
3. Nommez votre bot (ex: "Mon Bot Communautaire")
4. Allez dans l'onglet "Bot"
5. Cliquez sur "Reset Token" et **copiez le token** (vous ne pourrez le voir qu'une fois !)

### Récupérer le Client ID

1. Retournez sur l'onglet "General Information"
2. Copiez l'"Application ID" (c'est votre CLIENT_ID)

### Activer les Intents nécessaires

Dans l'onglet "Bot", activez ces intents :
- ✅ Presence Intent
- ✅ Server Members Intent
- ✅ Message Content Intent

### Inviter le bot sur votre serveur

Remplacez `YOUR_CLIENT_ID` par votre Application ID :
```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=8&scope=bot%20applications.commands
```

## Étape 2 : Configuration MongoDB

### Option A : MongoDB Local

```bash
# macOS
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community

# Windows (téléchargez depuis mongodb.com)
# Linux
sudo apt-get install mongodb
sudo systemctl start mongod
```

### Option B : MongoDB Atlas (Cloud - Gratuit)

1. Allez sur https://www.mongodb.com/cloud/atlas
2. Créez un compte gratuit
3. Créez un cluster (M0 Free)
4. Créez un utilisateur de base de données
5. Whitelist votre IP (ou 0.0.0.0/0 pour tout autoriser)
6. Copiez votre Connection String

Exemple de connection string :
```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/discord-bot?retryWrites=true&w=majority
```

## Étape 3 : Configuration du projet

### 1. Configurer l'environnement

Éditez `.env.local` :

```env
DISCORD_TOKEN=votre_token_copie_etape_1
DISCORD_CLIENT_ID=votre_application_id_etape_1
MONGODB_URI=mongodb://localhost:27017/discord-bot  # ou votre Atlas URI
NODE_ENV=development
```

### 2. Déployer les commandes

```bash
bun run deploy
```

Vous devriez voir :
```
✅ Loaded command: clone
✅ Successfully deployed N global commands!
```

### 3. Lancer le bot

```bash
bun run dev
```

Vous devriez voir :
```
✅ MongoDB connected successfully
✅ Loaded N commands
✅ Logged in as YourBot#1234
```

## Étape 4 : Configuration sur Discord

### Activer les notifications

Depuis le serveur (il n'y a pas de commande slash) :

```bash
bun src/scripts/notif-setup-now.ts check --channel=<id>
bun src/scripts/notif-setup-now.ts enable --channel=<id>
```

## ✅ Test du bot

## 🐛 Dépannage

### Le bot ne se connecte pas

- Vérifiez que le token est correct dans `.env.local`
- Vérifiez que MongoDB est démarré
- Regardez les logs dans le terminal

### Les commandes n'apparaissent pas

- Lancez `bun run deploy` à nouveau
- Attendez quelques minutes (Discord peut mettre du temps à synchroniser)
- Vérifiez que le bot a les permissions "applications.commands"

## 📚 Prochaines étapes

Votre bot est maintenant fonctionnel ! Vous pouvez :

- Ajouter plus de commandes dans `src/commands/`
- Ajouter des événements dans `src/events/`
- Implémenter le système de stats (nombre de messages, top emotes)
- Ajouter un système de logs
- Ajouter un système de modération automatique

Consultez le README.md pour plus de détails sur le développement !
