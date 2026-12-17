"""Calcul des frais intervilles.

Le coût couvre le retour du véhicule depuis la ville de restitution vers la
ville de prise en charge : carburant théorique + chauffeur de retour + marge
AutoLink. Les itinéraires proviennent des données OpenStreetMap via OSRM et
sont conservés en cache pour éviter de recalculer chaque devis.
"""

from __future__ import annotations

import unicodedata
from decimal import Decimal
from math import asin, cos, radians, sin, sqrt
from decimal import ROUND_CEILING

import requests
from django.conf import settings
from django.utils import timezone

from .models import RouteCache

ZERO = Decimal('0')
CENT = Decimal('0.01')


def norm_city(city):
    """Clé stable insensible à la casse et aux accents."""
    value = unicodedata.normalize('NFKD', str(city or '').strip())
    return ''.join(c for c in value if not unicodedata.combining(c)).lower()


def platform_cities():
    """Villes réellement exploitées : véhicules approuvés ou en location."""
    from apps.vehicles.models import Vehicle
    rows = Vehicle.objects.filter(status__in=('approved', 'rented')).values_list('city', 'current_city')
    cities = {city.strip() for pair in rows for city in pair if city and city.strip()}
    return sorted(cities, key=norm_city)


def _geocode(city):
    response = requests.get(
        'https://nominatim.openstreetmap.org/search',
        params={'q': city, 'format': 'json', 'limit': 1},
        headers={'User-Agent': getattr(settings, 'INTERCITY_USER_AGENT', 'AutoLinkPro/1.0')},
        timeout=getattr(settings, 'INTERCITY_TIMEOUT', 8),
    )
    response.raise_for_status()
    data = response.json()
    if not data:
        raise ValueError(f'Ville introuvable : {city}')
    return float(data[0]['lat']), float(data[0]['lon'])


def _haversine_km(a, b):
    lat1, lon1 = map(radians, a)
    lat2, lon2 = map(radians, b)
    dlat, dlon = lat2 - lat1, lon2 - lon1
    value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 6371 * 2 * asin(sqrt(value))


def route_between(origin_city, destination_city):
    """Distance/durée routière entre deux villes, avec cache RouteCache."""
    origin = norm_city(origin_city)
    destination = norm_city(destination_city)
    if not origin or origin == destination:
        return {
            'origin': origin_city or '',
            'destination': destination_city or '',
            'distance_km': ZERO,
            'duration_hours': ZERO,
            'provider': 'same_city',
            'cached': False,
        }

    cache = RouteCache.objects.filter(origin_city=origin, destination_city=destination).first()
    if cache:
        return {
            'origin': origin_city,
            'destination': destination_city,
            'distance_km': Decimal(str(cache.distance_km)),
            'duration_hours': Decimal(str(cache.duration_hours)),
            'provider': cache.provider,
            'cached': True,
        }

    start = _geocode(origin_city)
    end = _geocode(destination_city)
    distance = duration = None
    provider = 'osrm'
    try:
        response = requests.get(
            f'{getattr(settings, "OSRM_BASE_URL", "https://router.project-osrm.org")}/route/v1/driving/'
            f'{start[1]},{start[0]};{end[1]},{end[0]}',
            params={'overview': 'false'},
            headers={'User-Agent': getattr(settings, 'INTERCITY_USER_AGENT', 'AutoLinkPro/1.0')},
            timeout=getattr(settings, 'INTERCITY_TIMEOUT', 8),
        )
        response.raise_for_status()
        route = (response.json().get('routes') or [None])[0]
        if route:
            distance = Decimal(str(route['distance'])) / 1000
            duration = Decimal(str(route['duration'])) / 3600
    except Exception:
        distance = duration = None

    if distance is None:
        # Dernier secours : distance à vol d'oiseau majorée de 25 % (routes réelles)
        provider = 'haversine_estimate'
        distance = Decimal(str(_haversine_km(start, end))) * Decimal('1.25')
        duration = ZERO

    distance = distance.quantize(Decimal('0.01'))
    duration = duration.quantize(Decimal('0.01'))
    RouteCache.objects.update_or_create(
        origin_city=origin,
        destination_city=destination,
        defaults={
            'distance_km': distance,
            'duration_hours': duration,
            'provider': provider,
            'updated_at': timezone.now(),
        },
    )
    return {
        'origin': origin_city,
        'destination': destination_city,
        'distance_km': distance,
        'duration_hours': duration,
        'provider': provider,
        'cached': False,
    }


def _lookup(mapping, fuel, default):
    fuel_key = norm_city(fuel).replace(' ', '_')
    return Decimal(str((mapping or {}).get(fuel_key, (mapping or {}).get(norm_city(fuel), default))))


def _consumption(vehicle, speed, ps):
    """Consommation en L/100 km : correction admin prioritaire, sinon estimation."""
    if vehicle.consumption_l_100km:
        # Consommation saisie : source déclarée (constructeur ou correction admin).
        source = getattr(vehicle, 'consumption_source', '') or 'admin_override'
        return Decimal(str(vehicle.consumption_l_100km)), source

    power_hp = Decimal(str(vehicle.engine_power_hp or ps.default_engine_power_hp or 120))
    power_kw = power_hp * Decimal('0.7355')
    speed = Decimal(str(speed or ps.intercity_fallback_speed_kmh or 45))
    if norm_city(vehicle.fuel) == 'electric':
        # Électrique : l'énergie soutirée est directement en kWh — pas de CS/densité.
        utilization = Decimal(str(ps.electric_utilization_rate or 0.18))
        efficiency = Decimal(str(ps.electric_motor_efficiency or 0.9))
        consumption = ZERO if efficiency <= 0 else power_kw * utilization / efficiency * 100 / max(speed, Decimal('1'))
    else:
        cs = Decimal(str(ps.specific_fuel_consumption_g_kwh or 260))
        utilization = Decimal(str(ps.engine_utilization_rate or 0.35))
        density = _lookup(ps.fuel_densities, vehicle.fuel, 780)
        litres_hour = ZERO if density <= 0 else power_kw * cs * utilization / density
        consumption = litres_hour * 100 / max(speed, Decimal('1'))
    consumption *= Decimal(str(ps.consumption_safety_factor or 1))
    low = Decimal(str(ps.min_consumption_l_100km or 4))
    high = Decimal(str(ps.max_consumption_l_100km or 35))
    return min(max(consumption, low), high), 'estimated'


def estimate_intercity(vehicle, pickup_city, dropoff_city):
    """Détail complet des frais intervilles pour un devis/réservation."""
    from apps.users.models import PlatformSettings
    ps = PlatformSettings.current()
    pickup = (pickup_city or '').strip()
    dropoff = (dropoff_city or pickup).strip() or pickup
    same = norm_city(pickup) == norm_city(dropoff)
    empty = {
        'distance_km': ZERO, 'duration_hours': ZERO, 'average_speed_kmh': ZERO,
        'consumption_l_100km': ZERO, 'fuel_liters': ZERO, 'fuel_cost': ZERO,
        'return_days': 0, 'driver_return_cost': ZERO, 'margin_amount': ZERO,
        'total_fee': ZERO,
        'details': {'pickup_city': pickup, 'dropoff_city': dropoff, 'same_city': True},
    }
    if same:
        return empty

    route = route_between(dropoff, pickup)
    distance = Decimal(str(route['distance_km']))
    duration = Decimal(str(route['duration_hours']))
    speed = distance / duration if duration > 0 else Decimal(str(ps.intercity_fallback_speed_kmh or 45))
    speed = speed.quantize(Decimal('0.01'))
    consumption, source = _consumption(vehicle, speed, ps)
    liters = (distance * consumption / 100).quantize(Decimal('0.01'))
    fuel_price = _lookup(ps.fuel_prices, vehicle.fuel, 0)
    fuel_cost = (liters * fuel_price).quantize(CENT)
    day_hours = Decimal(str(ps.intercity_return_day_hours or 8))
    return_days = max(1, int((duration / day_hours).to_integral_value(rounding=ROUND_CEILING))) if duration > 0 else 1
    driver_cost = (Decimal(return_days) * Decimal(str(ps.driver_return_daily_fee or 0))).quantize(CENT)
    base = fuel_cost + driver_cost
    margin = (base * Decimal(str(ps.intercity_margin_rate or 0))).quantize(CENT)
    total = (base + margin).quantize(CENT)

    return {
        'distance_km': distance,
        'duration_hours': duration,
        'average_speed_kmh': speed,
        'consumption_l_100km': consumption.quantize(Decimal('0.01')),
        'fuel_liters': liters,
        'fuel_cost': fuel_cost,
        'return_days': return_days,
        'driver_return_cost': driver_cost,
        'margin_amount': margin,
        'total_fee': total,
        'details': {
            'pickup_city': pickup,
            'dropoff_city': dropoff,
            'same_city': False,
            'route_origin': dropoff,
            'route_destination': pickup,
            'route_provider': route['provider'],
            'route_cached': route['cached'],
            'fuel': vehicle.fuel,
            'fuel_price': str(fuel_price),
            'consumption_unit': 'kWh/100km' if norm_city(vehicle.fuel) == 'electric' else 'L/100km',
            'engine_power_hp': str(vehicle.engine_power_hp or ps.default_engine_power_hp),
            'consumption_source': source,
            'specific_consumption_g_kwh': str(ps.specific_fuel_consumption_g_kwh),
            'engine_utilization_rate': str(ps.engine_utilization_rate),
            'electric_utilization_rate': str(ps.electric_utilization_rate),
            'electric_motor_efficiency': str(ps.electric_motor_efficiency),
            'consumption_safety_factor': str(ps.consumption_safety_factor),
            'driver_return_daily_fee': str(ps.driver_return_daily_fee),
            'intercity_margin_rate': str(ps.intercity_margin_rate),
        },
    }
