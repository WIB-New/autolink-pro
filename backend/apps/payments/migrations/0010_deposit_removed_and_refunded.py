from django.db import migrations, models


def refund_held_deposits(apps, schema_editor):
    Payment = apps.get_model('payments', 'Payment')
    WalletTransaction = apps.get_model('payments', 'WalletTransaction')
    for payment in Payment.objects.select_related('booking', 'booking__client').filter(
            deposit_status='held', deposit_amount__gt=0):
        client = payment.booking.client
        amount = payment.deposit_amount
        client.balance = (client.balance or 0) + amount
        client.save(update_fields=['balance'])
        WalletTransaction.objects.create(
            user=client,
            kind='refund',
            method=payment.method,
            amount=amount,
            balance_after=client.balance,
            reference=f'DEPOSIT-REMOVED-{payment.pk:04d}',
            status='completed',
            note='Caution supprimée — remboursement automatique',
        )
        payment.deposit_status = 'released'
        payment.save(update_fields=['deposit_status'])


class Migration(migrations.Migration):
    dependencies = [
        ('payments', '0009_alter_withdrawalrequest_method'),
        ('bookings', '0013_intercity_booking_fields'),
    ]

    operations = [
        migrations.AlterField(
            model_name='payment',
            name='deposit_status',
            field=models.CharField(choices=[('not_required', 'Aucune caution'), ('held', 'Caution bloquée'), ('released', 'Caution rendue au client'), ('forfeited', 'Caution versée au propriétaire')], default='not_required', max_length=20),
        ),
        migrations.RunPython(refund_held_deposits, migrations.RunPython.noop),
    ]
