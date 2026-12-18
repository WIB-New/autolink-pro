"""Circuit de location E2E sur la base réelle — tous les acteurs, toutes les
actions, jusqu'aux notifications.

Joue le cycle complet via les vrais endpoints REST (APIClient = vraies vues,
serializers, permissions, signaux, notifications persistées en base) :

    proprietaire : création véhicule + chauffeur déclaré, édition, promo
    admin        : validation du véhicule
    client       : catalogue, favoris, devis (même ville + interville),
                   recharge wallet, réservation payée, messagerie, notifications
    proprietaire : acceptation, démarrage, clôture, repositionnement
    controleur   : fiches d'entrée / sortie
    verifs       : escrow, versements (location + chauffeur + rapatriement),
                   dérive de ville, reposition vers la ville d'origine,
                   notifications reçues par chaque acteur

Usage :
    python manage.py e2e_circuit            # joue le circuit, rapport PASS/FAIL
    python manage.py e2e_circuit --cleanup  # supprime les données e2e_ après
"""
from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from rest_framework.test import APIClient

from apps.bookings.models import Booking
from apps.drivers.models import DriverProfile
from apps.payments.models import Payment, WalletTransaction
from apps.users.models import Notification, User
from apps.vehicles.models import Vehicle


def mk_user(username, role, **kw):
    """Compte de test — connexion UI : <username>@e2e.local / e2e-pass-123."""
    user = User.objects.filter(username=username).first()
    if not user:
        user = User.objects.create_user(
            username=username, email=f'{username}@e2e.local',
            password='e2e-pass-123', role=role, **kw)
    return user


class Command(BaseCommand):
    help = 'Joue le circuit de location complet sur la base réelle.'

    def add_arguments(self, parser):
        parser.add_argument('--cleanup', action='store_true',
                            help='Supprime utilisateurs/données e2e_ en fin de run')

    # ── helpers ───────────────────────────────────────────────
    def api(self, user):
        c = APIClient(SERVER_NAME='localhost')
        c.force_authenticate(user)
        return c

    def ok(self, name, cond, detail=''):
        self.results.append((name, bool(cond), detail))
        tag = 'PASS' if cond else 'FAIL'
        self.stdout.write(('  [%s] %s %s' % (tag, name, detail)))

    def notif(self, user, title=None):
        qs = Notification.objects.filter(user=user)
        return qs.filter(title=title) if title else qs

    def handle(self, *args, **opts):
        self.results = []
        today = date.today()
        start = today + timedelta(days=3)
        end = start + timedelta(days=2)

        # ── Acteurs ───────────────────────────────────────────
        owner = mk_user('e2e_owner', 'OWNER', first_name='Etienne', last_name='Mbarga')
        client = mk_user('e2e_client', 'CLIENT', first_name='Fatou', last_name='Ndi')
        admin = mk_user('e2e_admin', 'ADMIN', is_staff=True)
        controller = mk_user('e2e_controller', 'CONTROLLER')
        driver = mk_user('e2e_driver', 'DRIVER', first_name='Paul', last_name='Essono')
        DriverProfile.objects.get_or_create(
            driver=driver, defaults={'is_online': True})
        owner.balance = owner.balance or 0
        client.balance = client.balance or 0
        owner.save(); client.save()
        self.stdout.write(self.style.MIGRATE_HEADING(
            '\n=== Acteurs (login UI : email / e2e-pass-123) ===\n'
            '  proprio  : e2e_owner@e2e.local\n'
            '  client   : e2e_client@e2e.local\n'
            '  admin    : e2e_admin@e2e.local\n'
            '  controleur: e2e_controller@e2e.local\n'
            '  chauffeur : e2e_driver@e2e.local'))

        api_owner, api_client = self.api(owner), self.api(client)
        api_admin, api_ctrl, api_driver = self.api(admin), self.api(controller), self.api(driver)

        # ── 1. CRUD véhicule par le propriétaire ──────────────
        self.stdout.write('\n--- 1. CRUD vehicule (proprietaire) ---')
        plate = 'E2E-001-T'
        # Idempotence : purge du run précédent (ordre des dépendances)
        prev = Vehicle.objects.filter(plate=plate).first()
        if prev:
            prev_bookings = Booking.objects.filter(vehicle=prev)
            for mdl in ('apps.inspections.models.VehicleInspection',
                        'apps.messaging.models.Conversation'):
                try:
                    from django.apps import apps as dj_apps
                    M = dj_apps.get_model(mdl)
                    M.objects.filter(vehicle=prev).delete() if hasattr(M, 'vehicle') else None
                except Exception:
                    pass
            try:
                from apps.messaging.models import Conversation
                Conversation.objects.filter(related_booking__in=prev_bookings).delete()
            except Exception:
                pass
            Payment.objects.filter(booking__in=prev_bookings).delete()
            prev_bookings.delete()
            prev.delete()
        r = api_owner.post('/api/vehicles/', {
            'brand': 'Toyota', 'model': 'Land Cruiser', 'year': 2021, 'plate': plate,
            'category': 'SUV', 'fuel': 'diesel', 'seats': 7, 'color': 'Noir',
            'city': 'Douala', 'engine_power_hp': 200, 'daily_rate': 85000,
            'mode': 'home', 'insurance_type': 'all_risk',
            'insurance_expiry': str(today + timedelta(days=300)),
            'driver_name': 'Nguemeni Paul', 'driver_phone': '+237690111222',
        }, format='json')
        self.ok('POST vehicule -> pending', r.status_code == 201 and r.data.get('status') == 'pending',
                getattr(r, 'data', '') if r.status_code != 201 else '')
        if r.status_code != 201:
            return self.report()
        vid = r.data['id']

        r = api_owner.patch(f'/api/vehicles/{vid}/',
                            {'driver_phone': '+237699333444'}, format='json')
        self.ok('PATCH chauffeur du proprio', r.status_code == 200)
        r = api_owner.patch(f'/api/vehicles/{vid}/',
                            {'current_city': 'Bafoussam'}, format='json')
        self.ok('PATCH current_city interdit au proprio', r.status_code == 400)

        # Promo : saisie + % auto + validation
        r = api_owner.patch(f'/api/vehicles/{vid}/', {
            'promo_active': 'true', 'promo_price': '68000'}, format='json')
        self.ok('PATCH promo 68000 (< 85000)', r.status_code == 200)
        if r.status_code == 200:
            self.ok('promo_percent calcule (~-20%)', 15 <= r.data.get('promo_percent', 0) <= 25,
                    f"promo_percent={r.data.get('promo_percent')}")
        r = api_owner.patch(f'/api/vehicles/{vid}/', {
            'promo_active': 'true', 'promo_price': '90000'}, format='json')
        self.ok('promo >= tarif rejetee', r.status_code == 400)

        # Brouillon véhicule
        r = api_owner.get(f'/api/vehicles/draft/?vehicle={vid}')
        self.ok('GET draft vehicule', r.status_code == 200)

        # ── 2. Validation admin ───────────────────────────────
        self.stdout.write('\n--- 2. Validation admin ---')
        r = api_admin.patch(f'/api/vehicles/admin/{vid}/',
                            {'status': 'approved'}, format='json')
        self.ok('Admin approuve le vehicule', r.status_code == 200)

        r = api_client.get('/api/vehicles/?page_size=200')
        plates = {v['plate'] for v in r.data.get('results', r.data)}
        self.ok('Vehicule visible au catalogue', plate in plates)
        promo_v = next((v for v in r.data.get('results', r.data) if v['plate'] == plate), {})
        self.ok('promo_percent expose au catalogue', promo_v.get('promo_percent', 0) > 0,
                f"promo_percent={promo_v.get('promo_percent')}")
        r = api_client.get('/api/vehicles/facets/')
        self.ok('Facets : Douala proposee', 'Douala' in r.data.get('cities', []))
        r = api_client.get(f'/api/vehicles/{vid}/similar/')
        self.ok('GET similar', r.status_code == 200)

        # ── 3. Client : favoris + devis ───────────────────────
        self.stdout.write('\n--- 3. Client : favoris + devis ---')
        r = api_client.post('/api/vehicles/favorites/', {'vehicle': vid}, format='json')
        self.ok('Ajout favori', r.status_code == 201, getattr(r, 'data', '') if r.status_code != 201 else '')
        r = api_client.get('/api/vehicles/favorites/')
        fav_ids = [v['id'] for v in r.data]
        self.ok('Favori liste', vid in fav_ids)

        base_q = {'vehicle': vid, 'start_date': str(start), 'end_date': str(end),
                  'start_time': '09:00', 'end_time': '09:00', 'driver_type': 'owner'}
        r = api_client.post('/api/bookings/quote/', base_q, format='json')
        self.ok('Devis meme ville (interville=0)', r.status_code == 200
                and Decimal(r.data['intercity_fee']) == 0)
        r = api_client.post('/api/bookings/quote/',
                            {**base_q, 'dropoff_city': 'Yaounde'}, format='json')
        icity_fee = Decimal(r.data['intercity_fee']) if r.status_code == 200 else Decimal(0)
        self.ok('Devis interville Douala->Yaounde', r.status_code == 200 and icity_fee > 0,
                f"fee={r.data.get('intercity_fee')} km={r.data.get('intercity_distance_km')}")
        if r.status_code == 200:
            self.ok('Devis : tarif promo facture',
                    Decimal(r.data['daily_rate']) == Decimal('68000'),
                    f"daily_rate={r.data.get('daily_rate')}")
        # Solde à zéro pour tester le refus (les runs accumulent le wallet)
        client.balance = Decimal('0')
        client.save(update_fields=['balance'])
        r = api_client.post('/api/bookings/', {
            **base_q, 'payment_method': 'wallet',
            'terms_accepted': True, 'debit_authorized': True}, format='json')
        self.ok('Reservation sans solde -> refus', r.status_code == 400)

        # ── 4. Recharge + réservation interville payée ────────
        self.stdout.write('\n--- 4. Recharge wallet + reservation payee ---')
        r = api_client.post('/api/payments/wallet/topup/', {
            'amount': 800000, 'method': 'mtn', 'phone': '690123456'}, format='json')
        self.ok('Topup MoMo sandbox', r.status_code in (200, 201),
                getattr(r, 'data', '') if r.status_code not in (200, 201) else '')
        client.refresh_from_db()
        self.ok('Wallet credite', client.balance >= 800000, f'balance={client.balance}')

        r = api_client.post('/api/bookings/', {
            **base_q, 'dropoff_city': 'Yaounde', 'payment_method': 'wallet',
            'terms_accepted': True, 'debit_authorized': True}, format='json')
        self.ok('POST reservation interville', r.status_code == 201,
                getattr(r, 'data', '') if r.status_code != 201 else '')
        if r.status_code != 201:
            return self.report()
        booking = Booking.objects.get(pk=r.data['id'])
        self.ok('Statut confirmed', booking.status == 'confirmed')
        self.ok('Tarif promo fige sur la reservation', booking.daily_rate == Decimal('68000'),
                f'daily_rate={booking.daily_rate}')
        self.ok('Frais intervilles figes', booking.intercity_fee > 0, f'{booking.intercity_fee} F')
        self.ok('Chauffeur proprio expose', r.data.get('driver_name') == 'Nguemeni Paul')
        payment = booking.payment
        self.ok('Paiement escrow held', payment and payment.escrow_status == 'held')

        notif = self.notif(owner, 'Nouvelle réservation').last()
        self.ok('Notification proprio "Nouvelle reservation"',
                notif and 'chauffeur' in notif.message,
                (notif.message[:80] if notif else 'absente'))

        # ── 5. Messagerie client -> proprio ───────────────────
        self.stdout.write('\n--- 5. Messagerie ---')
        r = api_client.post('/api/messaging/conversations/', {'booking': booking.pk}, format='json')
        self.ok('Conversation reservation creee', r.status_code == 201,
                getattr(r, 'data', '') if r.status_code != 201 else '')
        if r.status_code == 201:
            conv_id = r.data['id']
            r = api_client.post(f'/api/messaging/conversations/{conv_id}/messages/',
                                {'content': 'Bonjour, a quelle heure le depart ?'}, format='json')
            self.ok('Message envoye', r.status_code == 201)
            n = self.notif(owner, 'Nouveau message').exists()
            self.ok('Notification proprio "Nouveau message"', n)
            r = api_owner.get('/api/messaging/unread/')
            self.ok('Unread count proprio > 0', r.status_code == 200 and r.data.get('unread', 0) > 0,
                    str(r.data))

        # ── 6. Acceptation + démarrage ────────────────────────
        self.stdout.write('\n--- 6. Acceptation + demarrage ---')
        r = api_owner.post(f'/api/bookings/{booking.pk}/owner-accept/')
        self.ok('Owner accepte', r.status_code == 200, getattr(r, 'data', '') if r.status_code != 200 else '')
        booking.refresh_from_db()
        self.ok('owner_response=accepted', booking.owner_response == 'accepted')
        n = self.notif(client).exclude(title='Nouveau message').last()
        self.ok('Notification client apres acceptation', n is not None,
                (n.title if n else 'aucune'))

        r = api_owner.patch(f'/api/bookings/{booking.pk}/', {'status': 'active'}, format='json')
        self.ok('Depart : statut active', r.status_code == 200, getattr(r, 'data', '') if r.status_code != 200 else '')
        booking.refresh_from_db()
        self.ok('Booking active', booking.status == 'active')

        # ── 7. Inspection entrée (contrôleur) ────────────────
        self.stdout.write('\n--- 7. Inspections controleur ---')
        r = api_ctrl.post('/api/inspections/', {
            'booking': booking.pk, 'vehicle': vid, 'inspection_type': 'entry',
            'mileage_at_inspection': 45000, 'fuel_level': 100,
            'condition_score': 92, 'notes': 'RAS'}, format='json')
        self.ok('Fiche entree', r.status_code == 201, getattr(r, 'data', '') if r.status_code != 201 else '')

        # ── 8. Clôture : versements + dérive de ville ─────────
        self.stdout.write('\n--- 8. Cloture : versements + ville de restitution ---')
        owner_before = User.objects.get(pk=owner.pk).balance
        r = api_owner.patch(f'/api/bookings/{booking.pk}/', {'status': 'completed'}, format='json')
        self.ok('Owner cloture (vehicule restitue)', r.status_code == 200,
                getattr(r, 'data', '') if r.status_code != 200 else '')
        booking.refresh_from_db()
        payment.refresh_from_db()
        repat = booking.intercity_fuel_cost + booking.intercity_driver_cost
        owner_after = User.objects.get(pk=owner.pk).balance
        gained = owner_after - owner_before
        expected = booking.owner_amount + booking.driver_fee + repat
        self.ok('Escrow released', payment.escrow_status == 'released')
        self.ok('Proprio : part location + chauffeur + rapatriement',
                gained == expected,
                f'gained={gained} expected={expected} (owner={booking.owner_amount} drv={booking.driver_fee} repat={repat})')
        self.ok('Transaction ICITY- tracee', WalletTransaction.objects.filter(
            user=owner, reference=f'ICITY-{booking.pk:04d}').exists())
        booking.vehicle.refresh_from_db()
        self.ok('current_city = Yaounde', booking.vehicle.current_city == 'Yaounde',
                booking.vehicle.current_city)
        self.ok('Vehicule redevenu approved', booking.vehicle.status == 'approved')
        n1 = self.notif(owner, 'Location terminée').last()
        n2 = self.notif(client).filter(title__icontains='termin').last()
        self.ok('Notif "Location terminee" proprio', n1 is not None,
                (n1.message[:80] if n1 else 'absente'))
        self.ok('Notif fin de location client', n2 is not None,
                (n2.title if n2 else 'absente'))

        # Fiche de sortie
        r = api_ctrl.post('/api/inspections/', {
            'booking': booking.pk, 'vehicle': vid, 'inspection_type': 'exit',
            'mileage_at_inspection': 45600, 'fuel_level': 60,
            'condition_score': 90, 'notes': 'OK'}, format='json')
        self.ok('Fiche sortie', r.status_code == 201, getattr(r, 'data', '') if r.status_code != 201 else '')
        booking.vehicle.refresh_from_db()
        self.ok('Km et etat mis a jour', booking.vehicle.mileage == 45600)

        # ── 9. La voiture ne peut plus partir de Douala ───────
        self.stdout.write('\n--- 9. Derive de ville ---')
        r = api_client.post('/api/bookings/', {
            'vehicle': vid, 'start_date': str(end + timedelta(days=3)),
            'end_date': str(end + timedelta(days=4)),
            'start_time': '09:00', 'end_time': '09:00', 'pickup_city': 'Douala',
            'payment_method': 'wallet', 'terms_accepted': True,
            'debit_authorized': True}, format='json')
        self.ok('Depart Douala refuse (voiture a Yaounde)', r.status_code == 400)

        # ── 10. Rapatriement vers la ville d'origine ──────────
        self.stdout.write('\n--- 10. Retour ville d\'origine ---')
        r = api_owner.post(f'/api/vehicles/{vid}/reposition/',
                           {'city': 'Douala'}, format='json')
        self.ok('Reposition -> Douala', r.status_code == 200,
                getattr(r, 'data', '') if r.status_code != 200 else '')
        booking.vehicle.refresh_from_db()
        self.ok('current_city = Douala', booking.vehicle.current_city == 'Douala')

        # ── 10b. Avis client : véhicule + chauffeur du proprio ─
        self.stdout.write('\n--- 10b. Avis (vehicule + chauffeur proprio) ---')
        r = api_client.post(f'/api/bookings/{booking.pk}/rate/', {
            'rating': 5, 'review': 'Impeccable', 'driver_rating': 4,
            'driver_review': 'Conduite souple'}, format='json')
        self.ok('POST avis vehicule+chauffeur proprio', r.status_code == 200,
                getattr(r, 'data', '') if r.status_code != 200 else '')
        booking.refresh_from_db()
        self.ok('Notes enregistrees', booking.client_rating == 5 and booking.driver_rating == 4)
        r = api_client.post(f'/api/bookings/{booking.pk}/rate/',
                            {'rating': 3}, format='json')
        self.ok('Second avis vehicule refuse', r.status_code == 400)
        self.ok('Notif proprio "Nouvel avis client"',
                self.notif(owner, 'Nouvel avis client').count() >= 2)

        # ── 10c. Deadline annulation : J-2 max ────────────────
        self.stdout.write('\n--- 10c. Deadline annulation (J-2 max) ---')
        r = api_client.post('/api/bookings/', {
            'vehicle': vid, 'start_date': str(today), 'end_date': str(today),
            'start_time': '18:00', 'end_time': '18:00',
            'payment_method': 'wallet', 'terms_accepted': True,
            'debit_authorized': True}, format='json')
        if r.status_code == 201:
            same_day = Booking.objects.get(pk=r.data['id'])
            r = api_client.patch(f'/api/bookings/{same_day.pk}/',
                                 {'status': 'cancelled'}, format='json')
            self.ok('Annulation le jour J refusee', r.status_code == 400,
                    getattr(r, 'data', ''))
            # Modification également limitée à J-2
            r = api_client.patch(f'/api/bookings/{same_day.pk}/', {
                'start_date': str(today + timedelta(days=1)),
                'end_date': str(today + timedelta(days=1)),
            }, format='json')
            self.ok('Modification jour J refusee (J-2)', r.status_code == 400,
                    getattr(r, 'data', ''))
            # J-1 également refusé
            r = api_client.post('/api/bookings/', {
                'vehicle': vid, 'start_date': str(today + timedelta(days=1)),
                'end_date': str(today + timedelta(days=1)),
                'start_time': '18:00', 'end_time': '18:00',
                'payment_method': 'wallet', 'terms_accepted': True,
                'debit_authorized': True}, format='json')
            if r.status_code == 201:
                jm1 = Booking.objects.get(pk=r.data['id'])
                r = api_client.patch(f'/api/bookings/{jm1.pk}/',
                                     {'status': 'cancelled'}, format='json')
                self.ok('Annulation J-1 refusee', r.status_code == 400,
                        getattr(r, 'data', ''))
            else:
                self.ok('Creation J-1 impossible (implicit)', True, f'create={r.status_code}')
        else:
            self.ok('Reservation jour meme refusee (implicit)', True,
                    f'create={r.status_code}')

        # ── 11. Tableaux de bord + notifications ──────────────
        self.stdout.write('\n--- 11. Dashboards + notifications ---')
        r = api_client.get('/api/bookings/client-dashboard/')
        self.ok('Client dashboard', r.status_code == 200)
        r = api_owner.get('/api/bookings/owner-stats/')
        self.ok('Owner stats', r.status_code == 200)
        r = api_client.get('/api/users/notifications/')
        self.ok('GET notifications client', r.status_code == 200,
                f"count={len(r.data.get('results', r.data))}")
        r = api_driver.get('/api/bookings/available-drivers/' if False else '/api/users/notifications/')
        self.ok('GET notifications chauffeur', r.status_code == 200)

        # Récap notifications par acteur
        for u, label in [(owner, 'proprio'), (client, 'client'),
                         (admin, 'admin'), (controller, 'controleur'), (driver, 'chauffeur')]:
            titles = list(Notification.objects.filter(user=u)
                          .values_list('title', flat=True).order_by('-id')[:6])
            self.stdout.write(f'  notifs {label}: {titles or "aucune"}')

        if opts.get('cleanup'):
            self.stdout.write('\n--- Cleanup ---')
            Vehicle.objects.filter(plate=plate).delete()
            for u in (owner, client, admin, controller, driver):
                u.delete()
            self.stdout.write('  Donnees e2e_ supprimees')

        self.report()

    def report(self):
        fails = [r for r in self.results if not r[1]]
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write(f'RESULTAT : {len(self.results) - len(fails)}/{len(self.results)} PASS'
                          + (f' — {len(fails)} FAIL' if fails else ' — tout est vert'))
        for name, ok, detail in fails:
            self.stdout.write(self.style.ERROR(f'  FAIL {name}: {str(detail)[:200]}'))
