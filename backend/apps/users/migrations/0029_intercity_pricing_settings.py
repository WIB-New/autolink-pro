from django.db import migrations, models


def default_fuel_prices():
    return {
        'essence': 730,
        'super': 730,
        'diesel': 720,
        'gasoil': 720,
        'hybrid': 730,
        'electric': 0,
    }


def default_fuel_densities():
    return {
        'essence': 750,
        'super': 750,
        'diesel': 840,
        'gasoil': 840,
        'hybrid': 750,
        'electric': 0,
    }


class Migration(migrations.Migration):
    dependencies = [
        ('users', '0028_platformsettings_discount_long_days_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='platformsettings',
            name='consumption_safety_factor',
            field=models.DecimalField(decimal_places=2, default=1.15, help_text='Coefficient de sécurité appliqué à la consommation théorique.', max_digits=4),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='default_engine_power_hp',
            field=models.DecimalField(decimal_places=1, default=120, help_text='Puissance de secours si la puissance du véhicule n’est pas renseignée.', max_digits=7),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='driver_return_daily_fee',
            field=models.DecimalField(decimal_places=2, default=10000, help_text='Forfait journalier du chauffeur chargé de ramener le véhicule.', max_digits=12),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='engine_utilization_rate',
            field=models.DecimalField(decimal_places=2, default=0.35, help_text='Charge moteur moyenne retenue pour l’estimation théorique.', max_digits=4),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='fuel_densities',
            field=models.JSONField(blank=True, default=default_fuel_densities, help_text='Densité en g/L par type de carburant pour la formule théorique.'),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='fuel_prices',
            field=models.JSONField(blank=True, default=default_fuel_prices, help_text='Prix par litre en FCFA, indexés par type de carburant.'),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='intercity_fallback_speed_kmh',
            field=models.DecimalField(decimal_places=1, default=45, help_text='Vitesse moyenne utilisée si le routage ne fournit pas de durée fiable.', max_digits=5),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='intercity_margin_rate',
            field=models.DecimalField(decimal_places=4, default=0.15, help_text='Marge AutoLink appliquée à (carburant + retour chauffeur).', max_digits=6),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='intercity_return_day_hours',
            field=models.DecimalField(decimal_places=1, default=8, help_text='Durée de route assimilée à une journée de retour chauffeur.', max_digits=4),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='max_consumption_l_100km',
            field=models.DecimalField(decimal_places=1, default=35, help_text='Borne haute de la consommation calculée.', max_digits=5),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='min_consumption_l_100km',
            field=models.DecimalField(decimal_places=1, default=4, help_text='Borne basse de la consommation calculée.', max_digits=5),
        ),
        migrations.AddField(
            model_name='platformsettings',
            name='specific_fuel_consumption_g_kwh',
            field=models.DecimalField(decimal_places=1, default=260, help_text='Consommation spécifique moteur utilisée par l’estimation théorique.', max_digits=6),
        ),
    ]
