"""Switch existing products to INR (keeping the number) and move any existing
single cover image into the new multi-cover gallery."""
from django.db import migrations


def forward(apps, schema_editor):
    Product = apps.get_model("catalog", "Product")
    ProductCover = apps.get_model("catalog", "ProductCover")

    # Currency → INR everywhere, keeping the same price number (owner's choice).
    Product.objects.exclude(currency="INR").update(currency="INR")

    # Move each product's legacy single cover_image into the gallery as the primary
    # cover, referencing the same already-stored bytes (no copy needed).
    for product in Product.objects.all():
        if product.cover_image and not ProductCover.objects.filter(product=product).exists():
            cover = ProductCover(product=product, sort_order=0)
            cover.image.name = product.cover_image.name
            cover.save()


def backward(apps, schema_editor):
    # One-way data move; nothing to undo.
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0004_alter_product_currency_productcover"),
    ]

    operations = [
        migrations.RunPython(forward, backward),
    ]
