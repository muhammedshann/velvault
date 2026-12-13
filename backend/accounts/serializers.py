"""Translates account data between the API (JSON) and our models, with validation."""
from django.contrib.auth import get_user_model, password_validation
from django.core import signing
from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import APIException
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .emails import send_code_email
from .models import EmailCode

User = get_user_model()
VERIFICATION_LOGIN_SALT = "accounts.verify-login"


class UserSerializer(serializers.ModelSerializer):
    """The "who am I" info returned to a logged-in user."""

    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "avatar_url",
            "is_seller",
            "is_verified",
            "is_staff",
            "date_joined",
        ]
        read_only_fields = fields

    def get_avatar_url(self, obj):
        return f"/api/auth/avatar/{obj.id}/" if obj.avatar else None


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """What a logged-in user may change about themselves: their name and photo."""

    class Meta:
        model = User
        fields = ["full_name", "avatar"]


class AdminUserSerializer(serializers.ModelSerializer):
    """A row in the admin users table (expects `paid_orders` + `spent` annotations)."""

    orders_count = serializers.SerializerMethodField()
    total_spent = serializers.SerializerMethodField()
    total_spent_usd = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "is_verified",
            "is_active",
            "is_staff",
            "is_superuser",
            "date_joined",
            "orders_count",
            "total_spent",
            "total_spent_usd",
        ]
        read_only_fields = fields

    def get_orders_count(self, obj):
        return getattr(obj, "paid_orders", 0) or 0

    def get_total_spent(self, obj):
        return f"{getattr(obj, 'spent', None) or 0:.2f}"

    def get_total_spent_usd(self, obj):
        return f"{getattr(obj, 'spent_usd', None) or 0:.2f}"


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, min_length=8, style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = ["email", "full_name", "password"]
        # The registration view handles existing accounts by verification status.
        extra_kwargs = {"email": {"validators": []}}

    def validate_email(self, value):
        return value.lower()

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            full_name=validated_data.get("full_name", ""),
            is_verified=False,
        )


class EmailSerializer(serializers.Serializer):
    """Used where only an email is needed (resend code, request password reset)."""

    email = serializers.EmailField()


class VerifyEmailSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=12)
    login_challenge = serializers.CharField(required=False, max_length=512)


class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=12)
    new_password = serializers.CharField(min_length=8, style={"input_type": "password"})

    def validate_new_password(self, value):
        password_validation.validate_password(value)
        return value


class EmailVerificationRequired(APIException):
    status_code = 400


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Resume verification after a correct password, before issuing tokens."""

    @classmethod
    def get_token(cls, user):
        if user.is_verified:
            return super().get_token(user)

        # Simple JWT calls this only after authenticating the credentials.
        with transaction.atomic():
            user.refresh_from_db(fields=["is_verified"], from_queryset=User.objects.select_for_update())
            if user.is_verified:
                return super().get_token(user)
            _, plain_code = EmailCode.issue(user, EmailCode.PURPOSE_VERIFY)
            login_challenge = signing.dumps(
                [user.pk, user.get_session_auth_hash()], salt=VERIFICATION_LOGIN_SALT
            )
        send_code_email(user, plain_code, EmailCode.PURPOSE_VERIFY)
        raise EmailVerificationRequired({
            "code": "verification_required",
            "detail": "Your email is awaiting verification. Enter the new code we sent.",
            "email": user.email,
            "login_challenge": login_challenge,
        })

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data
