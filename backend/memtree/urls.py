from django.conf import settings
from django.conf.urls import include
from django.urls import path, re_path
from django.contrib import admin
from rest_framework.routers import DefaultRouter
from memtree.auth import CookieTokenObtainPairView, CookieTokenRefreshView
from memtree.views import (
    index, login, logout, registration, delete_account, user_help,
    password_change, api_logout, csrf_token, dev_spa,
    api_register, api_password_change, api_delete_account, api_me, api_help)
from item.views import ItemViewSet

router = DefaultRouter()
router.register(r'items', ItemViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include(router.urls)),
    path('api/token/', CookieTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', CookieTokenRefreshView.as_view(), name='token_refresh'),
    path('api/logout/', api_logout, name='api_logout'),
    path('api/csrf/', csrf_token, name='api_csrf'),
    path('api/register/', api_register, name='api_register'),
    path('api/password-change/', api_password_change, name='api_password_change'),
    path('api/delete-account/', api_delete_account, name='api_delete_account'),
    path('api/me/', api_me, name='api_me'),
    path('api/help/', api_help, name='api_help'),
]

if settings.DEBUG:
    from django.contrib.staticfiles import views as staticfiles_views

    urlpatterns += [
        re_path(r'^static/(?P<path>.*)$', staticfiles_views.serve),
        path('', dev_spa, name='dev_spa'),
        path('<path:spa_path>/', dev_spa, name='dev_spa_sub'),
    ]

urlpatterns += [
    path('', index, name='index'),
    path('login/', login, name='login'),
    path('logout/', logout, name='logout'),
    path('registration/', registration, name='registration'),
    path('password-change/', password_change, name='password_change'),
    path('delete-account/', delete_account, name='delete_account'),
    path('user-help/', user_help, name='user_help'),
]
