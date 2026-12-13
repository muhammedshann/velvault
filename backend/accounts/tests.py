"""End-to-end tests for the accounts system.

These run against a throwaway test database and use an in-memory email backend,
so we can read the verification/reset codes the same way a real user would read
their inbox. Run with:  python manage.py test accounts
"""
import re
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import EmailCode

User = get_user_model()

CODE_RE = re.compile(r"\b(\d{6})\b")


def code_from_last_email():
    """Pull the 6-digit code out of the most recently 'sent' email."""
    assert mail.outbox, "No email was sent."
    match = CODE_RE.search(mail.outbox[-1].body)
    assert match, f"No code found in email body: {mail.outbox[-1].body!r}"
    return match.group(1)


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AccountsFlowTests(APITestCase):
    email = "buyer@example.com"
    password = "S3cur3Pass!"

    def register(self):
        return self.client.post(
            reverse("register"),
            {"email": self.email, "full_name": "Test Buyer", "password": self.password},
            format="json",
        )

    def test_full_signup_verify_login_me_logout(self):
        # 1) Register -> account exists but is unverified, and a code was emailed
        resp = self.register()
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED, resp.data)
        user = User.objects.get(email=self.email)
        self.assertFalse(user.is_verified)
        old_code = code_from_last_email()

        # 2) Only the correct password triggers a fresh verification code.
        resp = self.client.post(
            reverse("login"), {"email": self.email, "password": "wrong-password"}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(len(mail.outbox), 1)
        new_digit = (int(old_code[0]) + 1) % 10
        with patch("accounts.models.secrets.randbelow", return_value=new_digit):
            resp = self.client.post(
                reverse("login"), {"email": self.email, "password": self.password}, format="json"
            )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(resp.data["code"], "verification_required")
        self.assertEqual(resp.data["email"], self.email)
        self.assertNotIn("access", resp.data)
        self.assertNotIn("refresh", resp.data)
        login_challenge = resp.data["login_challenge"]
        self.assertEqual(len(mail.outbox), 2)
        code = code_from_last_email()
        resp = self.client.post(
            reverse("verify-email"), {"email": self.email, "code": old_code}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # 3) Verify the email with the code
        resp = self.client.post(
            reverse("verify-email"),
            {"email": self.email, "code": code, "login_challenge": login_challenge},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        user.refresh_from_db()
        self.assertTrue(user.is_verified)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        self.assertEqual(self.client.get(reverse("me")).data["email"], self.email)
        self.client.credentials()

        replay = self.client.post(
            reverse("verify-email"),
            {"email": self.email, "code": code, "login_challenge": login_challenge},
            format="json",
        )
        self.assertNotIn("access", replay.data)

        # 4) Now login works and returns a pass (tokens) + user info
        resp = self.client.post(
            reverse("login"), {"email": self.email, "password": self.password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        self.assertIn("access", resp.data)
        self.assertIn("refresh", resp.data)
        self.assertEqual(resp.data["user"]["email"], self.email)
        access = resp.data["access"]
        refresh = resp.data["refresh"]

        # 5) "My account" requires the pass and returns the right person
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        resp = self.client.get(reverse("me"))
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        self.assertEqual(resp.data["email"], self.email)

        # 6) Logout invalidates the refresh pass so it can't be reused
        resp = self.client.post(reverse("logout"), {"refresh": refresh}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        self.client.credentials()  # drop the access header
        resp = self.client.post(
            reverse("token-refresh"), {"refresh": refresh}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_wrong_verification_code_is_rejected(self):
        self.register()
        resp = self.client.post(
            reverse("verify-email"), {"email": self.email, "code": "000000"}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.get(email=self.email).is_verified)

    def test_password_reset_flow(self):
        # Set up a verified account first
        self.register()
        User.objects.filter(email=self.email).update(is_verified=True)

        # Request a reset -> a reset code is emailed
        resp = self.client.post(reverse("password-reset"), {"email": self.email}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        reset_code = code_from_last_email()

        # Confirm with the code + a new password
        new_password = "Br4ndNewPass!"
        resp = self.client.post(
            reverse("password-reset-confirm"),
            {"email": self.email, "code": reset_code, "new_password": new_password},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)

        # Old password no longer works (wrong credentials -> 401); new one does
        resp = self.client.post(
            reverse("login"), {"email": self.email, "password": self.password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
        resp = self.client.post(
            reverse("login"), {"email": self.email, "password": new_password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)

    def test_unverified_duplicate_signup_reissues_code_and_keeps_original_password(self):
        self.register()
        user = User.objects.get(email=self.email)
        original = user.email_codes.get()
        old_code = code_from_last_email()
        new_digit = (int(old_code[0]) + 1) % 10
        with patch("accounts.models.secrets.randbelow", return_value=new_digit):
            resp = self.client.post(
                reverse("register"),
                {"email": self.email.upper(), "password": "Diff3rent!Password"},
                format="json",
            )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        self.assertEqual(resp.data["email"], self.email)
        self.assertEqual(User.objects.filter(email__iexact=self.email).count(), 1)
        user.refresh_from_db()
        self.assertTrue(user.check_password(self.password))
        self.assertFalse(user.is_verified)
        original.refresh_from_db()
        self.assertIsNotNone(original.used_at)
        self.assertEqual(user.email_codes.filter(purpose=EmailCode.PURPOSE_VERIFY, used_at__isnull=True).count(), 1)
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mail.outbox[-1].to, [self.email])
        for code, expected in ((old_code, 400), (code_from_last_email(), 200)):
            resp = self.client.post(
                reverse("verify-email"), {"email": self.email, "code": code}, format="json"
            )
            self.assertEqual(resp.status_code, expected, resp.data)
            self.assertNotIn("access", resp.data)

    def test_verified_duplicate_signup_rejected_without_sending_code(self):
        self.register()
        User.objects.filter(email=self.email).update(is_verified=True)
        resp = self.register()
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("already exists", resp.data["email"][0])
        self.assertEqual(len(mail.outbox), 1)
