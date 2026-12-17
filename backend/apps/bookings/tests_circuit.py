"""Circuit complet de location, tous acteurs — test d'intégration.

Couvre : création véhicule (propriétaire) → validation admin → catalogue →
devis → recharge wallet → réservation + paiement → acceptation propriétaire →
chauffeur interne → inspections contrôleur → fin de location → repositionnement
→ annulations, litiges, modifications et cas limites.
"""
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.drivers.models import DriverProfile
from apps.payments.models import Payment, WalletTransaction
from apps.users.models import Notification, User
from apps.vehicles.models import Vehicle

from .models import Booking


def make_user(username, role='CLIENT', balance=0):
    return User.objects.create_user(
        username=username, email=f'{username}@test.cm', password='x',
        role=role, balance=balance)


def make_vehicle(owner, plate='LT-001-AA', status='approved', daily_rate=25000,
                 city='Douala', **extra):
    return Vehicle.objects.create(
        owner=owner, brand='Toyota', model='Corolla', year=2019, plate=plate,
        category='Berline', fuel='essence', seats=5, color='Blanc',
        mode='home', status=status, daily_rate=daily_rate,
        insurance_type='standard', insurance_expiry=date.today() + timedelta(days=300),
        market_value=15_000_000, mileage=60000, condition_score=80, city=city,
        **extra)


ROUTE_BFM_DLA = {
    'distance_km': Decimal('260'), 'duration_hours': Decimal('3.2'),
    'provider': 'test', 'cached': False,
}


class CircuitBase(APITestCase):
    """Acteurs : propriétaire, cliente, admin, contrôleur, chauffeur interne."""

    def setUp(self):
        self.owner = make_user('proprio', 'OWNER')
        self.client_user = make_user('fatou', 'CLIENT')
        self.admin = make_user('super-admin', 'ADMIN')
        self.controller = make_user('controleur', 'CONTROLLER')
        self.driver = make_user('chauffeur', 'DRIVER')
        DriverProfile.objects.create(driver=self.driver, is_online=True)
        self.start = date.today() + timedelta(days=3)
        self.end = self.start + timedelta(days=2)

    def topup(self, user, amount):
        self.client.force_authenticate(user)
        r = self.client.post('/api/payments/wallet/topup/', {
            'amount': amount, 'method': 'mtn', 'phone': '690000000'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        return r

    def book(self, user, vehicle, **over):
        payload = {
            'vehicle': vehicle.pk, 'start_date': str(self.start), 'end_date': str(self.end),
            'start_time': '09:00', 'end_time': '09:00',
            'driver_type': 'none', 'payment_method': 'wallet',
            'terms_accepted': True, 'debit_authorized': True,
        }
        payload.update(over)
        return self.client.post('/api/bookings/', payload, format='json')

    def booking_of(self, resp):
        return Booking.objects.get(pk=resp.data['id'])


class FullHappyPathTests(CircuitBase):
    """Parcours nominal complet : création véhicule (avec chauffeur du
    propriétaire déclaré) → validation admin → réservation → inspections →
    clôture → versements. Le chauffeur n'est pas un compte plateforme : le
    forfait chauffeur est reversé au propriétaire."""

    def test_full_circuit_with_owner_driver_and_inspections(self):
        # 1. Le propriétaire crée son véhicule + déclare son chauffeur → pending
        self.client.force_authenticate(self.owner)
        created = self.client.post('/api/vehicles/', {
            'brand': 'Toyota', 'model': 'Prado', 'year': 2021, 'plate': 'LT-777-PR',
            'category': 'SUV', 'fuel': 'diesel', 'seats': 7, 'color': 'Noir',
            'city': 'Douala', 'engine_power_hp': 170, 'daily_rate': 70000,
            'mode': 'home', 'insurance_type': 'all_risk',
            'insurance_expiry': str(date.today() + timedelta(days=300)),
            'driver_name': 'Nguemeni Paul', 'driver_phone': '+237690123456',
        }, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        vid = created.data['id']
        self.assertEqual(created.data['status'], 'pending')
        self.assertEqual(created.data['driver_name'], 'Nguemeni Paul')

        # Le propriétaire ne peut pas déclarer consommation ni ville actuelle
        self.assertEqual(self.client.patch(
            f'/api/vehicles/{vid}/', {'consumption_l_100km': '9.5'},
            format='json').status_code, 400)
        self.assertEqual(self.client.patch(
            f'/api/vehicles/{vid}/', {'current_city': 'Bafoussam'},
            format='json').status_code, 400)
        # Mais il corrige les infos de son chauffeur
        ok = self.client.patch(f'/api/vehicles/{vid}/',
                               {'driver_phone': '+237699000111'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.data)

        # Le véhicule pending n'apparaît pas au catalogue public
        self.client.force_authenticate(self.client_user)
        public = self.client.get('/api/vehicles/')
        plates = {v['plate'] for v in public.data.get('results', public.data)}
        self.assertNotIn('LT-777-PR', plates)

        # 2. L'admin valide → approved + visible au catalogue
        self.client.force_authenticate(self.admin)
        ok = self.client.patch(f'/api/vehicles/admin/{vid}/', {'status': 'approved'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.data)
        self.client.force_authenticate(self.client_user)
        public = self.client.get('/api/vehicles/')
        plates = {v['plate'] for v in public.data.get('results', public.data)}
        self.assertIn('LT-777-PR', plates)
        facets = self.client.get('/api/vehicles/facets/')
        self.assertIn('Douala', facets.data['cities'])

        # 3. Devis même ville → frais intervilles 0, pas de caution
        quote = self.client.post('/api/bookings/quote/', {
            'vehicle': vid, 'start_date': str(self.start), 'end_date': str(self.end),
            'start_time': '09:00', 'end_time': '09:00', 'driver_type': 'owner',
        }, format='json')
        self.assertEqual(quote.status_code, 200, quote.data)
        self.assertEqual(Decimal(quote.data['intercity_fee']), 0)
        self.assertNotIn('deposit_amount', quote.data)

        # 4. Solde insuffisant → refus net
        resp = self.client.post('/api/bookings/', {
            'vehicle': vid, 'start_date': str(self.start), 'end_date': str(self.end),
            'start_time': '09:00', 'end_time': '09:00', 'driver_type': 'owner',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 400, resp.data)

        # 5. Recharge MoMo sandbox puis réservation → confirmed, chauffeur du proprio
        self.topup(self.client_user, 400_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': vid, 'start_date': str(self.start), 'end_date': str(self.end),
            'start_time': '09:00', 'end_time': '09:00', 'driver_type': 'owner',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        booking = self.booking_of(resp)
        self.assertEqual(booking.status, 'confirmed')
        self.assertEqual(booking.owner_response, 'pending')
        self.assertIsNone(booking.driver_id)  # pas de compte plateforme
        self.assertTrue(booking.driver_fee > 0)
        payment = booking.payment
        self.assertEqual(payment.status, 'completed')
        self.assertEqual(payment.escrow_status, 'held')
        self.assertEqual(payment.deposit_amount, 0)

        # La réservation expose au client le chauffeur déclaré par le propriétaire
        self.assertEqual(resp.data['driver_name'], 'Nguemeni Paul')
        self.assertEqual(resp.data['driver_phone'], '+237699000111')
        detail = self.client.get(f'/api/bookings/{booking.pk}/')
        self.assertEqual(detail.data['driver_name'], 'Nguemeni Paul')
        self.assertEqual(detail.data['driver_phone'], '+237699000111')

        # Notification : proprio prévenu de se présenter avec son chauffeur
        notif = Notification.objects.filter(
            user=self.owner, title='Nouvelle réservation').last()
        self.assertIn('chauffeur', notif.message)
        self.assertFalse(Notification.objects.filter(
            user=self.driver, title='Nouvelle course').exists())

        # 6. Propriétaire accepte
        self.client.force_authenticate(self.owner)
        acc = self.client.post(f'/api/bookings/{booking.pk}/owner-accept/')
        self.assertEqual(acc.status_code, 200, acc.data)
        booking.refresh_from_db()
        self.assertEqual(booking.owner_response, 'accepted')

        # 7. Le propriétaire remet le véhicule (avec son chauffeur) → démarre
        self.client.force_authenticate(self.owner)
        act = self.client.patch(f'/api/bookings/{booking.pk}/', {'status': 'active'}, format='json')
        self.assertEqual(act.status_code, 200, act.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'active')
        # Le véhicule ne passe à 'rented' qu'à la date de début (ici +3 j)
        self.assertEqual(booking.vehicle.status, 'approved')

        # 8. Contrôleur : fiche d'entrée puis de sortie
        self.client.force_authenticate(self.controller)
        queue = self.client.get('/api/inspections/queue/?type=entry')
        self.assertEqual(queue.status_code, 200)
        insp_in = self.client.post('/api/inspections/', {
            'booking': booking.pk, 'vehicle': vid, 'inspection_type': 'entry',
            'mileage_at_inspection': 60000, 'fuel_level': 100,
            'condition_score': 90, 'notes': 'RAS',
        }, format='json')
        self.assertEqual(insp_in.status_code, 201, insp_in.data)

        # 9. Le propriétaire termine (voiture récupérée) → versements
        owner_balance_before = User.objects.get(pk=self.owner.pk).balance or 0
        self.client.force_authenticate(self.owner)
        done = self.client.patch(f'/api/bookings/{booking.pk}/', {'status': 'completed'}, format='json')
        self.assertEqual(done.status_code, 200, done.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'completed')
        booking.vehicle.refresh_from_db()
        self.assertEqual(booking.vehicle.status, 'approved')
        self.assertEqual(booking.vehicle.current_city, 'Douala')
        payment.refresh_from_db()
        self.assertEqual(payment.escrow_status, 'released')
        # Propriétaire : part nette location + forfait chauffeur (c'est SON chauffeur)
        owner_after = User.objects.get(pk=self.owner.pk).balance
        self.assertEqual(owner_after - owner_balance_before,
                         booking.owner_amount + booking.driver_fee)
        self.assertFalse(hasattr(booking, 'driver_earning'))

        # Fiche de sortie possible après clôture
        self.client.force_authenticate(self.controller)
        insp_out = self.client.post('/api/inspections/', {
            'booking': booking.pk, 'vehicle': vid, 'inspection_type': 'exit',
            'mileage_at_inspection': 60800, 'fuel_level': 75,
            'condition_score': 88, 'notes': 'Petite rayure aile droite',
        }, format='json')
        self.assertEqual(insp_out.status_code, 201, insp_out.data)
        booking.vehicle.refresh_from_db()
        self.assertEqual(booking.vehicle.condition_score, 88)
        self.assertEqual(booking.vehicle.mileage, 60800)


class PromoPricingTests(CircuitBase):
    """Promotion propriétaire : tarif journalier réduit affiché et facturé."""

    def test_promo_price_used_for_booking(self):
        vehicle = make_vehicle(self.owner, 'LT-900-PM', city='Douala', daily_rate=25000)
        vehicle.promo_active = True
        vehicle.promo_price = Decimal('17500')
        vehicle.save()  # save() re-borne daily_rate mais conserve la promo
        vehicle.refresh_from_db()
        expected_pct = int(round((vehicle.daily_rate - 17500) * 100 / vehicle.daily_rate))
        self.assertEqual(vehicle.promo_percent, expected_pct)
        self.assertGreater(vehicle.promo_percent, 0)
        self.assertEqual(vehicle.effective_rate, Decimal('17500'))

        self.topup(self.client_user, 1_000_000)
        self.client.force_authenticate(self.client_user)
        resp = self.book(self.client_user, vehicle)
        self.assertEqual(resp.status_code, 201, resp.data)
        booking = self.booking_of(resp)
        self.assertEqual(booking.daily_rate, Decimal('17500'))

        # Promo désactivée → le tarif normal redevient le prix facturé
        vehicle.promo_active = False
        vehicle.save()
        vehicle.refresh_from_db()
        resp2 = self.book(self.client_user, vehicle,
                          start_date=str(self.end + timedelta(days=5)),
                          end_date=str(self.end + timedelta(days=7)))
        self.assertEqual(resp2.status_code, 201, resp2.data)
        self.assertEqual(self.booking_of(resp2).daily_rate, vehicle.daily_rate)

    def test_promo_must_be_below_normal_rate(self):
        vehicle = make_vehicle(self.owner, 'LT-901-PM', city='Douala', daily_rate=25000)
        self.client.force_authenticate(self.owner)
        resp = self.client.patch(f'/api/vehicles/{vehicle.pk}/', {
            'promo_active': 'true', 'promo_price': '30000',
        }, format='multipart')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('promo_price', resp.data)


class IntercityDriftTests(CircuitBase):
    """Dérive interville : locations successives et rapatriement."""

    def setUp(self):
        super().setUp()
        self.vehicle = make_vehicle(self.owner, 'LT-500-IC', city='Douala')
        # Un second véhicule « vit » à Bafoussam → ville valide au catalogue
        make_vehicle(self.owner, 'LT-600-BF', city='Bafoussam')
        self.balo = 1_000_000

    def test_intercity_chain_and_reposition(self):
        self.topup(self.client_user, self.balo)

        # Devis Douala → Bafoussam : frais sur le trajet RETOUR Bafoussam→Douala
        with patch('apps.bookings.intercity.route_between', return_value=ROUTE_BFM_DLA) as route:
            quote = self.client.post('/api/bookings/quote/', {
                'vehicle': self.vehicle.pk, 'start_date': str(self.start),
                'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
                'dropoff_city': 'Bafoussam',
            }, format='json')
            self.assertEqual(quote.status_code, 200, quote.data)
            route.assert_called_once()
            args = route.call_args[0]
            self.assertEqual((args[0], args[1]), ('Bafoussam', 'Douala'))
            fee = Decimal(quote.data['intercity_fee'])
            self.assertGreater(fee, 0)
            self.assertEqual(Decimal(quote.data['intercity_distance_km']), Decimal('260'))

            # Réservation payée → frais figés sur la réservation
            resp = self.client.post('/api/bookings/', {
                'vehicle': self.vehicle.pk, 'start_date': str(self.start),
                'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
                'dropoff_city': 'Bafoussam', 'driver_type': 'owner', 'payment_method': 'wallet',
                'terms_accepted': True, 'debit_authorized': True,
            }, format='json')
            self.assertEqual(resp.status_code, 201, resp.data)
        booking = self.booking_of(resp)
        self.assertEqual(booking.intercity_fee, fee)
        self.assertEqual(booking.pickup_city, 'Douala')
        self.assertEqual(booking.dropoff_city, 'Bafoussam')
        # Les frais intervilles et le forfait chauffeur ne sont jamais inclus
        # dans la part location
        expected_owner = (booking.subtotal - booking.intercity_fee
                          - booking.driver_fee - booking.commission_amount)
        self.assertEqual(booking.owner_amount, expected_owner)

        # Fin de location par le propriétaire → voiture à Bafoussam.
        # Le propriétaire encaisse : part location + forfait chauffeur +
        # rapatriement (carburant + retour chauffeur) ; la marge reste à AutoLink.
        self.client.force_authenticate(self.owner)
        owner_bal_before = User.objects.get(pk=self.owner.pk).balance or 0
        done = self.client.patch(f'/api/bookings/{booking.pk}/', {'status': 'completed'}, format='json')
        self.assertEqual(done.status_code, 200, done.data)
        owner_after = User.objects.get(pk=self.owner.pk).balance
        repat = booking.intercity_fuel_cost + booking.intercity_driver_cost
        self.assertGreater(repat, 0)
        self.assertEqual(
            owner_after - owner_bal_before,
            booking.owner_amount + booking.driver_fee + repat)
        self.assertTrue(WalletTransaction.objects.filter(
            user=self.owner, reference=f'ICITY-{booking.pk:04d}').exists())
        self.vehicle.refresh_from_db()
        self.assertEqual(self.vehicle.current_city, 'Bafoussam')
        notif = Notification.objects.filter(user=self.owner, title='Location terminée').last()
        self.assertIn('Bafoussam', notif.message)

        # Facets : la voiture est proposée depuis Bafoussam
        facets = self.client.get('/api/vehicles/facets/')
        self.assertIn('Bafoussam', facets.data['cities'])

        # Un nouveau client ne peut pas la prendre à Douala
        self.topup(self.client_user, self.balo)
        bad = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.end + timedelta(days=2)),
            'end_date': str(self.end + timedelta(days=3)),
            'start_time': '09:00', 'end_time': '09:00', 'pickup_city': 'Douala',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(bad.status_code, 400)

        # Bafoussam → Douala : le retour vers l'origine est facturé aussi
        with patch('apps.bookings.intercity.route_between', return_value=ROUTE_BFM_DLA):
            resp2 = self.client.post('/api/bookings/', {
                'vehicle': self.vehicle.pk, 'start_date': str(self.end + timedelta(days=2)),
                'end_date': str(self.end + timedelta(days=3)),
                'start_time': '09:00', 'end_time': '09:00',
                'pickup_city': 'Bafoussam', 'dropoff_city': 'Douala',
                'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
            }, format='json')
            self.assertEqual(resp2.status_code, 201, resp2.data)
        booking2 = self.booking_of(resp2)
        self.assertGreater(booking2.intercity_fee, 0)

        # Tant qu'une réservation attend la voiture, reposition impossible
        self.client.force_authenticate(self.owner)
        blocked = self.client.post(f'/api/vehicles/{self.vehicle.pk}/reposition/',
                                   {'city': 'Douala'}, format='json')
        self.assertEqual(blocked.status_code, 400)

        # Le client 2 annule → remboursement intégral (avant départ)
        self.client.force_authenticate(self.client_user)
        bal_before = User.objects.get(pk=self.client_user.pk).balance
        cancel = self.client.patch(f'/api/bookings/{booking2.pk}/', {'status': 'cancelled'}, format='json')
        self.assertEqual(cancel.status_code, 200, cancel.data)
        self.client_user.refresh_from_db()
        self.assertEqual(self.client_user.balance, bal_before + booking2.subtotal)

        # Le propriétaire (ou le chauffeur AutoLink) ramène la voiture → reposition
        self.client.force_authenticate(self.owner)
        repo = self.client.post(f'/api/vehicles/{self.vehicle.pk}/reposition/',
                                {'city': 'Douala'}, format='json')
        self.assertEqual(repo.status_code, 200, repo.data)
        self.vehicle.refresh_from_db()
        self.assertEqual(self.vehicle.current_city, 'Douala')
        self.assertTrue(Notification.objects.filter(
            user=self.admin, title='Véhicule repositionné').exists())


class CancellationAndRefusalTests(CircuitBase):
    def setUp(self):
        super().setUp()
        self.vehicle = make_vehicle(self.owner, 'LT-700-CN')

    def _confirmed_booking(self, **over):
        self.topup(self.client_user, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
            **over}, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        return self.booking_of(resp)

    def test_client_cancel_before_start_refunds_full(self):
        booking = self._confirmed_booking()
        bal_before = User.objects.get(pk=self.client_user.pk).balance
        r = self.client.patch(f'/api/bookings/{booking.pk}/', {'status': 'cancelled'}, format='json')
        self.assertEqual(r.status_code, 200, r.data)
        self.client_user.refresh_from_db()
        self.assertEqual(self.client_user.balance, bal_before + booking.subtotal)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'cancelled')
        notif = Notification.objects.filter(user=self.client_user, title='Réservation annulée').last()
        self.assertNotIn('caution', notif.message.lower())

    def test_owner_refusal_cancels_and_refunds(self):
        booking = self._confirmed_booking()
        self.client.force_authenticate(self.owner)
        r = self.client.post(f'/api/bookings/{booking.pk}/owner-refuse/', {'reason': 'Véhicule en panne'})
        self.assertEqual(r.status_code, 200, r.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'cancelled')
        self.assertEqual(booking.owner_response, 'refused')
        self.client_user.refresh_from_db()
        self.assertEqual(self.client_user.balance, 500_000)
        notif = Notification.objects.filter(user=self.client_user, title='Réservation refusée').last()
        self.assertIn('remboursé', notif.message)

    def test_client_cannot_cancel_after_start(self):
        booking = self._confirmed_booking()
        booking.status = 'active'
        booking.save(update_fields=['status'])
        r = self.client.patch(f'/api/bookings/{booking.pk}/', {'status': 'cancelled'}, format='json')
        self.assertEqual(r.status_code, 400)

    def test_double_booking_conflict_rejected(self):
        self._confirmed_booking()
        other = make_user('autre-client', 'CLIENT')
        self.topup(other, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '10:00', 'end_time': '10:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 400)


class DisputeLifecycleTests(CircuitBase):
    def setUp(self):
        super().setUp()
        self.vehicle = make_vehicle(self.owner, 'LT-800-LT')

    def _active_booking(self):
        self.topup(self.client_user, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        booking = self.booking_of(resp)
        booking.status = 'active'
        booking.save(update_fields=['status'])
        return booking

    def test_dispute_arbitration_full_refund(self):
        booking = self._active_booking()
        # Le client signale un problème → litige + séquestre gelé
        disp = self.client.post(f'/api/bookings/{booking.pk}/dispute/', {'reason': 'Climatisation HS'})
        self.assertEqual(disp.status_code, 200, disp.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'disputed')
        self.assertEqual(booking.payment.escrow_status, 'disputed')
        self.assertTrue(Notification.objects.filter(user=self.admin, title='Litige à arbitrer').exists())

        # Le propriétaire répond
        self.client.force_authenticate(self.owner)
        resp = self.client.post(f'/api/bookings/{booking.pk}/dispute-response/',
                                {'response': 'La clim fonctionnait au départ.'})
        self.assertEqual(resp.status_code, 200, resp.data)

        # L'admin tranche en faveur du client → remboursement total
        self.client.force_authenticate(self.admin)
        bal_before = User.objects.get(pk=self.client_user.pk).balance
        dec = self.client.post(f'/api/bookings/{booking.pk}/resolve-dispute/',
                               {'decision': 'refund', 'note': 'Panne avérée'})
        self.assertEqual(dec.status_code, 200, dec.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'cancelled')
        self.assertEqual(booking.dispute_decision, 'refund')
        self.client_user.refresh_from_db()
        self.assertEqual(self.client_user.balance, bal_before + booking.subtotal)

    def test_dispute_arbitration_release_pays_owner(self):
        booking = self._active_booking()
        self.client.post(f'/api/bookings/{booking.pk}/dispute/', {'reason': 'Retard retour'})
        self.client.force_authenticate(self.admin)
        owner_before = User.objects.get(pk=self.owner.pk).balance or 0
        dec = self.client.post(f'/api/bookings/{booking.pk}/resolve-dispute/',
                               {'decision': 'release', 'note': 'Retard client avéré'})
        self.assertEqual(dec.status_code, 200, dec.data)
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'completed')
        self.owner.refresh_from_db()
        self.assertEqual(self.owner.balance - owner_before, booking.owner_amount)

    def test_dispute_not_allowed_on_pending(self):
        self.topup(self.client_user, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        booking = self.booking_of(resp)
        booking.status = 'pending'
        booking.save(update_fields=['status'])
        r = self.client.post(f'/api/bookings/{booking.pk}/dispute/', {'reason': 'test'})
        self.assertEqual(r.status_code, 400)


class ModificationTests(CircuitBase):
    def setUp(self):
        super().setUp()
        self.vehicle = make_vehicle(self.owner, 'LT-900-MD')

    def _confirmed(self):
        self.topup(self.client_user, 800_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        return self.booking_of(resp)

    def test_client_modification_owner_accepts(self):
        booking = self._confirmed()
        old_subtotal = booking.subtotal
        new_end = self.end + timedelta(days=2)
        edit = self.client.patch(f'/api/bookings/{booking.pk}/', {
            'end_date': str(new_end), 'end_time': '09:00'}, format='json')
        self.assertEqual(edit.status_code, 200, edit.data)
        booking.refresh_from_db()
        self.assertIsNotNone(booking.modification)
        self.assertEqual(booking.owner_response, 'pending')

        # Le propriétaire accepte → nouvelles dates appliquées
        self.client.force_authenticate(self.owner)
        acc = self.client.post(f'/api/bookings/{booking.pk}/owner-accept/')
        self.assertEqual(acc.status_code, 200, acc.data)
        booking.refresh_from_db()
        self.assertIsNone(booking.modification)
        self.assertEqual(booking.end_date, new_end)
        self.assertEqual(booking.days, 4)
        self.assertGreater(booking.subtotal, old_subtotal)
        self.assertEqual(booking.owner_response, 'accepted')

    def test_client_modification_owner_refuses(self):
        booking = self._confirmed()
        old_end = booking.end_date
        edit = self.client.patch(f'/api/bookings/{booking.pk}/', {
            'end_date': str(self.end + timedelta(days=1))}, format='json')
        self.assertEqual(edit.status_code, 200, edit.data)
        self.client.force_authenticate(self.owner)
        ref = self.client.post(f'/api/bookings/{booking.pk}/owner-refuse/')
        self.assertEqual(ref.status_code, 200, ref.data)
        booking.refresh_from_db()
        self.assertIsNone(booking.modification)
        self.assertEqual(booking.end_date, old_end)
        self.assertEqual(booking.status, 'confirmed')


class AccessControlTests(CircuitBase):
    def setUp(self):
        super().setUp()
        self.vehicle = make_vehicle(self.owner, 'LT-300-AC')

    def test_scoped_lists_and_permissions(self):
        self.topup(self.client_user, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet', 'terms_accepted': True, 'debit_authorized': True,
        }, format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        booking = self.booking_of(resp)

        # Le client ne voit que ses réservations
        mine = self.client.get('/api/bookings/')
        ids = {b['id'] for b in mine.data.get('results', mine.data)}
        self.assertIn(booking.pk, ids)

        # Un autre client ne voit pas la réservation ni ne peut la toucher
        intruder = make_user('intrus', 'CLIENT')
        self.client.force_authenticate(intruder)
        other_list = self.client.get('/api/bookings/')
        ids = {b['id'] for b in other_list.data.get('results', other_list.data)}
        self.assertNotIn(booking.pk, ids)
        self.assertEqual(self.client.patch(
            f'/api/bookings/{booking.pk}/', {'status': 'cancelled'}, format='json').status_code, 404)
        self.assertEqual(self.client.post(f'/api/bookings/{booking.pk}/owner-accept/').status_code, 404)

        # Le propriétaire ne peut pas annuler la réservation du client
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(
            f'/api/bookings/{booking.pk}/', {'status': 'cancelled'}, format='json').status_code, 403)

        # Chauffeur plateforme non assigné : réservation invisible → 404
        self.client.force_authenticate(self.driver)
        self.assertEqual(self.client.patch(
            f'/api/bookings/{booking.pk}/', {'status': 'completed'}, format='json').status_code, 404)

        # Anonyme : rien
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f'/api/bookings/{booking.pk}/').status_code, 401)

    def test_terms_required_for_timed_booking(self):
        self.topup(self.client_user, 500_000)
        resp = self.client.post('/api/bookings/', {
            'vehicle': self.vehicle.pk, 'start_date': str(self.start),
            'end_date': str(self.end), 'start_time': '09:00', 'end_time': '09:00',
            'payment_method': 'wallet',
        }, format='json')
        self.assertEqual(resp.status_code, 400)
        self.assertIn('terms_accepted', resp.data)
