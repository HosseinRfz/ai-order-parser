from django.db import migrations


def copy_orders_to_store_tables(apps, schema_editor):
    # Per-store tables were reverted in 0007. Keep this step as a no-op so
    # historical migration graphs remain importable without apps.orders.tenant.
    pass


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0005_remove_order_currency"),
        ("organizations", "0001_initial"),
        ("files", "0003_orderattachment_per_store"),
    ]

    operations = [
        migrations.RunPython(copy_orders_to_store_tables, noop_reverse),
        migrations.DeleteModel(name="OrderItem"),
        migrations.DeleteModel(name="Order"),
    ]
