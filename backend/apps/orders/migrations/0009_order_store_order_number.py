from django.db import migrations, models


def backfill_store_order_numbers(apps, schema_editor):
    Order = apps.get_model("orders", "Order")
    Organization = apps.get_model("organizations", "Organization")

    for org in Organization.objects.all().iterator():
        number = 1
        for order in (
            Order.objects.filter(organization_id=org.id)
            .order_by("created_at", "id")
            .iterator()
        ):
            order.store_order_number = number
            order.save(update_fields=["store_order_number"])
            number += 1


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0008_reset_order_sequences"),
        ("organizations", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="store_order_number",
            field=models.PositiveIntegerField(
                blank=True,
                help_text="Sequential order number within the store.",
                null=True,
            ),
        ),
        migrations.RunPython(backfill_store_order_numbers, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="order",
            constraint=models.UniqueConstraint(
                fields=("organization", "store_order_number"),
                name="orders_unique_store_order_number",
            ),
        ),
    ]
