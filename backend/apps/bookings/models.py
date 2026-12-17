from django.db import models
from django.db import transaction
from django.db.models import F
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone
from decimal import Decimal
from datetime import datetime
from math import ceil


COMMISSION_RATE = Decimal(str(getattr(settings, 'COMMISSION_RATE', 0.15)))


def commission_rate():
    """Taux de commission AutoLink (paramétrable par l'admin, 50 % par défaut)."""
    from apps.users.models import PlatformSettings
    return Decimal(str(PlatformSettings.current().commission_rate or COMMISSION_RATE))


class RouteCache(models.Model):
    """Itinéraire OpenStreetMap mis en cache entre deux villes."""
    origin_city = models.CharField(max_length=80)
    destination_city = models.CharField(max_length=80)
    distance_km = models.DecimalField(max_digits=10, decimal_places=2)
    duration_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    provider = models.CharField(max_length=40, default='osrm')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('origin_city', 'destination_city')
        indexes = [models.Index(fields=['origin_city', 'destination_city'])]
        verbose_name = 'Itinéraire interville'
        verbose_name_plural = 'Itinéraires intervilles'

    def __str__(self):
        return f'{self.origin_city} → {self.destination_city} ({self.distance_km} km)'


class Booking(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente de paiement'
        CONFIRMED = 'confirmed', 'Confirmé'
        ACTIVE = 'active', 'En cours'
        COMPLETED = 'completed', 'Terminé'
        CANCELLED = 'cancelled', 'Annulé'
        DISPUTED = 'disputed', 'Litige'

    class DriverType(models.TextChoices):
        NONE = 'none', 'Sans chauffeur'
        INTERNAL = 'internal', 'Chauffeur AutoLink'
        OWNER = 'owner', 'Chauffeur du propriétaire'

    client = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='bookings')
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.PROTECT, related_name='bookings')
    driver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='driven_bookings')
    driver_response = models.CharField(
        max_length=20,
        choices=[('not_applicable', 'Sans objet'), ('offered', 'Proposée'),
                 ('accepted', 'Acceptée'), ('refused', 'Refusée')],
        default='not_applicable',
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    driver_type = models.CharField(max_length=20, choices=DriverType.choices, default=DriverType.NONE)
    # Réponse du propriétaire à une nouvelle demande (écran « Demandes de location »).
    # Un refus annule la réservation et rembourse intégralement le client.
    owner_response = models.CharField(
        max_length=20, default='pending',
        choices=[('pending', 'En attente'), ('accepted', 'Acceptée'), ('refused', 'Refusée')])
    owner_responded_at = models.DateTimeField(null=True, blank=True)

    start_date = models.DateField()
    end_date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    delivery_requested = models.BooleanField(default=False)
    driver_fee = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    delivery_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    intercity_distance_km = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    intercity_duration_hours = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    intercity_average_speed_kmh = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    intercity_consumption_l_100km = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    intercity_fuel_liters = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    intercity_fuel_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    intercity_return_days = models.IntegerField(default=0)
    intercity_driver_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    intercity_margin_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    intercity_fee = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    intercity_details = models.JSONField(default=dict, blank=True)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    debit_authorized_at = models.DateTimeField(null=True, blank=True)
    terms_version = models.CharField(max_length=30, blank=True)
    pickup_address = models.TextField(blank=True)
    dropoff_address = models.TextField(blank=True)
    pickup_city = models.CharField(max_length=50, blank=True)
    dropoff_city = models.CharField(max_length=50, blank=True)
    notes = models.TextField(blank=True)
    modification = models.JSONField(
        null=True, blank=True,
        help_text='Modification proposée en attente de validation propriétaire '
                  '({patch, delta, subtotal, delta_paid})')

    daily_rate = models.DecimalField(max_digits=10, decimal_places=2)
    days = models.IntegerField(validators=[MinValueValidator(1)])
    discount_percent = models.IntegerField(
        default=0, validators=[MinValueValidator(0), MaxValueValidator(50)],
        help_text='Dégressivité longue durée — seuils et taux configurés dans PlatformSettings.')
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    owner_amount = models.DecimalField(max_digits=12, decimal_places=2)
    deposit_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text='Caution de garantie bloquée chez le client pendant la location.')
    deposit_required = models.BooleanField(
        default=False,
        help_text='Nouvelles réservations : aucune caution n’est demandée au client.')

    dispute_reason = models.TextField(blank=True)
    dispute_opened_at = models.DateTimeField(null=True, blank=True)
    dispute_owner_response = models.TextField(blank=True)
    dispute_owner_responded_at = models.DateTimeField(null=True, blank=True)
    dispute_decision = models.CharField(max_length=10, blank=True)
    dispute_resolution_note = models.TextField(blank=True)
    dispute_resolved_at = models.DateTimeField(null=True, blank=True)
    dispute_resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='disputes_resolved')

    client_rating = models.IntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)])
    client_review = models.TextField(blank=True)
    driver_rating = models.IntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)])
    owner_rating = models.IntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)])
    owner_review = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Réservation'
        verbose_name_plural = 'Réservations'
        ordering = ['-created_at']

    def __str__(self):
        return f'BK-{self.pk:04d} — {self.client} / {self.vehicle}'

    def calculate_price(self):
        timed = self.start_time is not None and self.end_time is not None
        if self.start_date and self.end_date:
            duration = (datetime.combine(self.end_date, self.end_time) - datetime.combine(self.start_date, self.start_time)).total_seconds() if timed else (self.end_date - self.start_date).days * 86400
            self.days = max(1, ceil(duration / 86400))
        gross = self.daily_rate * self.days
        from apps.users.models import PlatformSettings
        ps = PlatformSettings.current()
        # Dégressivité longue durée — règles configurables dans les paramètres plateforme.
        mid_days = int(ps.discount_mid_days or 0)
        mid_pct = int(ps.discount_mid_percent or 0)
        long_days = int(ps.discount_long_days or 0)
        long_pct = int(ps.discount_long_percent or 0)
        self.discount_percent = 0 if timed else (
            long_pct if long_days and self.days >= long_days
            else mid_pct if mid_days and self.days >= mid_days else 0)
        self.driver_fee = Decimal(str(ps.driver_daily_fee)) * self.days if self.driver_type != self.DriverType.NONE else Decimal('0')
        self.delivery_fee = Decimal(str(ps.delivery_fee or 5000)) if timed and self.delivery_requested else Decimal('0')
        self.pickup_city = self.pickup_city or self.vehicle.current_city or self.vehicle.city
        self.dropoff_city = self.dropoff_city or self.pickup_city
        self.deposit_amount = Decimal('0')
        self.deposit_required = False

        from .intercity import estimate_intercity
        intercity = estimate_intercity(self.vehicle, self.pickup_city, self.dropoff_city)
        self.intercity_distance_km = intercity['distance_km']
        self.intercity_duration_hours = intercity['duration_hours']
        self.intercity_average_speed_kmh = intercity['average_speed_kmh']
        self.intercity_consumption_l_100km = intercity['consumption_l_100km']
        self.intercity_fuel_liters = intercity['fuel_liters']
        self.intercity_fuel_cost = intercity['fuel_cost']
        self.intercity_return_days = intercity['return_days']
        self.intercity_driver_cost = intercity['driver_return_cost']
        self.intercity_margin_amount = intercity['margin_amount']
        self.intercity_fee = intercity['total_fee']
        self.intercity_details = intercity['details']

        # La commission ne s'applique que sur la location : les frais chauffeur,
        # livraison et repositionnement interville sont gérés séparément.
        rental = (gross * Decimal(100 - self.discount_percent) / 100).quantize(Decimal('0.01'))
        self.subtotal = (rental + self.driver_fee + self.delivery_fee + self.intercity_fee).quantize(Decimal('0.01'))
        self.commission_amount = (rental * commission_rate()).quantize(Decimal('0.01'))
        self.owner_amount = rental - self.commission_amount

    def save(self, *args, **kwargs):
        reprice = kwargs.pop('reprice', True)
        price_fields = ('start_date', 'end_date', 'start_time', 'end_time', 'daily_rate', 'driver_type', 'delivery_requested', 'pickup_city', 'dropoff_city')
        previous = type(self).objects.filter(pk=self.pk).values(*price_fields).first() if self.pk else None
        if reprice and (previous is None or any(previous[field] != getattr(self, field) for field in price_fields)):
            self.calculate_price()
        super().save(*args, **kwargs)

    def sync_vehicle_status(self):
        """Met à jour le statut du véhicule selon le statut de la réservation."""
        vehicle = self.vehicle
        if self.status in ('confirmed', 'active'):
            if vehicle.status == 'approved' and self.start_date <= timezone.now().date():
                vehicle.status = 'rented'
                vehicle.save(update_fields=['status', 'updated_at'])
        elif self.status in ('completed', 'cancelled'):
            if vehicle.status in ('rented', 'maintenance'):
                vehicle.status = 'approved'
                vehicle.save(update_fields=['status', 'updated_at'])

    def finish(self):
        """Termine la location : véhicule libéré + caution versée au propriétaire."""
        with transaction.atomic():
            booking = Booking.objects.select_for_update().select_related(
                'vehicle', 'client', 'vehicle__owner',
            ).get(pk=self.pk)
            if booking.status == 'cancelled':
                return
            if booking.status != 'completed':
                booking.status = self.Status.COMPLETED
                booking.save(update_fields=['status', 'updated_at'])
                city = booking.dropoff_city or booking.pickup_city
                moved_to = None
                if city and city != booking.vehicle.current_city:
                    booking.vehicle.current_city = city
                    booking.vehicle.save(update_fields=['current_city', 'updated_at'])
                    moved_to = city
                booking.sync_vehicle_status()
                booking._release_escrow()
                booking._credit_referral()
                booking._release_deposit()
                booking._notify_end(moved_to)
            booking._record_driver_earning()
            self.status = booking.status
            self.updated_at = booking.updated_at

    def _record_driver_earning(self):
        """Crédite le forfait chauffeur (journalier × jours).

        Chauffeur plateforme (legacy 'internal') → versé sur son solde AutoLink.
        Chauffeur du propriétaire ('owner') → versé au propriétaire, qui
        rémunère lui-même son chauffeur."""
        from apps.drivers.models import DriverEarning, DriverProfile
        from apps.payments.models import WalletTransaction

        amount = self.driver_fee
        payment = getattr(self, 'payment', None)
        if amount <= 0 or not payment or payment.status != 'completed':
            return
        funded = payment.amount - payment.commission - payment.owner_payout - self.delivery_fee - self.intercity_fee
        if funded < amount:
            return
        if not self.driver_id:
            if self.driver_type != self.DriverType.OWNER:
                return
            owner = self.vehicle.owner.__class__.objects.select_for_update().get(pk=self.vehicle.owner_id)
            reference = f'DRV-{self.pk:04d}'
            if not WalletTransaction.objects.filter(user=owner, reference=reference).exists():
                owner.balance = (owner.balance or 0) + amount
                owner.save(update_fields=['balance', 'updated_at'])
                WalletTransaction.objects.create(
                    user=owner, kind='topup', method='wallet', amount=amount,
                    balance_after=owner.balance, reference=reference,
                    note=f'Forfait chauffeur du propriétaire — {self}',
                )
            # Rapatriement interville : carburant + retour chauffeur reviennent
            # au propriétaire — c'est son chauffeur qui ramène le véhicule.
            # Seule la marge interville reste chez AutoLink.
            repat = self.intercity_fuel_cost + self.intercity_driver_cost
            repat_ref = f'ICITY-{self.pk:04d}'
            if repat > 0 and not WalletTransaction.objects.filter(
                    user=owner, reference=repat_ref).exists():
                owner.refresh_from_db(fields=['balance'])
                owner.balance = (owner.balance or 0) + repat
                owner.save(update_fields=['balance', 'updated_at'])
                WalletTransaction.objects.create(
                    user=owner, kind='topup', method='wallet', amount=repat,
                    balance_after=owner.balance, reference=repat_ref,
                    note=(f'Rapatriement interville {self.dropoff_city or self.pickup_city} '
                          f'→ {self.pickup_city or self.vehicle.city} '
                          f'(carburant + retour chauffeur) — {self}'),
                )
            return
        DriverProfile.objects.get_or_create(driver_id=self.driver_id)
        profile = DriverProfile.objects.select_for_update().get(driver_id=self.driver_id)
        _, created = DriverEarning.objects.get_or_create(
            booking_id=self.pk,
            defaults={'driver_id': self.driver_id, 'amount': amount},
        )
        if created:
            DriverProfile.objects.filter(pk=profile.pk).update(
                total_earned=F('total_earned') + amount,
                total_trips=F('total_trips') + 1,
            )
            driver = self.driver.__class__.objects.select_for_update().get(pk=self.driver_id)
            driver.balance = (driver.balance or 0) + amount
            driver.save(update_fields=['balance', 'updated_at'])
            WalletTransaction.objects.create(
                user=driver, kind='topup', method='wallet', amount=amount,
                balance_after=driver.balance, reference=f'DRV-{self.pk:04d}',
                note=f'Rémunération chauffeur — {self}',
            )

    def _release_escrow(self):
        """Libère le séquestre : le propriétaire reçoit sa part (85 %)."""
        try:
            payment = self.payment
        except Exception:
            return
        if payment.escrow_status != 'held':
            return
        payment.release_escrow()

    def _release_deposit(self):
        """Fin normale de location : la caution client est débloquée."""
        try:
            self.payment.release_deposit()
        except Exception:
            pass

    def _notify_end(self, moved_to=None):
        from apps.users.models import Notification
        message = (f'La location de votre véhicule {self.vehicle} par {self.client.get_full_name()} '
                   f'est terminée. Votre part de {self.owner_amount} FCFA a été versée sur votre solde.')
        if moved_to:
            message += f' Votre véhicule se trouve désormais à {moved_to}.'
        Notification.objects.create(
            user=self.vehicle.owner,
            title='Location terminée',
            message=message,
        )
        Notification.objects.create(
            user=self.client,
            title='Location terminée',
            message=f'Votre location du véhicule {self.vehicle} est terminée. Merci d\'avoir utilisé AutoLink.',
        )

    def _credit_referral(self):
        """Parrainage : le filleul termine sa 1re location → parrain crédité de 5 000 FCFA
        de crédits parrainage + bonus de bienvenue de 2 000 FCFA pour le filleul."""
        from apps.users.models import Notification
        parrain = self.client.referred_by
        if not parrain:
            return
        already_done = (Booking.objects.filter(client=self.client, status='completed')
                        .exclude(pk=self.pk).exists())
        if already_done:
            return
        from apps.users.notif_utils import notif_allowed, notify_user
        from apps.payments.models import WalletTransaction
        UserModel = self.client.__class__
        parrain = UserModel.objects.select_for_update().get(pk=parrain.pk)
        parrain.referral_credits += Decimal('5000')
        parrain.balance = (parrain.balance or 0) + Decimal('5000')
        parrain.save(update_fields=['referral_credits', 'balance', 'updated_at'])
        WalletTransaction.objects.create(
            user=parrain, kind='topup', method='wallet', amount=Decimal('5000'),
            balance_after=parrain.balance, reference=f'REF-{self.client_id}',
            note=f'Bonus parrainage — 1re location de {self.client.get_full_name() or self.client.username}',
        )
        notify_user(parrain, 'Bonus parrainage',
                    f'{self.client.get_full_name() or self.client.username} a terminé sa première location — 5 000 FCFA crédités sur votre portefeuille.')
        if not self.client.referral_credits and notif_allowed(self.client, 'push'):
            client = UserModel.objects.select_for_update().get(pk=self.client_id)
            client.referral_credits = Decimal('2000')
            client.balance = (client.balance or 0) + Decimal('2000')
            client.save(update_fields=['referral_credits', 'balance', 'updated_at'])
            WalletTransaction.objects.create(
                user=client, kind='topup', method='wallet', amount=Decimal('2000'),
                balance_after=client.balance, reference=f'REF-WELCOME-{client.pk}',
                note='Bonus de bienvenue parrainage',
            )
            notify_user(client, 'Bonus de bienvenue',
                        '2 000 FCFA de bonus de bienvenue crédités sur votre portefeuille grâce au parrainage.')

    @classmethod
    def auto_complete_expired(cls):
        """Termine automatiquement les locations dont la date de fin est passée."""
        today = timezone.now().date()
        expired = cls.objects.filter(
            status__in=('confirmed', 'active'),
            end_date__lt=today,
        ).select_related('vehicle', 'client', 'vehicle__owner')
        for booking in expired:
            booking.finish()
