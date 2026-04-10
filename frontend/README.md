# GKAT Immobilier — Frontend React

## Installation

```bash
npm install
cp .env.example .env
# Éditer .env : VITE_API_URL=http://localhost:8000
npm run dev
```

Ouvrir http://localhost:5173

## Structure

```
src/
├── App.jsx                    ← Routeur principal
├── main.jsx                   ← Point d'entrée
├── index.css                  ← Thème clair/sombre + styles globaux
├── context/
│   ├── AuthContext.jsx        ← Session utilisateur
│   └── ThemeContext.jsx       ← Thème clair/sombre
├── services/
│   └── api.js                 ← Tous les appels HTTP vers Django
├── utils/
│   └── helpers.js             ← Formatage, constantes, KUULA_ROOMS
├── hooks/
│   └── useBiens.js            ← Hook custom pour les biens
├── components/
│   ├── ui/index.jsx           ← Icon, Badge, Modal, Toast, Stars, Avatar, ThemeToggle
│   ├── layout/
│   │   ├── Navbar.jsx
│   │   └── Sidebar.jsx
│   ├── bien/
│   │   ├── BienCard.jsx
│   │   └── BienDetail.jsx     ← Modal avec Kuula 360°
│   ├── map/
│   │   └── PropertyMap.jsx    ← Leaflet + OpenStreetMap
│   └── viewer/
│       └── KuulaViewer.jsx    ← Iframe Kuula 360°
└── pages/
    ├── public/
    │   ├── HomePage.jsx
    │   ├── BiensPage.jsx
    │   └── CartePage.jsx
    ├── auth/
    │   ├── LoginPage.jsx
    │   └── RegisterPage.jsx
    └── dashboard/
        └── DashboardPage.jsx  ← Admin / Propriétaire / Client
```

## Configurer les visites Kuula

Dans `src/utils/helpers.js`, remplacer les `kuulaUrl` par vos propres URLs embed Kuula :

1. Kuula Dashboard → votre tour → **Share** → **Embed**
2. Copier `src="..."` de la balise iframe
3. Coller dans `KUULA_ROOMS[n].kuulaUrl`

## Thème clair / sombre

Le toggle est visible dans la Navbar, la Sidebar et la page Login.
La préférence est sauvegardée dans `localStorage` (clé `gkat-theme`).

## Cartes

Leaflet + OpenStreetMap — 100% gratuit, aucune clé API requise.
Centre par défaut : Lomé, Togo (6.1375, 1.2123).

## Commandes

```bash
npm run dev      # Développement (hot reload) → :5173
npm run build    # Build production → dist/
npm run preview  # Prévisualiser le build
```
