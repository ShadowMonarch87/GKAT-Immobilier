#!/bin/bash
echo "=== GKAT Immobilier - Setup Base de données ==="

echo "1. Création des migrations..."
python manage.py makemigrations users biens avis contrats transactions visites documents litiges

echo "2. Application..."
python manage.py migrate

echo "3. Superutilisateur..."
python manage.py createsuperuser

echo "=== Terminé! Lancez: python manage.py runserver ==="
