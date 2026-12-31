from django.contrib.auth import authenticate, login as _login
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .auth import set_auth_cookies


class CookieTokenObtainPairView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200 and isinstance(response.data, dict):
            access = response.data.get("access")
            if access:
                set_auth_cookies(response, access, response.data.get("refresh"))
                django_request = getattr(request, "_request", request)
                user = authenticate(
                    django_request,
                    username=request.data.get("username"),
                    password=request.data.get("password"),
                )
                if user is not None:
                    _login(django_request, user)
        return response


class CookieTokenRefreshView(TokenRefreshView):
    def post(self, request, *args, **kwargs):
        from .auth import REFRESH_COOKIE

        refresh_cookie = request.COOKIES.get(REFRESH_COOKIE)
        data = request.data if isinstance(request.data, dict) else {}
        if refresh_cookie and not data.get("refresh"):
            data = dict(data)
            data["refresh"] = refresh_cookie
            request._full_data = data
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200 and isinstance(response.data, dict):
            access = response.data.get("access")
            if access:
                set_auth_cookies(response, access, response.data.get("refresh"))
        return response
