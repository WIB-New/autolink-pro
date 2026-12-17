import secrets

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.conf import settings
from django.utils import timezone


class User(AbstractUser):
    class Role(models.TextChoices):
        CLIENT = 'CLIENT', 'Client'
        OWNER = 'OWNER', 'Propriétaire'
        DRIVER = 'DRIVER', 'Chauffeur'
        ADMIN = 'ADMIN', 'Administrateur'
        CONTROLLER = 'CONTROLLER', 'Contrôleur'

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CLIENT)
    phone = models.CharField(max_length=20, blank=True)
    whatsapp = models.CharField(max_length=20, blank=True)
    payment_method = models.CharField(
        max_length=10, blank=True,
        choices=(('mtn', 'MTN MoMo'), ('orange', 'Orange Money'), ('card', 'Carte bancaire')),
    )
    payment_phone = models.CharField(max_length=30, blank=True)
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    is_verified = models.BooleanField(default=False)
    newsletter_opt_in = models.BooleanField(default=True)
    language = models.CharField(
        max_length=2,
        choices=(('fr', 'Français'), ('en', 'English')),
        default='fr',
    )
    balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    id_document = models.FileField(upload_to='kyc/', null=True, blank=True)
    id_document_verified = models.BooleanField(default=False)
    address_proof = models.FileField(upload_to='kyc/', null=True, blank=True)
    insurance = models.FileField(upload_to='kyc/', null=True, blank=True)
    driving_license = models.FileField(upload_to='kyc/', null=True, blank=True)
    driving_license_expires_at = models.DateField(null=True, blank=True)
    kyc_status = models.CharField(
        max_length=20, default='none',
        choices=[('none', 'Aucun document'), ('pending', 'En vérification'),
                 ('approved', 'Validé'), ('rejected', 'Refusé')])
    kyc_note = models.CharField(max_length=255, blank=True)
    kyc_submitted_at = models.DateTimeField(null=True, blank=True)
    city = models.CharField(max_length=80, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    address = models.TextField(blank=True)
    referral_code = models.CharField(max_length=12, blank=True, default='')
    referred_by = models.ForeignKey(
        'self', null=True, blank=True, on_delete=models.SET_NULL, related_name='referrals')
    referral_credits = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notif_prefs = models.JSONField(default=dict, blank=True)  # sms, whatsapp, email, push, twofa
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Utilisateur'
        verbose_name_plural = 'Utilisateurs'

    def __str__(self):
        return f'{self.get_full_name()} ({self.role})'

    def _new_referral_code(self):
        # 12 caractères max : la colonne prod a été créée en varchar(12).
        while True:
            code = f'ALP-{secrets.token_hex(4).upper()}'
            if not User.objects.filter(referral_code=code).exists():
                return code

    def save(self, *args, **kwargs):
        # Un code parrainage est attribué dès la création : la colonne porte
        # une contrainte unique en base, insérer '' deux fois lève une
        # IntegrityError (cause du 500 à l'inscription).
        if not self.referral_code:
            self.referral_code = self._new_referral_code()
            update_fields = kwargs.get('update_fields')
            if update_fields is not None:
                kwargs['update_fields'] = set(update_fields) | {'referral_code'}
        super().save(*args, **kwargs)


def _default_fuel_prices():
    return {
        'essence': 730,
        'super': 730,
        'diesel': 720,
        'gasoil': 720,
        'hybrid': 730,
        'electric': 150,
    }


def _default_fuel_densities():
    return {
        'essence': 750,
        'super': 750,
        'diesel': 840,
        'gasoil': 840,
        'hybrid': 750,
        'electric': 0,
    }


class PlatformSettings(models.Model):
    """Paramètres de la plateforme modifiables par l'admin (singleton)."""
    commission_rate = models.DecimalField(max_digits=4, decimal_places=2, default=0.50)
    min_withdrawal_amount = models.DecimalField(max_digits=12, decimal_places=2, default=5000)
    max_withdrawal_amount = models.DecimalField(
        max_digits=12, decimal_places=2, default=2000000,
        help_text='Montant maximum par retrait (FCFA).')
    withdrawal_daily_cap = models.DecimalField(
        max_digits=12, decimal_places=2, default=1000000,
        help_text='Plafond cumulé de retraits par utilisateur et par jour (FCFA). 0 = illimité.')
    withdrawal_auto_approve = models.BooleanField(
        default=True,
        help_text='Retraits exécutés immédiatement ; sinon ils restent en attente de validation admin.')
    contact_email = models.EmailField(blank=True)
    phones = models.CharField(max_length=255, default='+237 656 789 000, +237 699 456 000')
    addresses = models.CharField(max_length=255, default='Akwa, Rue Joss, Douala | Centre-ville, Yaoundé')
    maintenance_mode = models.BooleanField(default=False)
    bookings_enabled = models.BooleanField(default=True)
    owner_response_hours = models.PositiveIntegerField(default=24)
    cancel_deposit_keep_percent = models.DecimalField(
        max_digits=5, decimal_places=2, default=10,
        help_text="% de la caution conservé par AutoLink en cas d'annulation client avant le début de la location.")
    driver_daily_fee = models.DecimalField(
        max_digits=12, decimal_places=2, default=10000,
        help_text='Tarif par jour facturé au client pour l\'option chauffeur AutoLink.')
    delivery_fee = models.DecimalField(
        max_digits=12, decimal_places=2, default=5000,
        help_text='Frais de livraison du véhicule facturés au client.')

    # ── Frais intervilles : carburant + chauffeur de retour + marge AutoLink ──
    driver_return_daily_fee = models.DecimalField(
        max_digits=12, decimal_places=2, default=10000,
        help_text='Forfait journalier du chauffeur chargé de ramener le véhicule.')
    intercity_margin_rate = models.DecimalField(
        max_digits=6, decimal_places=4, default=0.15,
        help_text='Marge AutoLink appliquée à (carburant + retour chauffeur).')
    intercity_return_day_hours = models.DecimalField(
        max_digits=4, decimal_places=1, default=8,
        help_text='Durée de route assimilée à une journée de retour chauffeur.')
    intercity_fallback_speed_kmh = models.DecimalField(
        max_digits=5, decimal_places=1, default=45,
        help_text='Vitesse moyenne utilisée si le routage ne fournit pas de durée fiable.')
    specific_fuel_consumption_g_kwh = models.DecimalField(
        max_digits=6, decimal_places=1, default=260,
        help_text='Consommation spécifique moteur utilisée par l’estimation théorique.')
    engine_utilization_rate = models.DecimalField(
        max_digits=4, decimal_places=2, default=0.35,
        help_text='Charge moteur moyenne retenue pour l’estimation théorique.')
    default_engine_power_hp = models.DecimalField(
        max_digits=7, decimal_places=1, default=120,
        help_text='Puissance de secours si la puissance du véhicule n’est pas renseignée.')
    electric_utilization_rate = models.DecimalField(
        max_digits=4, decimal_places=2, default=0.18,
        help_text='Charge moteur moyenne des véhicules électriques (leur puissance crête surdimensionne le besoin en roulage).')
    electric_motor_efficiency = models.DecimalField(
        max_digits=4, decimal_places=2, default=0.90,
        help_text='Rendement chaîne de traction électrique appliqué à l\'estimation kWh/100 km.')
    consumption_safety_factor = models.DecimalField(
        max_digits=4, decimal_places=2, default=1.15,
        help_text='Coefficient de sécurité appliqué à la consommation théorique.')
    min_consumption_l_100km = models.DecimalField(
        max_digits=5, decimal_places=1, default=4,
        help_text='Borne basse de la consommation calculée.')
    max_consumption_l_100km = models.DecimalField(
        max_digits=5, decimal_places=1, default=35,
        help_text='Borne haute de la consommation calculée.')
    fuel_prices = models.JSONField(
        default=_default_fuel_prices, blank=True,
        help_text='Prix par litre en FCFA, indexés par type de carburant.')
    fuel_densities = models.JSONField(
        default=_default_fuel_densities, blank=True,
        help_text='Densité en g/L par type de carburant pour la formule théorique.')
    discount_mid_days = models.PositiveIntegerField(
        default=4,
        help_text='Durée de location (jours) à partir de laquelle la remise intermédiaire s\'applique.')
    discount_mid_percent = models.DecimalField(
        max_digits=4, decimal_places=1, default=5,
        help_text='Remise (%) sur la location d\'au moins discount_mid_days jours.')
    discount_long_days = models.PositiveIntegerField(
        default=30,
        help_text='Durée de location (jours) déclenchant la remise maximale.')
    discount_long_percent = models.DecimalField(
        max_digits=4, decimal_places=1, default=10,
        help_text='Remise (%) sur la location d\'au moins discount_long_days jours.')
    pricing_overrides = models.JSONField(
        default=dict, blank=True,
        help_text='Surcharges de la grille tarifaire (tier_base, tier_deposit, tier_km, '
                  'city_coef, price_margin, market_value_rate). Vide = valeurs par défaut du code.')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Paramètres plateforme'
        verbose_name_plural = 'Paramètres plateforme'

    def __str__(self):
        return 'Paramètres plateforme'

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)
        try:
            from apps.vehicles.models import invalidate_pricing_cache
            invalidate_pricing_cache()
        except Exception:
            pass

    @classmethod
    def current(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class ContactMessage(models.Model):
    last_name = models.CharField(max_length=100)
    first_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=30)
    email = models.EmailField(blank=True)
    rental_type = models.CharField(max_length=120, blank=True)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    is_handled = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Message de contact'
        verbose_name_plural = 'Messages de contact'

    def __str__(self):
        return f'{self.first_name} {self.last_name} — {self.created_at:%Y-%m-%d}'


class NewsletterCampaign(models.Model):
    subject = models.CharField(max_length=200)
    body = models.TextField()
    sent_at = models.DateTimeField(default=timezone.now)
    recipients_count = models.PositiveIntegerField(default=0)
    sent_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='newsletter_campaigns',
    )

    class Meta:
        ordering = ['-sent_at']
        verbose_name = 'Campagne newsletter'
        verbose_name_plural = 'Campagnes newsletter'

    def __str__(self):
        return self.subject


class Notification(models.Model):
    """Notification interne — propriétaire notifié d'une réservation, fin de location, litige…"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=150)
    message = models.TextField()
    kind = models.CharField(max_length=30, default='general')
    link = models.CharField(max_length=255, blank=True, default='')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Notification'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.title} → {self.user}'


class LoginCode(models.Model):
    """Code OTP de connexion envoyé par email (connexion sans mot de passe)."""
    email = models.EmailField(db_index=True)
    code = models.CharField(max_length=6)
    first_name = models.CharField(max_length=80, blank=True)
    last_name = models.CharField(max_length=80, blank=True)
    role = models.CharField(max_length=20, blank=True, default='')
    expires_at = models.DateTimeField()
    attempts = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Code de connexion'
        ordering = ['-created_at']

    def __str__(self):
        return f'OTP {self.email} ({self.code})'


class Agent(models.Model):
    """Agent de parrainage — code promo + commission sur les locations générées."""
    class AgentType(models.TextChoices):
        INFLUENCER = 'Influenceur', 'Influenceur'
        COMMERCIAL = 'Commercial', 'Commercial'
        HOTEL = 'Hôtel partenaire', 'Hôtel partenaire'
        DRIVER = 'Chauffeur partenaire', 'Chauffeur partenaire'

    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=120)
    type = models.CharField(max_length=30, choices=AgentType.choices, default=AgentType.INFLUENCER)
    phone = models.CharField(max_length=20)
    rate = models.PositiveSmallIntegerField(default=5, help_text='Commission en %')
    active = models.BooleanField(default=True)
    conversions = models.PositiveIntegerField(default=0)
    total_amount = models.DecimalField(max_digits=14, decimal_places=0, default=0)
    commission = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.code} — {self.name}'


class Offer(models.Model):
    """Offres promotionnelles actives affichées dans l'espace parrainage."""
    title = models.CharField(max_length=120)
    description = models.CharField(max_length=300, blank=True)
    code = models.CharField(max_length=30)
    terms = models.CharField(max_length=300, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Offre'
        ordering = ['title']

    def __str__(self):
        return f'{self.title} ({self.code})'


class UserDocument(models.Model):
    """Documents supplémentaires déposés par l'utilisateur depuis son profil."""
    class DocType(models.TextChoices):
        ID = 'id', "Pièce d'identité"
        LICENSE = 'license', 'Permis de conduire'
        ADDRESS = 'address', 'Justificatif de domicile'
        INSURANCE = 'insurance', 'Assurance'
        OTHER = 'other', 'Autre'

    class Status(models.TextChoices):
        PENDING = 'pending', 'En attente'
        VERIFIED = 'verified', 'Conforme'
        REJECTED = 'rejected', 'Refusé'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='extra_documents')
    name = models.CharField(max_length=200)
    doc_type = models.CharField(max_length=20, choices=DocType.choices, default=DocType.OTHER)
    issued_place = models.CharField(max_length=200, blank=True)
    validity = models.DateField(null=True, blank=True)
    file = models.FileField(upload_to='docs/')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    verification_note = models.CharField(max_length=255, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Document utilisateur'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name} ({self.user.username})'


class UserSession(models.Model):
    """Session JWT (refresh token jti) — appareil, IP et date de connexion."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sessions')
    jti = models.CharField(max_length=64, unique=True)
    user_agent = models.CharField(max_length=300, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Session'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.username} · {self.user_agent[:40]}'
