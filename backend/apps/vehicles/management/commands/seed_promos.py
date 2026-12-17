from decimal import Decimal

from decouple import config
from django.core.management.base import BaseCommand

from apps.vehicles.models import Vehicle


# Promotions de lancement sur la flotte plateforme — affichage page
# d'accueil « Nos véhicules en promotion » + tarif facturé réduit.
# Surcharge totale via SEED_PROMOS='PLAQUE:PRIX,PLAQUE:PRIX' dans
# l'environnement Dokploy ; `manage.py seed_promos --clear` retire tout.
PROMOS = [
    ('LT-0026-S', 33000),    # Toyota RAV4 2021 — 42 000 -> -21 %
    ('LT-0031-S', 36000),    # Hyundai Tucson 2023 — 45 000 -> -20 %
    ('LT-0053-P', 60000),    # Land Cruiser Prado — 75 000 -> -20 %
    ('LT-0059-P', 65000),    # Mercedes GLC 300 — 80 000 -> -19 %
    ('LT-0073-G', 99000),    # BMW X7 2023 — 130 000 -> -24 %
    ('LT-0076-G', 85000),    # Range Rover Evoque — 110 000 -> -23 %
    ('LT-0082-G', 110000),   # Audi Q8 2023 — 135 000 -> -19 %
    ('CE-0085-C', 170000),   # Maserati Levante — 220 000 -> -23 %
]


def _env_promos():
    raw = config('SEED_PROMOS', default='').strip()
    out = []
    for part in raw.split(','):
        part = part.strip()
        if not part or ':' not in part:
            continue
        plate, price = part.split(':', 1)
        out.append((plate.strip(), int(price)))
    return out


class Command(BaseCommand):
    help = 'Seed : promotions propriétaire sur des véhicules — idempotent'

    def add_arguments(self, parser):
        parser.add_argument('--clear', action='store_true',
                            help='Désactive toutes les promotions en cours.')

    def handle(self, *args, **options):
        if options['clear']:
            n = Vehicle.objects.filter(promo_active=True).update(promo_active=False)
            self.stdout.write(self.style.SUCCESS(f'{n} promotion(s) désactivée(s).'))
            return

        promos = _env_promos() or PROMOS
        for plate, price in promos:
            v = Vehicle.objects.filter(plate=plate).first()
            if not v:
                self.stdout.write(self.style.WARNING(f'{plate} : introuvable — ignoré.'))
                continue
            price = Decimal(str(price))
            if v.daily_rate and price >= v.daily_rate:
                self.stdout.write(self.style.WARNING(
                    f'{plate} : promo {price} >= tarif {v.daily_rate} — ignoré.'))
                continue
            if v.promo_active and v.promo_price == price:
                self.stdout.write(f'{plate} : inchangé (-{v.promo_percent} %).')
                continue
            v.promo_active = True
            v.promo_price = price
            v.save(update_fields=['promo_active', 'promo_price', 'updated_at'])
            v.refresh_from_db()
            self.stdout.write(self.style.SUCCESS(
                f'{plate} {v.brand} {v.model} : {v.daily_rate} -> {price} F/j '
                f'(-{v.promo_percent} %)'))
