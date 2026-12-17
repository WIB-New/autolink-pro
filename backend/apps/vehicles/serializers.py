from decimal import Decimal

from rest_framework import serializers
from pathlib import Path
from .models import Vehicle, VehiclePhoto, VehicleAvailability, pricing_config


class VehiclePhotoSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = VehiclePhoto
        fields = ['id', 'image', 'kind', 'position', 'caption', 'uploaded_at']
        read_only_fields = fields

    def get_image(self, obj):
        if not obj.image:
            return ''
        url = obj.image.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url


class VehicleMediaUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehiclePhoto
        fields = ['image', 'kind', 'position', 'caption']

    IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'}
    VIDEO_EXTS = {'.mp4', '.webm', '.mov', '.avi', '.mkv'}
    MAX_IMAGE_SIZE = 10 * 1024 * 1024
    MAX_VIDEO_SIZE = 100 * 1024 * 1024

    def validate_image(self, file):
        ext = Path(file.name).suffix.lower()
        is_video = ext in self.VIDEO_EXTS
        if ext not in self.IMAGE_EXTS and not is_video:
            raise serializers.ValidationError(f'Type de fichier « {ext or "inconnu"} » non supporté (images et vidéos uniquement).')
        limit = self.MAX_VIDEO_SIZE if is_video else self.MAX_IMAGE_SIZE
        if file.size > limit:
            raise serializers.ValidationError(f'Fichier trop volumineux (max {limit // (1024 * 1024)} Mo).')
        return file

    def validate(self, attrs):
        ext = Path(attrs['image'].name).suffix.lower()
        attrs['kind'] = 'video' if ext in self.VIDEO_EXTS else 'image'
        return attrs


class VehicleSerializer(serializers.ModelSerializer):
    is_favorite = serializers.SerializerMethodField()
    availability_message = serializers.SerializerMethodField()
    estimated_consumption_l_100km = serializers.SerializerMethodField()

    def get_is_favorite(self, obj):
        user = self.context.get('request').user if self.context.get('request') else None
        if not user or not user.is_authenticated:
            return False
        return obj.favorites.filter(user=user).exists()
    photos = VehiclePhotoSerializer(many=True, read_only=True)
    owner_name = serializers.SerializerMethodField()
    owner_phone = serializers.SerializerMethodField()
    price_min = serializers.ReadOnlyField()
    price_max = serializers.ReadOnlyField()
    promo_percent = serializers.ReadOnlyField()
    tier_label = serializers.CharField(source='get_tier_display', read_only=True)

    class Meta:
        model = Vehicle
        fields = '__all__'
        read_only_fields = ['owner', 'tier', 'computed_rate', 'deposit_amount', 'km_included_per_day',
                            'extra_km_rate', 'total_bookings', 'total_earned',
                            'rating', 'rating_count', 'is_favorite', 'created_at', 'updated_at']

    def get_owner_name(self, obj):
        return obj.owner.get_full_name()

    def get_owner_phone(self, obj):
        user = self.context.get('request').user if self.context.get('request') else None
        return obj.owner.phone if user and user.is_authenticated and user.role in ('ADMIN', 'CONTROLLER') else ''

    def get_availability_message(self, obj):
        request = self.context.get('request')
        if not request:
            return ''
        start = request.query_params.get('start') or request.query_params.get('start_date')
        end = request.query_params.get('end') or request.query_params.get('end_date') or start
        if not start:
            return ''
        overlapping = obj.bookings.filter(
            status__in=('pending', 'confirmed', 'active'),
            start_date__lte=end,
            end_date__gte=start,
        ).exists()
        return 'Ce véhicule est déjà réservé sur cette période.' if overlapping else ''

    def get_estimated_consumption_l_100km(self, obj):
        """Consommation estimée (théorique) à la vitesse de secours — affichage fiche technique."""
        from apps.bookings.intercity import _consumption
        from apps.users.models import PlatformSettings
        ps = PlatformSettings.current()
        consumption, _ = _consumption(obj, ps.intercity_fallback_speed_kmh, ps)
        return str(consumption.quantize(Decimal('0.01')))

    def validate(self, attrs):
        request = self.context.get('request')
        if request and request.user.role == 'OWNER':
            if attrs.get('status') not in (None, 'suspended'):
                raise serializers.ValidationError({'status': 'Le statut est géré par AutoLink.'})
            for field in ('current_city', 'consumption_l_100km'):
                if field in attrs:
                    raise serializers.ValidationError({field: 'Cette caractéristique est corrigée par AutoLink.'})
        if request and request.user.role in ('OWNER', 'ADMIN'):
            if 'daily_rate' in attrs:
                # Rejette explicitement un tarif hors plage plutôt que de le
                # borner silencieusement dans save().
                probe = self.instance or Vehicle()
                for k, v in attrs.items():
                    setattr(probe, k, v)
                probe.tier = probe.classify()
                indicative = float(probe.compute_rate())
                margin = float(pricing_config()['price_margin'])
                lo, hi = round(indicative * (1 - margin)), round(indicative * (1 + margin))
                if not lo <= float(attrs['daily_rate']) <= hi:
                    raise serializers.ValidationError({
                        'daily_rate': (f'Le tarif doit rester entre {lo} et {hi} FCFA/jour '
                                       f'(±{margin:.0%} du tarif indicatif {int(indicative)} F).')
                    })
        promo = attrs.get('promo_price')
        active = attrs.get('promo_active', getattr(self.instance, 'promo_active', False))
        if promo is not None:
            if float(promo) <= 0:
                raise serializers.ValidationError({'promo_price': 'Tarif promotionnel invalide.'})
            rate = float(attrs.get('daily_rate', getattr(self.instance, 'daily_rate', 0) or 0))
            if active and rate and float(promo) >= rate:
                raise serializers.ValidationError({
                    'promo_price': 'Le tarif promotionnel doit être inférieur au tarif normal.'})
        return attrs

    def update(self, instance, validated_data):
        old_city = instance.current_city
        vehicle = super().update(instance, validated_data)
        request = self.context.get('request')
        if (old_city != vehicle.current_city and request
                and request.user != vehicle.owner):
            from apps.users.models import Notification
            Notification.objects.create(
                user=vehicle.owner, title='Véhicule repositionné',
                message=f'Votre véhicule {vehicle} a été déclaré à {vehicle.current_city} '
                        f'par AutoLink (précédemment {old_city}).')
        return vehicle


class VehicleAvailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleAvailability
        fields = '__all__'
        read_only_fields = ['vehicle']

    def validate(self, attrs):
        if attrs['end_date'] < attrs['start_date']:
            raise serializers.ValidationError({'end_date': 'La fin ne peut pas précéder le début.'})
        return attrs
