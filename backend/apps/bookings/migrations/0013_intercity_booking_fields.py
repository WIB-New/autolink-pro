from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('bookings', '0012_alter_booking_discount_percent'),
    ]

    operations = [
        migrations.CreateModel(
            name='RouteCache',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('origin_city', models.CharField(max_length=80)),
                ('destination_city', models.CharField(max_length=80)),
                ('distance_km', models.DecimalField(decimal_places=2, max_digits=10)),
                ('duration_hours', models.DecimalField(decimal_places=2, default=0, max_digits=8)),
                ('provider', models.CharField(default='osrm', max_length=40)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'Itinéraire interville',
                'verbose_name_plural': 'Itinéraires intervilles',
                'indexes': [models.Index(fields=['origin_city', 'destination_city'], name='bookings_ro_origin__d4e5b7_idx')],
                'unique_together': {('origin_city', 'destination_city')},
            },
        ),
        migrations.AddField(
            model_name='booking',
            name='deposit_required',
            field=models.BooleanField(default=False, help_text='Nouvelles réservations : aucune caution n’est demandée au client.'),
        ),
        migrations.AddField(
            model_name='booking',
            name='dropoff_city',
            field=models.CharField(blank=True, max_length=50),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_average_speed_kmh',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=7),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_consumption_l_100km',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=6),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_details',
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_distance_km',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_driver_cost',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_duration_hours',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=8),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_fee',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_fuel_cost',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_fuel_liters',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_margin_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12),
        ),
        migrations.AddField(
            model_name='booking',
            name='intercity_return_days',
            field=models.IntegerField(default=0),
        ),
        migrations.AddField(
            model_name='booking',
            name='pickup_city',
            field=models.CharField(blank=True, max_length=50),
        ),
    ]
