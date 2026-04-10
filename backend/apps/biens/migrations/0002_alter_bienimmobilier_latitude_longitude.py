from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('biens', '0001_initial'),
    ]

    operations = [
        migrations.AlterField(
            model_name='bienimmobilier',
            name='latitude',
            field=models.DecimalField(blank=True, decimal_places=15, max_digits=22, null=True, verbose_name='Latitude GPS'),
        ),
        migrations.AlterField(
            model_name='bienimmobilier',
            name='longitude',
            field=models.DecimalField(blank=True, decimal_places=15, max_digits=22, null=True, verbose_name='Longitude GPS'),
        ),
    ]
