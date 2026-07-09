"""Celery app — runs background jobs (e.g. the virus scan) outside the web request."""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("keepsell")
# All CELERY_* settings in Django settings configure this app.
app.config_from_object("django.conf:settings", namespace="CELERY")
# Find tasks.py in every installed app.
app.autodiscover_tasks()
