═══════════════════════════════════════════════════
  GKAT Immobilier — Mise à jour de la base MySQL
═══════════════════════════════════════════════════

Si vous avez l'erreur "Unknown column 'latitude'" ou 
"Unknown column 'quartier'" ou "Unknown column 'kuula_url'" :

  cd GKAT_Immobilier/backend

  python manage.py migrate biens
  python manage.py migrate users
  python manage.py migrate visites

  python manage.py runserver

───────────────────────────────────────────────────
  Ces migrations ajoutent les colonnes manquantes :

  migrate biens  → quartier, nombre_sdb, kuula_url,
                   latitude, longitude
                   statut DEFAULT = DISPONIBLE

  migrate users  → table users_notification

  migrate visites → tables visites_reservation,
                    visites_disponibilitesbien
───────────────────────────────────────────────────
  PREMIÈRE INSTALLATION (base vide)
───────────────────────────────────────────────────

  python manage.py makemigrations users biens avis contrats transactions visites documents litiges
  python manage.py migrate
  python manage.py createsuperuser
  python manage.py runserver

═══════════════════════════════════════════════════
