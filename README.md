# GKAT Immobilier — Plateforme Immobilière

Plateforme immobilière complète pour le marché togolais.
Backend Django REST + Frontend React Vite.

```
GKAT_Immobilier/
├── backend/    → API Django DRF (MySQL, JWT, Swagger)
└── frontend/   → React 18 + Vite + Leaflet + Kuula 360°
```

---

## Démarrage rapide

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env          # Remplir les variables
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver    # → http://localhost:8000
```

Swagger : http://localhost:8000/api/docs/

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:8000
npm run dev                   # → http://localhost:5173
```

### Comptes de démo

| Username       | Mot de passe | Rôle          |
|----------------|--------------|---------------|
| admin          | (createsuperuser) | Admin    |
| proprietaire   | test1234     | Propriétaire  |
| client         | test1234     | Acheteur      |

---

## Technologies

**Backend** : Django 4.2 · DRF · JWT · MySQL · drf-spectacular · Stripe · TOTP 2FA

**Frontend** : React 18 · Vite 5 · React Router 6 · Leaflet · Kuula 360°

---

© 2025 GKAT Immobilier — Lomé, Togo
