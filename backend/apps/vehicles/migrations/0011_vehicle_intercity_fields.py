from django.db import migrations, models


def copy_city_to_current_city(apps, schema_editor):
    Vehicle = apps.get_model('vehicles', 'Vehicle')
    for vehicle in Vehicle.objects.all().only('id', 'city'):
        vehicle.current_city = vehicle.city
        vehicle.save(update_fields=['current_city'])


class Migration(migrations.Migration):
    dependencies = [
        ('vehicles', '0010_vehicledraft_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='vehicle',
            name='consumption_l_100km',
            field=models.DecimalField(blank=True, decimal_places=1, help_text='Consommation corrigée par un administrateur — prioritaire sur l’estimation théorique.', max_digits=5, null=True),
        ),
        migrations.AddField(
            model_name='vehicle',
            name='current_city',
            field=models.CharField(blank=True, help_text='Ville où le véhicule est actuellement proposé après sa dernière restitution.', max_length=50),
        ),
        migrations.AddField(
            model_name='vehicle',
            name='engine_power_hp',
            field=models.DecimalField(blank=True, decimal_places=1, help_text='Puissance moteur déclarée (chevaux) utilisée pour estimer la consommation interville.', max_digits=7, null=True),
        ),
        migrations.RunPython(copy_city_to_current_city, migrations.RunPython.noop),
    ]
