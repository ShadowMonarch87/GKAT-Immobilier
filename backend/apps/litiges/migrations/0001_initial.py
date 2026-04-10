from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('contrats', '__first__'),
        ('transactions', '__first__'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Litige',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date_ouverture', models.DateTimeField(auto_now_add=True)),
                ('motif', models.CharField(max_length=200)),
                ('description', models.TextField()),
                ('statut', models.CharField(
                    max_length=20,
                    choices=[
                        ('OUVERT', 'Ouvert'),
                        ('EN_INSTRUCTION', 'En instruction'),
                        ('RESOLU', 'Résolu'),
                        ('REJETE', 'Rejeté'),
                    ],
                    default='OUVERT',
                )),
                ('decision', models.TextField(blank=True)),
                ('ouvert_par', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='litiges_ouverts', to=settings.AUTH_USER_MODEL)),
                ('gere_par', models.ForeignKey(null=True, blank=True, on_delete=django.db.models.deletion.SET_NULL, related_name='litiges_geres', to=settings.AUTH_USER_MODEL)),
                ('contrat', models.ForeignKey(null=True, blank=True, on_delete=django.db.models.deletion.SET_NULL, to='contrats.contrat')),
                ('paiement', models.ForeignKey(null=True, blank=True, on_delete=django.db.models.deletion.SET_NULL, to='transactions.paiementclient')),
            ],
            options={
                'verbose_name': 'Litige',
                'ordering': ['-date_ouverture'],
            },
        ),
    ]
