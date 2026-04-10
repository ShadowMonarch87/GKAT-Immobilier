# Migration Guide — Modèles mis à jour

## Commandes à exécuter après mise à jour du code

```bash
cd GKAT_Immobilier/backend

# Créer les migrations
python manage.py makemigrations biens --name="remove_validation_add_kuula_quartier_sdb"
python manage.py makemigrations users --name="add_notifications"
python manage.py makemigrations visites --name="add_reservations"

# Appliquer
python manage.py migrate

# Relancer
python manage.py runserver
```

## Résumé des changements de modèles

### BienImmobilier
| Champ        | Avant                 | Après                    |
|--------------|-----------------------|--------------------------|
| code_postal  | CharField(10)         | **SUPPRIMÉ**             |
| quartier     | ❌                    | CharField(200, blank)    |
| nombre_sdb   | ❌                    | IntegerField(default=1)  |
| kuula_url    | ❌                    | URLField(blank)          |
| statut       | default=EN_ATTENTE... | **default=DISPONIBLE**   |
| valide_par   | ForeignKey(User)      | **SUPPRIMÉ**             |
| date_validation | DateField(null)    | **SUPPRIMÉ**             |

### StatutBien (choices)
| Valeur               | Avant | Après    |
|----------------------|-------|----------|
| EN_ATTENTE_VALIDATION | ✅   | **❌ SUPPRIMÉ** |
| VALIDE               | ✅    | **❌ SUPPRIMÉ** |
| REFUSE               | ✅    | **❌ SUPPRIMÉ** |
| DISPONIBLE           | ✅    | ✅ (nouveau défaut) |
| VENDU, LOUE, etc.    | ✅    | ✅ inchangés |

### Nouveaux modèles
- `Notification` (apps/users)
- `Reservation` + `DisponibiliteBien` (apps/visites)

## Comptes de démo

```bash
python manage.py shell
```
```python
from apps.users.models import Utilisateur, Role, StatutCompte
from apps.users.models import ProfilProprietaire, ProfilClient, TypeClient

# Propriétaire
p = Utilisateur.objects.create_user(
    username='proprio', password='gkat1234',
    first_name='Sophie', last_name='Durand',
    email='sophie@gkat.tg',
    role=Role.PROPRIETAIRE, statut_compte=StatutCompte.ACTIF
)
ProfilProprietaire.objects.create(utilisateur=p)

# Client
c = Utilisateur.objects.create_user(
    username='client', password='gkat1234',
    first_name='Marc', last_name='Leblanc',
    email='marc@gkat.tg',
    role=Role.CLIENT, statut_compte=StatutCompte.ACTIF
)
ProfilClient.objects.create(utilisateur=c, type_client=TypeClient.ACHETEUR)
print("✓ Comptes créés")
exit()
```
