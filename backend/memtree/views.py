from django.shortcuts import render
from django.http import FileResponse, HttpResponseRedirect, JsonResponse
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm, PasswordChangeForm
from django.contrib.auth import (
    authenticate,
    login as _login,
    logout as _logout,
    update_session_auth_hash
)
from django.views.decorators.http import require_GET, require_http_methods
from pathlib import Path
from django.conf import settings
from django.middleware.csrf import get_token
from memtree.welcome import seed_welcome_items
from memtree.auth import set_auth_cookies, clear_auth_cookies, REFRESH_COOKIE
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError


@require_GET
@login_required
def index(request):
    try:
        return render(request, 'item/item.html')
    except Exception as e:
        return JsonResponse(data={'error': str(e)}, status=500,
                            content_type="application/json")


def find_readme_path():
    """README.md is the single source of the Help page: it lives next to
    manage.py in a deployment and one level above in a development checkout."""
    candidates = [
        Path(settings.BASE_DIR) / 'README.md',
        Path(settings.BASE_DIR).parent / 'README.md',
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


@require_GET
@login_required
def user_help(request):
    try:
        readme_path = find_readme_path()
        readme_text = readme_path.read_text(encoding='utf-8') if readme_path \
            else 'Help is not available: README.md was not found on the server.'
        return render(request, 'memtree/user_help.html', {'readme_text': readme_text})
    except Exception as e:
        return JsonResponse(data={'error': str(e)}, status=500,
                            content_type="application/json")


@require_http_methods(['GET', 'POST'])
def login(request):
    if request.method == "POST":
        username = request.POST.get('username', '')
        password = request.POST.get('password', '')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            _login(request, user)
            refresh = RefreshToken.for_user(user)
            response = HttpResponseRedirect('/')
            set_auth_cookies(response, str(refresh.access_token), str(refresh))
            return response
        else:
            return render(request, 'memtree/login.html',
                          {'form': AuthenticationForm(request),
                           'message': 'Invalid credentials'})
    else:
        return render(request, 'memtree/login.html', {'form': AuthenticationForm})


@require_http_methods(['GET', 'POST'])
@login_required
def logout(request):
    if request.method == "POST":
        refresh_cookie = request.COOKIES.get(REFRESH_COOKIE)
        if refresh_cookie:
            try:
                RefreshToken(refresh_cookie).blacklist()
            except TokenError:
                pass
        _logout(request)
        response = HttpResponseRedirect('/')
        clear_auth_cookies(response)
        return response
    return render(request, 'memtree/confirm.html', {'action': 'Log Out'})


@require_http_methods(['GET', 'POST'])
def registration(request):
    if request.method == 'POST':
        new_user_data = UserCreationForm(request.POST)
        if new_user_data.is_valid():
            user = new_user_data.save()
            seed_welcome_items(user)
            return HttpResponseRedirect('/')
        else:
            return render(request, 'memtree/registration.html',
                          {'form': new_user_data})
    return render(request, 'memtree/registration.html', {'form': UserCreationForm})


@require_http_methods(['GET', 'POST'])
@login_required
def password_change(request):
    if request.method == 'POST':
        form = PasswordChangeForm(user=request.user, data=request.POST)
        if form.is_valid():
            form.save()
            update_session_auth_hash(request, form.user)
            return HttpResponseRedirect('/')
        else:
            return render(request, 'memtree/password_change.html',
                          {'form': form})
    return render(request, 'memtree/password_change.html',
                  {'form': PasswordChangeForm(user=request.user)})


@require_http_methods(['GET', 'POST'])
@login_required
def delete_account(request):
    if request.method == "POST":
        if not request.user.is_staff:
            request.user.delete()
            return HttpResponseRedirect('/')
    return render(request, 'memtree/confirm.html',
                  {'action': 'Remove Account with all items'})


@require_GET
def csrf_token(request):
    return JsonResponse({'csrfToken': get_token(request)})


@require_http_methods(['POST'])
def api_logout(request):
    refresh_cookie = request.COOKIES.get(REFRESH_COOKIE)
    if refresh_cookie:
        try:
            RefreshToken(refresh_cookie).blacklist()
        except TokenError:
            pass
    _logout(request)  # drop the Django session as well
    response = JsonResponse({'detail': 'logged out'})
    clear_auth_cookies(response)
    return response


def dev_spa(request, spa_path=None):
    index_path = Path(settings.BASE_DIR).parent / 'frontend' / 'index.html'
    if index_path.is_file():
        return FileResponse(index_path.open('rb'))
    return JsonResponse({'error': 'frontend/index.html was not found'}, status=404)
