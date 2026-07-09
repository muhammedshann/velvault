# Creates the founder's Seller row (one seller in v1).
from django.db import migrations


def create_founder_seller(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    Seller = apps.get_model("catalog", "Seller")
    founder = User.objects.filter(is_superuser=True).order_by("id").first()
    if founder and not Seller.objects.filter(user=founder).exists():
        Seller.objects.create(
            user=founder,
            display_name=(founder.full_name or founder.email),
            kyc_status="verified",
        )


def remove_founder_seller(apps, schema_editor):
    # Reversible no-op: leave data intact on rollback.
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("catalog", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(create_founder_seller, remove_founder_seller),
    ]
