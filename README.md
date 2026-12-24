# TiiBnTick Landing

Hub central Next.js de l'écosystème TiiBnTick.

## Démarrage

```bash
cp .env.example .env.local
npm install
npm run dev
```

Ouvre [http://localhost:3010](http://localhost:3010) — redirige vers `/fr` par défaut.

## Structure

- `/` — Page principale
- `/start` — Choix du type de compte → inscription plateforme
- `/login` — Hub de connexion par plateforme
- `/platforms/[slug]` — Landing dédiée (link, go, agency, point, market)
- `/admin` — Plateforme d'administration TiiBnTick (voir ci-dessous ; accessible depuis `/login`)

## i18n

Locales : `fr` (défaut), `en` — fichiers dans `messages/`.

## Configuration

Toutes les URLs externes sont dans `.env.local` (voir `.env.example`).

Thème Noël : `NEXT_PUBLIC_SEASONAL_THEME=noel` (vide pour désactiver).

## Plateforme d'administration (`/{fr|en}/admin`)

Console réservée aux administrateurs de TiiBnTick (rôle `TNT_ADMIN`), qui parle directement au Core.
Elle implémente `tiibntick-core/docs/plateforme-administration/specifications.md` : validations (livreurs, points relais, agences),
livraisons et annonces, argent (séquestres, dettes, comptabilité), journal d'audit, administrateurs, clients plateforme et clés d'API,
rôles, seuils et options, notifications, textes et traductions, modération.

**Architecture.** Le navigateur ne voit jamais la clé du client plateforme ni le jeton du Core :

- `app/api/admin/auth/*` — connexion (identifiants → choix d'espace → code à deux facteurs), déconnexion, session. Le compte doit figurer
  au registre des administrateurs (`GET /api/v1/admin/platform-admins` répond 200), sinon la connexion est refusée.
- `app/api/admin/core/[...path]` — proxy même origine vers le Core : ajoute le jeton, le rafraîchit avant expiration, refuse les
  requêtes inter-sites, n'accepte que les chemins `api/…`.
- La session est un cookie `httpOnly` chiffré (AES-256-GCM), découpé en morceaux (`tnt_adm.N`).
- Pages dans `app/[locale]/admin/(console)/…` (garde de session), composants dans `components/admin/`, textes dans
  `messages/admin.fr.json` et `messages/admin.en.json` (mêmes clés dans les deux fichiers).

**Variables d'environnement (serveur uniquement, jamais `NEXT_PUBLIC_`)** — voir `.env.example` :

| Variable | Rôle |
|---|---|
| `TNT_CORE_URL` | URL du Core, sans « / » final |
| `TNT_ADMIN_CLIENT_ID` / `TNT_ADMIN_API_KEY` | client plateforme « Administrator » (DEV ou PROD) |
| `ADMIN_SESSION_SECRET` | clé de chiffrement du cookie, 32 caractères minimum (`openssl rand -hex 32`) |
| `ADMIN_SESSION_MAX_AGE_HOURS` | durée de session (défaut 8) |
| `ADMIN_IDLE_WARN_SECONDS` | inactivité avant la fenêtre « Toujours là ? » (défaut 600 = 10 min) |
| `ADMIN_IDLE_LOGOUT_SECONDS` | inactivité avant la déconnexion automatique (défaut 1800 = 30 min) |
| `ADMIN_COOKIE_SECURE` | `true` en HTTPS, `false` seulement en HTTP local |

`.env.local` (dev) et `.env.production` (prod) sont ignorés par git : les secrets n'y entrent jamais.
En production, ces variables doivent être injectées **à l'exécution** du conteneur (`env_file` / `environment`) ;
les `NEXT_PUBLIC_*` sont figées au build.

## Mode sombre

Clair, système ou sombre : le choix (icônes soleil / écran / lune, dans la barre du site et l'en-tête de la console) est mémorisé dans `localStorage` (`tnt-theme`) et appliqué avant le premier affichage par un petit script du `<head>` (`lib/theme.ts`), donc sans éclair blanc. Le site vitrine passe par des variables CSS (`app/globals.css`, classe `dark` sur `<html>`) ; la console par ses jetons `--adm-*` (`admin.css`) ; la maquette 3D change de palette et d'éclairage (`components/home/hero3d/colors.ts`).

## Session de l'administrateur : maintien et inactivité

- Tant que la personne est active, le jeton d'accès est renouvelé avec le jeton de rafraîchissement (au plus toutes les 2 minutes, quand il reste moins de 5 minutes de validité : `POST /api/admin/auth/session/touch`). Les appels de fond ne comptent pas comme de l'activité.
- Après 10 minutes sans activité, une fenêtre fige la page et affiche le temps connecté, le temps d'inactivité et un compte à rebours ; elle propose « Rester connecté » ou « Se déconnecter ». L'afficher ne déconnecte pas.
- Après 30 minutes sans activité, la déconnexion est automatique (fenêtre affichée ou non). Le serveur applique la même règle au cookie (30 min + 1 min de tolérance), même si l'onglet est fermé ou le poste en veille.
- Plusieurs onglets : l'activité et la déconnexion se propagent entre eux.
