from pathlib import Path
from django.contrib.auth import (
    login as _login,
    logout as _logout,
    update_session_auth_hash,
)
from django.conf import settings
from django.middleware.csrf import get_token
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from memtree.auth import set_auth_cookies, clear_auth_cookies, blacklist_refresh_cookie
from memtree.welcome import seed_welcome_items
from . import serializers


def find_readme_path():
    """README.md is the single source of the Help page."""
    candidates = [
        Path(settings.BASE_DIR) / "README.md",
        Path(settings.BASE_DIR).parent / "README.md",
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


class CSRFTokenView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        blacklist_refresh_cookie(request)
        _logout(request._request)  # drop the Django session as well
        response = Response({"detail": "logged out"})
        clear_auth_cookies(response)
        return response


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if request.user.is_authenticated:
            return Response(
                {"errors": {"detail": ["Already logged in"]}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = serializers.RegisterSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST
            )
        user = serializer.save()
        seed_welcome_items(user)
        _login(request._request, user)
        refresh = RefreshToken.for_user(user)
        response = Response(
            {"access": str(refresh.access_token)}, status=status.HTTP_201_CREATED
        )
        set_auth_cookies(response, str(refresh.access_token), str(refresh))
        return response


class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = serializers.PasswordChangeSerializer(
            data=request.data, context={"request": request}
        )
        if not serializer.is_valid():
            return Response(
                {"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST
            )
        serializer.save()
        update_session_auth_hash(request._request, request.user)
        return Response({"detail": "Password changed"})


class DeleteAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.is_staff:
            return Response(
                {"errors": {"detail": ["Staff accounts cannot be deleted this way."]}},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = serializers.DeleteAccountSerializer(
            data=request.data, context={"request": request}
        )
        if not serializer.is_valid():
            return Response(
                {"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST
            )
        blacklist_refresh_cookie(request)
        _logout(request._request)
        request.user.delete()
        response = Response({"detail": "Account deleted"})
        clear_auth_cookies(response)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {"username": request.user.username, "is_staff": request.user.is_staff}
        )


class HelpView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        readme_path = find_readme_path()
        text = (
            readme_path.read_text(encoding="utf-8")
            if readme_path
            else "Help is not available: README.md was not found on the server."
        )
        return Response({"text": text})
