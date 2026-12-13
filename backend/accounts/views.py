"""The account actions the frontend calls: register, verify, login, logout, reset, me, google."""
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.db import IntegrityError, transaction
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .emails import send_code_email
from .models import EmailCode
from .serializers import (
    VERIFICATION_LOGIN_SALT,
    EmailSerializer,
    EmailTokenObtainPairSerializer,
    PasswordResetConfirmSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
    VerifyEmailSerializer,
)

User = get_user_model()


def _tokens_for(user):
    """Issue our access + refresh 'pass' for a user, plus their info."""
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


def _latest_usable_code(user, purpose):
    return (
        user.email_codes.filter(purpose=purpose, used_at__isnull=True)
        .order_by("-created_at")
        .first()
    )


class RegisterView(generics.CreateAPIView):
    """Start or resume email verification for a signup."""

    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        with transaction.atomic():
            matches = User.objects.select_for_update().filter(email__iexact=email)
            user = matches.order_by("-is_verified", "pk").first()
            created = False
            if user is None:
                try:
                    with transaction.atomic():
                        user = serializer.save()
                    created = True
                except IntegrityError:
                    # A concurrent signup may have created the normalized email.
                    user = matches.filter(email=email).first()
                    if user is None:
                        raise
            if user.is_verified or not user.is_active:
                return Response(
                    {"email": ["An account with this email already exists."]},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            _, plain_code = EmailCode.issue(user, EmailCode.PURPOSE_VERIFY)
        send_code_email(user, plain_code, EmailCode.PURPOSE_VERIFY)
        return Response(
            {
                "detail": (
                    "Account created. Check your email for a verification code."
                    if created
                    else "Your email is awaiting verification. Enter the new code we sent."
                ),
                "email": user.email,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class VerifyEmailView(APIView):
    """Confirm the email address using the code we sent."""

    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        code = serializer.validated_data["code"]

        try:
            user = User.objects.select_for_update().get(email__iexact=email)
        except User.DoesNotExist:
            return Response({"detail": "Invalid or expired code."}, status=400)

        if user.is_verified:
            return Response({"detail": "Email already verified. You can log in."})

        code_obj = _latest_usable_code(user, EmailCode.PURPOSE_VERIFY)
        if not code_obj or not code_obj.check_code(code):
            return Response({"detail": "Invalid or expired code."}, status=400)

        user.is_verified = True
        user.save(update_fields=["is_verified"])
        from payments.ownership import claim_guest_orders
        claim_guest_orders(user)
        login_challenge = serializer.validated_data.get("login_challenge")
        if login_challenge and user.is_active:
            try:
                proof = signing.loads(
                    login_challenge,
                    salt=VERIFICATION_LOGIN_SALT,
                    max_age=EmailCode.LIFETIME_MINUTES * 60,
                )
            except signing.BadSignature:
                proof = None
            if proof == [user.pk, user.get_session_auth_hash()]:
                return Response({"detail": "Email verified.", **_tokens_for(user)})
        return Response({"detail": "Email verified. You can now log in."})


class ResendVerificationView(APIView):
    """Send a fresh verification code. Always responds the same way (no account leaks)."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        with transaction.atomic():
            user = User.objects.select_for_update().filter(email__iexact=email).first()
            if user and user.is_active and not user.is_verified:
                _, plain_code = EmailCode.issue(user, EmailCode.PURPOSE_VERIFY)
            else:
                plain_code = None
        if plain_code:
            send_code_email(user, plain_code, EmailCode.PURPOSE_VERIFY)
        return Response(
            {"detail": "If that account exists and is unverified, a new code was sent."}
        )


class LoginView(TokenObtainPairView):
    """Log in with email + password; returns a secure access + refresh 'pass'."""

    permission_classes = [AllowAny]
    serializer_class = EmailTokenObtainPairSerializer


class LogoutView(APIView):
    """Log out by invalidating the refresh 'pass' so it can't be reused."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if not refresh:
            return Response({"detail": "A refresh token is required."}, status=400)
        try:
            RefreshToken(refresh).blacklist()
        except Exception:
            return Response({"detail": "Invalid refresh token."}, status=400)
        return Response({"detail": "Logged out."})


class PasswordResetRequestView(APIView):
    """Start a password reset: send a reset code. Always responds the same way."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        try:
            user = User.objects.get(email__iexact=email)
            _, plain_code = EmailCode.issue(user, EmailCode.PURPOSE_RESET)
            send_code_email(user, plain_code, EmailCode.PURPOSE_RESET)
        except User.DoesNotExist:
            pass
        return Response({"detail": "If that account exists, a reset code was sent."})


class PasswordResetConfirmView(APIView):
    """Finish a password reset: check the code and set the new password."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            user = User.objects.get(email__iexact=data["email"])
        except User.DoesNotExist:
            return Response({"detail": "Invalid or expired code."}, status=400)

        code_obj = _latest_usable_code(user, EmailCode.PURPOSE_RESET)
        if not code_obj or not code_obj.check_code(data["code"]):
            return Response({"detail": "Invalid or expired code."}, status=400)

        user.set_password(data["new_password"])
        # Proving control of the email via the reset code also verifies the address.
        fields = ["password"]
        if not user.is_verified:
            user.is_verified = True
            fields.append("is_verified")
        user.save(update_fields=fields)
        return Response({"detail": "Password updated. You can now log in."})


class MeView(APIView):
    """Return the logged-in user's info (GET) or update their name/photo (PATCH)."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)


def user_avatar(request, user_id):
    """Public: a downsized JPEG of a user's profile picture."""
    from catalog.api import _downsized_jpeg

    user = get_object_or_404(User, pk=user_id)
    if not user.avatar:
        raise Http404("No avatar.")
    try:
        data = user.avatar.open("rb").read()
        jpeg = _downsized_jpeg(data, max_px=512)
    except Exception:
        raise Http404("Avatar unavailable.")
    response = HttpResponse(jpeg, content_type="image/jpeg")
    response["Cache-Control"] = "public, max-age=60"
    return response


class AuthConfigView(APIView):
    """Public config the frontend needs (e.g. whether Google sign-in is available)."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"google_client_id": settings.GOOGLE_CLIENT_ID or ""})


class GoogleLoginView(APIView):
    """Log a person in with a Google ID token; creates their account on first use."""

    permission_classes = [AllowAny]

    def post(self, request):
        client_id = settings.GOOGLE_CLIENT_ID
        if not client_id:
            return Response({"detail": "Google sign-in is not set up yet."}, status=400)

        credential = request.data.get("credential")
        if not credential:
            return Response({"detail": "Missing Google sign-in token."}, status=400)

        # Verify the token really came from Google and was issued for our app.
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token

        try:
            info = google_id_token.verify_oauth2_token(
                credential, google_requests.Request(), client_id
            )
        except ValueError:
            return Response(
                {"detail": "Could not verify Google sign-in. Please try again."}, status=400
            )

        email = (info.get("email") or "").strip()
        if not email or not info.get("email_verified", False):
            return Response(
                {"detail": "Your Google account doesn't have a verified email."}, status=400
            )
        full_name = info.get("name", "") or ""

        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            # New person signing in with Google — create a verified account, no local password.
            user = User.objects.create_user(
                email=email, password=None, full_name=full_name, is_verified=True
            )
        else:
            updated = []
            if not user.is_verified:
                user.is_verified = True
                updated.append("is_verified")
            if not user.full_name and full_name:
                user.full_name = full_name
                updated.append("full_name")
            if updated:
                user.save(update_fields=updated)

        return Response(_tokens_for(user))
