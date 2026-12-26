from django.conf import settings
from django.contrib.auth import authenticate, login as _login
from django.middleware.csrf import CsrfViewMiddleware as _CsrfViewMiddlewareBase
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken

ACCESS_COOKIE = "mt_access"
REFRESH_COOKIE = "mt_refresh"

SAFE_METHODS = ("GET", "HEAD", "OPTIONS")


class _CSRFCheck(_CsrfViewMiddlewareBase):
    def _reject(self, request, reason):
        return reason


def set_auth_cookies(response, access, refresh=None):
    secure = getattr(settings, "SESSION_COOKIE_SECURE", True)
    response.set_cookie(
        ACCESS_COOKIE,
        access,
        max_age=int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        samesite="Lax",
        secure=secure,
    )
    if refresh is not None:
        response.set_cookie(
            REFRESH_COOKIE,
            refresh,
            max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
            httponly=True,
            samesite="Lax",
            secure=secure,
        )


def clear_auth_cookies(response):
    response.delete_cookie(ACCESS_COOKIE)
    response.delete_cookie(REFRESH_COOKIE)


class JWTCookieAuthentication(JWTAuthentication):
    def authenticate(self, request):
        if self.get_header(request) is not None:
            return super().authenticate(request)
        cookie = request.COOKIES.get(ACCESS_COOKIE)
        if not cookie:
            return None
        try:
            validated_token = self.get_validated_token(cookie)
        except InvalidToken:
            return None
        user = self.get_user(validated_token)
        if request.method not in SAFE_METHODS:
            self.enforce_csrf(request)
        return user, validated_token

    def enforce_csrf(self, request):
        def dummy_get_response(req):
            return None

        check = _CSRFCheck(dummy_get_response)
        check.process_request(request)
        reason = check.process_view(request, None, (), {})
        if reason:
            raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")


def _make_cookie_obtain_pair_view():
    from rest_framework_simplejwt.views import TokenObtainPairView

    class _CookieTokenObtainPairView(TokenObtainPairView):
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

    return _CookieTokenObtainPairView


def _make_cookie_refresh_view():
    from rest_framework_simplejwt.views import TokenRefreshView

    class _CookieTokenRefreshView(TokenRefreshView):
        def post(self, request, *args, **kwargs):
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

    return _CookieTokenRefreshView


def __getattr__(name):
    if name == "CookieTokenObtainPairView":
        return _make_cookie_obtain_pair_view()
    if name == "CookieTokenRefreshView":
        return _make_cookie_refresh_view()
    raise AttributeError(f"module 'memtree.auth' has no attribute {name}")
