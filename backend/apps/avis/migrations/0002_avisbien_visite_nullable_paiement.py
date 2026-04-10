from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('avis', '0001_initial'),
        ('transactions', '0002_initial'),
        ('visites', '0001_initial'),
    ]

    operations = [
        # Rendre visite nullable
        migrations.AlterField(
            model_name='avisbien',
            name='visite',
            field=models.OneToOneField(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name='avis',
                to='visites.visite',
                help_text='Visite effectuée sur ce bien (statut=EFFECTUEE)',
            ),
        ),
        # Ajouter FK paiement optionnelle
        migrations.AddField(
            model_name='avisbien',
            name='paiement',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='avis',
                to='transactions.paiementclient',
                help_text='Paiement validé pour ce bien (source alternative à la visite)',
            ),
        ),
    ]
