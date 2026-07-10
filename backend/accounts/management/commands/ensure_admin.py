"""Create (or update) the site's admin account from environment variables.

Safe to run on every deploy:
  * If ADMIN_EMAIL / ADMIN_PASSWORD are not set, it does nothing.
  * If they are set, it creates a superuser with that email — or, if an account
    with that email already exists, promotes it to admin and resets its password.

This is how the live admin is created on hosts (like Render's free tier) where
there's no interactive shell to run the usual `createsuperuser`.
"""
import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Ensure an admin superuser exists, from ADMIN_EMAIL / ADMIN_PASSWORD env vars."

    def handle(self, *args, **options):
        email = os.environ.get("ADMIN_EMAIL", "").strip()
        password = os.environ.get("ADMIN_PASSWORD", "").strip()
        name = os.environ.get("ADMIN_NAME", "").strip()

        if not email or not password:
            self.stdout.write("ensure_admin: ADMIN_EMAIL/ADMIN_PASSWORD not set — skipping.")
            return

        User = get_user_model()
        email = User.objects.normalize_email(email)
        user = User.objects.filter(email__iexact=email).first()
        action = "Updated existing account -> admin" if user else "Created new admin"

        if user is None:
            user = User(email=email)
        user.is_staff = True
        user.is_superuser = True
        user.is_active = True
        user.is_verified = True
        if name:
            user.full_name = name
        user.set_password(password)
        user.save()

        self.stdout.write(self.style.SUCCESS(f"ensure_admin: {action}: {email}"))
