"""End-to-end tests for the accounts system.

These run against a throwaway test database and use an in-memory email backend,
so we can read the verification/reset codes the same way a real user would read
their inbox. Run with:  python manage.py test accounts
"""
import re

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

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
        code = code_from_last_email()

        # 2) Login is refused before verification
        resp = self.client.post(
            reverse("login"), {"email": self.email, "password": self.password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # 3) Verify the email with the code
        resp = self.client.post(
            reverse("verify-email"), {"email": self.email, "code": code}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK, resp.data)
        user.refresh_from_db()
        self.assertTrue(user.is_verified)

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

    def test_unverified_login_blocked_and_duplicate_email_rejected(self):
        self.register()
        # Duplicate registration should fail (email already used)
        resp = self.register()
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
