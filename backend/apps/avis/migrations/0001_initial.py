from django.conf import settings
from django.db import migrations, models
import django.core.validators
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('biens', '__first__'),
        ('visites', '__first__'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='AvisBien',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('note', models.IntegerField(validators=[django.core.validators.MinValueValidator(1), django.core.validators.MaxValueValidator(5)], verbose_name='Note (1–5 étoiles)')),
                ('titre', models.CharField(max_length=120, blank=True)),
                ('commentaire', models.TextField()),
                ('statut', models.CharField(
                    max_length=20,
                    choices=[
                        ('PUBLIE', 'Publié'),
                        ('EN_ATTENTE', 'En attente de modération'),
                        ('MASQUE', 'Masqué par admin'),
                        ('SIGNALE', 'Signalé'),
                    ],
                    default='PUBLIE',
                )),
                ('reponse_proprietaire', models.TextField(blank=True)),
                ('date_reponse', models.DateTimeField(null=True, blank=True)),
                ('nb_utile', models.PositiveIntegerField(default=0)),
                ('date_creation', models.DateTimeField(auto_now_add=True)),
                ('date_modification', models.DateTimeField(auto_now=True)),
                ('bien', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='avis', to='biens.bienimmobilier')),
                ('auteur', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='avis_donnes', to=settings.AUTH_USER_MODEL)),
                ('visite', models.OneToOneField(on_delete=django.db.models.deletion.PROTECT, related_name='avis', to='visites.visite')),
            ],
            options={
                'verbose_name': 'Avis',
                'verbose_name_plural': 'Avis',
                'ordering': ['-date_creation'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='avisbien',
            unique_together={('bien', 'auteur')},
        ),
        migrations.CreateModel(
            name='UtiliteAvis',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date_vote', models.DateTimeField(auto_now_add=True)),
                ('avis', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='votes_utilite', to='avis.avisbien')),
                ('utilisateur', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Vote utilité',
            },
        ),
        migrations.AlterUniqueTogether(
            name='utiliteavis',
            unique_together={('avis', 'utilisateur')},
        ),
        migrations.CreateModel(
            name='SignalementAvis',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('motif', models.CharField(
                    max_length=20,
                    choices=[
                        ('SPAM', 'Spam / Contenu publicitaire'),
                        ('HORS_SUJET', 'Hors sujet'),
                        ('INJURIEUX', 'Propos injurieux'),
                        ('FAUX', 'Informations fausses'),
                        ('AUTRE', 'Autre'),
                    ],
                )),
                ('detail', models.TextField(blank=True)),
                ('date_signalement', models.DateTimeField(auto_now_add=True)),
                ('traite', models.BooleanField(default=False)),
                ('avis', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='signalements', to='avis.avisbien')),
                ('signale_par', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Signalement',
            },
        ),
        migrations.AlterUniqueTogether(
            name='signalementavis',
            unique_together={('avis', 'signale_par')},
        ),
    ]
