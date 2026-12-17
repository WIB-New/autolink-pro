from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AdminDriverApplicationViewSet,
    AdminDriverProfileViewSet,
    DriverEarningListView,
    DriverProfileViewSet,
)

# La candidature publique de chauffeur est retirée : les véhicules sont loués
# avec le chauffeur du propriétaire. Les candidatures existantes restent
# consultables côté admin (AdminDriverApplicationViewSet).
router = DefaultRouter()
router.register(r'profiles', DriverProfileViewSet, basename='driver-profile')
router.register(r'earnings', DriverEarningListView, basename='driver-earning')

admin_router = DefaultRouter()
admin_router.register(r'applications', AdminDriverApplicationViewSet, basename='admin-driver-application')
admin_router.register(r'profiles', AdminDriverProfileViewSet, basename='admin-driver-profile')

urlpatterns = [
    path('admin/', include(admin_router.urls)),
    path('', include(router.urls)),
]
