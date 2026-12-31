from django.conf.urls import include
from django.urls import path
from django.contrib import admin
from rest_framework.routers import DefaultRouter
from memtree.views import (
    CSRFTokenView,
    LogoutView,
    RegisterView,
    PasswordChangeView,
    DeleteAccountView,
    MeView,
    HelpView,
)
from memtree.auth_views import CookieTokenObtainPairView, CookieTokenRefreshView
from item.views import ItemViewSet

router = DefaultRouter()
router.register(r"items", ItemViewSet)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(router.urls)),
    path("api/token/", CookieTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", CookieTokenRefreshView.as_view(), name="token_refresh"),
    path("api/logout/", LogoutView.as_view(), name="api_logout"),
    path("api/csrf/", CSRFTokenView.as_view(), name="api_csrf"),
    path("api/register/", RegisterView.as_view(), name="api_register"),
    path(
        "api/password-change/", PasswordChangeView.as_view(), name="api_password_change"
    ),
    path("api/delete-account/", DeleteAccountView.as_view(), name="api_delete_account"),
    path("api/me/", MeView.as_view(), name="api_me"),
    path("api/help/", HelpView.as_view(), name="api_help"),
]
