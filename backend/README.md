# GKAT Immobilier — Backend Django

## Installation

```bash
pip install -r requirements.txt
cp .env.example .env
# Créer la DB MySQL puis :
python manage.py makemigrations users biens avis contrats transactions visites documents litiges
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

## URLs importantes
- Swagger : http://localhost:8000/api/docs/
- ReDoc   : http://localhost:8000/api/redoc/
- Admin   : http://localhost:8000/admin/

## Apps
- `apps/users`        — Auth JWT, 2FA TOTP, profils
- `apps/biens`        — Biens immobiliers, photos, favoris
- `apps/avis`         — Avis vérifiés (visite effectuée requise)
- `apps/visites`      — Visites physiques
- `apps/transactions` — Paiements Stripe, escrow
- `apps/contrats`     — Contrats vente/location
- `apps/documents`    — Documents
- `apps/litiges`      — Gestion des litiges

## Rôles : ADMIN · PROPRIETAIRE · CLIENT_ACHETEUR · CLIENT_LOCATAIRE · AGENT_IMMOBILIER · COMPTABLE

© 2025 GKAT Immobilier

## Nouvelles migrations (après mise à jour)

```bash
# Après avoir mis à jour le code, relancer les migrations :
python manage.py makemigrations users visites
python manage.py migrate
```

## Nouveaux endpoints

| Endpoint | Description |
|---|---|
| `GET /api/notifications/` | Mes notifications |
| `GET /api/notifications/count/` | Nombre de notifs non lues |
| `POST /api/notifications/lire-tout/` | Marquer tout comme lu |
| `GET /api/reservations/` | Mes réservations |
| `POST /api/reservations/` | Créer une réservation (calendrier Airbnb) |
| `GET /api/reservations/biens/<id>/disponibilite/` | Dates occupées d'un bien |
| `GET /api/analytics/admin/` | Analytics admin (ECharts) |
| `GET /api/analytics/proprietaire/` | Analytics propriétaire (ECharts) |
| `GET /api/analytics/client/` | Analytics client (ECharts) |
| `POST /api/auth/register/` | Inscription (rôle CLIENT unifié) |

## Rôles utilisateurs (v2)

- `ADMIN` — Administration complète
- `PROPRIETAIRE` — Gère ses biens, reçoit des réservations
- `CLIENT` — Acheteur + Locataire fusionnés (recherche, réserve, visite, achète)
