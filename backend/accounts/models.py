"""
Account models.

We log people in by EMAIL (not a username). A `User` here can be a buyer or,
later, a seller. `EmailCode` holds the short one-time codes we use to verify a
new email address and to reset a forgotten password.
"""
import secrets
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from catalog.storage import DatabaseStorage


def avatar_upload_key(instance, filename):
    """Namespaced key for a user's profile picture."""
    return f"avatars/{instance.pk}/{filename}"


class UserManager(BaseUserManager):
    """Knows how to create normal users and admin (superuser) accounts by email."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_verified", True)  # admins skip email verification
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self._create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """A person with an account. Buyers today; sellers later share this table."""

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    avatar = models.ImageField(
        storage=DatabaseStorage(),
        upload_to=avatar_upload_key,
        blank=True,
        null=True,
        help_text="The person's profile picture.",
    )

    is_seller = models.BooleanField(
        default=False,
        help_text="Reserved for the future multi-seller version.",
    )
    is_verified = models.BooleanField(
        default=False,
        help_text="True once the person has confirmed their email address.",
    )
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(
        default=False,
        help_text="Can this account log into the admin control panel?",
    )
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []  # email + password are the only required fields

    def __str__(self):
        return self.email


class EmailCode(models.Model):
    """A short-lived one-time code, sent to an email for verification or password reset."""

    PURPOSE_VERIFY = "verify"
    PURPOSE_RESET = "reset"
    PURPOSE_CHOICES = [
        (PURPOSE_VERIFY, "Email verification"),
        (PURPOSE_RESET, "Password reset"),
    ]

    CODE_LENGTH = 6
    LIFETIME_MINUTES = 10
    MAX_ATTEMPTS = 5

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="email_codes")
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES)
    code_hash = models.CharField(max_length=128)  # the code is stored hashed, never in plain text
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveIntegerField(default=0)

    class Meta:
        indexes = [models.Index(fields=["user", "purpose"])]

    def __str__(self):
        return f"{self.get_purpose_display()} code for {self.user.email}"

    @classmethod
    def issue(cls, user, purpose):
        """Create a new code for this user+purpose and return (instance, plain_code).

        Any older unused codes for the same purpose are invalidated first, so only
        the newest code works.
        """
        cls.objects.filter(user=user, purpose=purpose, used_at__isnull=True).update(
            used_at=timezone.now()
        )
        plain_code = "".join(str(secrets.randbelow(10)) for _ in range(cls.CODE_LENGTH))
        instance = cls.objects.create(
            user=user,
            purpose=purpose,
            code_hash=make_password(plain_code),
            expires_at=timezone.now() + timedelta(minutes=cls.LIFETIME_MINUTES),
        )
        return instance, plain_code

    @property
    def is_expired(self):
        return timezone.now() >= self.expires_at

    @property
    def is_usable(self):
        return self.used_at is None and not self.is_expired and self.attempts < self.MAX_ATTEMPTS

    def check_code(self, plain_code):
        """Return True if the supplied code matches; records the attempt either way."""
        if not self.is_usable:
            return False
        self.attempts += 1
        matches = check_password(plain_code, self.code_hash)
        if matches:
            self.used_at = timezone.now()
        self.save(update_fields=["attempts", "used_at"])
        return matches
