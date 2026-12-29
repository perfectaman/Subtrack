# Accès depuis l'iPhone

Votre ordinateur sert de serveur. [Tailscale](https://tailscale.com) crée un réseau privé et chiffré entre lui et votre téléphone. Aucun port n'est ouvert sur votre routeur et SubTrack n'est pas visible sur Internet.

## 1. Sur l'ordinateur

1. Installez Tailscale depuis <https://tailscale.com/download/windows> et connectez-vous.
2. Démarrez SubTrack avec `demarrer.cmd`, puis lancez `activer-iphone.cmd`.
3. Si un lien s'affiche, ouvrez-le et acceptez d'activer HTTPS.
4. Notez l'adresse affichée, du type `https://nom-du-pc.quelque-chose.ts.net`.

Le script règle `WEB_BIND=127.0.0.1` et `COOKIE_SECURE=true` dans `.env`. Ensuite, SubTrack n'est plus joignable en HTTP par le réseau local, seulement par Tailscale ou sur l'ordinateur lui-même.

Le nom de l'ordinateur et celui de votre réseau Tailscale apparaissent dans un registre public de certificats. Vos données et l'accès restent privés. Renommez l'ordinateur dans Tailscale si son nom révèle une information personnelle.

## 2. Sur l'iPhone

1. Installez Tailscale depuis l'App Store et connectez-vous avec **le même compte**.
2. Acceptez l'ajout de la configuration VPN et activez la connexion.
3. Ouvrez l'adresse dans Safari et connectez-vous à SubTrack.
4. Touchez Partager, puis « Sur l'écran d'accueil ».

## 3. Garder l'ordinateur disponible

- **Veille** : Paramètres Windows, Système, Alimentation. Choisissez « Jamais » pour la mise en veille sur secteur. L'écran peut s'éteindre.
- **Docker Desktop** : Settings, General, « Start Docker Desktop when you sign in to your computer ».
- **Tailscale** : clic droit sur l'icône près de l'horloge, Preferences, « Run unattended ».
- **Expiration** : une clé Tailscale expire après 180 jours par défaut. Reconnectez-vous à ce moment, ou désactivez l'expiration pour cet ordinateur dans la console Tailscale.

Après un redémarrage de Windows, il faut ouvrir une session pour que Docker Desktop reparte. SubTrack redémarre alors seul.

## Sécurité

- Protégez votre compte Tailscale par la double authentification : il donne accès à l'adresse de SubTrack.
- N'utilisez pas `tailscale funnel`, qui rend un service public.
- Téléphone perdu : retirez-le dans la console Tailscale, puis changez votre mot de passe SubTrack, ce qui ferme toutes les sessions.

## Revenir en arrière

Exécutez `tailscale serve reset`, remettez `COOKIE_SECURE=false` dans `.env`, puis relancez `demarrer.cmd`.
