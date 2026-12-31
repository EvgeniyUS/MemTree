from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware as _CsrfViewMiddlewareBase
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken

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


def blacklist_refresh_cookie(request):
    refresh_cookie = request.COOKIES.get(REFRESH_COOKIE)
    if not refresh_cookie:
        return
    try:
        RefreshToken(refresh_cookie).blacklist()
    except TokenError:
        pass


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
