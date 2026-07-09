"""Translates account data between the API (JSON) and our models, with validation."""
from django.contrib.auth import get_user_model, password_validation
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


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
        ]
        read_only_fields = fields

    def get_orders_count(self, obj):
        return getattr(obj, "paid_orders", 0) or 0

    def get_total_spent(self, obj):
        return str(getattr(obj, "spent", None) or 0)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, min_length=8, style={"input_type": "password"}
    )

    class Meta:
        model = User
        fields = ["email", "full_name", "password"]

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


class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=12)
    new_password = serializers.CharField(min_length=8, style={"input_type": "password"})

    def validate_new_password(self, value):
        password_validation.validate_password(value)
        return value


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Logs in by email + password, but refuses until the email is verified."""

    def validate(self, attrs):
        data = super().validate(attrs)  # checks email + password, sets self.user
        if not self.user.is_verified:
            raise serializers.ValidationError(
                "Please verify your email address before logging in."
            )
        data["user"] = UserSerializer(self.user).data
        return data
