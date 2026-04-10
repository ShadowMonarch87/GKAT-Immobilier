from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('biens', '__first__'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Contrat',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('type_contrat', models.CharField(max_length=10, choices=[('VENTE', 'Vente'), ('LOCATION', 'Location')])),
                ('date_creation', models.DateField(auto_now_add=True)),
                ('date_debut', models.DateField()),
                ('date_fin', models.DateField(null=True, blank=True)),
                ('montant_total', models.DecimalField(max_digits=12, decimal_places=2)),
                ('conditions', models.TextField(blank=True)),
                ('statut', models.CharField(
                    max_length=40,
                    choices=[
                        ('BROUILLON', 'Brouillon'),
                        ('EN_ATTENTE_SIGNATURE_CLIENT', 'En attente signature client'),
                        ('EN_ATTENTE_SIGNATURE_PROPRIETAIRE', 'En attente signature propriétaire'),
                        ('SIGNE', 'Signé'),
                        ('ANNULE', 'Annulé'),
                        ('RESILIE', 'Résilié'),
                    ],
                    default='BROUILLON',
                )),
                ('document_signe', models.FileField(upload_to='contrats/signes/', blank=True)),
                ('bien', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='contrats', to='biens.bienimmobilier')),
                ('client', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='contrats_client', to=settings.AUTH_USER_MODEL)),
                ('proprietaire', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='contrats_proprietaire', to=settings.AUTH_USER_MODEL)),
                ('agent', models.ForeignKey(null=True, blank=True, on_delete=django.db.models.deletion.SET_NULL, related_name='contrats_agent', to=settings.AUTH_USER_MODEL)),
                ('admin_validateur', models.ForeignKey(null=True, blank=True, on_delete=django.db.models.deletion.SET_NULL, related_name='contrats_valides', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Contrat',
                'ordering': ['-date_creation'],
            },
        ),
        migrations.CreateModel(
            name='ContratVente',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('type_vente', models.CharField(
                    max_length=20,
                    choices=[
                        ('PARTICULIER', 'Particulier'),
                        ('PROFESSIONNEL', 'Professionnel'),
                        ('VIAGER', 'Viager'),
                        ('AUX_ENCHERES', 'Aux enchères'),
                        ('VEFA', 'VEFA'),
                    ],
                    default='PARTICULIER',
                )),
                ('date_acte_vente', models.DateField(null=True, blank=True)),
                ('montant_compromis', models.DecimalField(max_digits=12, decimal_places=2, default=0)),
                ('date_compromis', models.DateField(null=True, blank=True)),
                ('contrat', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='detail_vente', to='contrats.contrat')),
            ],
            options={
                'verbose_name': 'Détail Vente',
            },
        ),
        migrations.CreateModel(
            name='ContratLocation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('type_location', models.CharField(
                    max_length=20,
                    choices=[
                        ('VIDE', 'Vide'),
                        ('MEUBLE', 'Meublé'),
                        ('SAISONNIERE', 'Saisonnière'),
                        ('PROFESSIONNELLE', 'Professionnelle'),
                    ],
                    default='VIDE',
                )),
                ('duree_minimale', models.IntegerField(default=12)),
                ('caution', models.DecimalField(max_digits=10, decimal_places=2, default=0)),
                ('loyer_hc', models.DecimalField(max_digits=8, decimal_places=2)),
                ('charges', models.DecimalField(max_digits=8, decimal_places=2, default=0)),
                ('depot_garantie', models.DecimalField(max_digits=10, decimal_places=2, default=0)),
                ('date_etat_des_lieux', models.DateField(null=True, blank=True)),
                ('contrat', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='detail_location', to='contrats.contrat')),
            ],
            options={
                'verbose_name': 'Détail Location',
            },
        ),
    ]
