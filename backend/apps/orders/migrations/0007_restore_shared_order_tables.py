import django.db.models.deletion
from django.db import connection, migrations, models


def restore_orders_from_store_tables(apps, schema_editor):
    Organization = apps.get_model("organizations", "Organization")
    Order = apps.get_model("orders", "Order")
    OrderItem = apps.get_model("orders", "OrderItem")

    existing = set(connection.introspection.table_names())

    for org in Organization.objects.all():
        order_table = f"store_{org.id}_order"
        item_table = f"store_{org.id}_orderitem"
        if order_table not in existing:
            continue

        with connection.cursor() as cursor:
            cursor.execute(
                f'SELECT id, source_order_number, buyer_first_name, buyer_last_name, '
                f'buyer_phone, postal_code, address, total_price, status, '
                f'processing_status, raw_input, source, created_at, updated_at '
                f'FROM "{order_table}"'
            )
            order_rows = cursor.fetchall()

            for row in order_rows:
                order = Order(
                    id=row[0],
                    organization_id=org.id,
                    source_order_number=row[1] or "",
                    buyer_first_name=row[2] or "",
                    buyer_last_name=row[3] or "",
                    buyer_phone=row[4] or "",
                    postal_code=row[5] or "",
                    address=row[6] or "",
                    total_price=row[7],
                    status=row[8],
                    processing_status=row[9],
                    raw_input=row[10] or "",
                    source=row[11] or "MANUAL",
                )
                order.save(force_insert=True)
                Order.objects.filter(pk=order.pk).update(
                    created_at=row[12],
                    updated_at=row[13],
                )

            if item_table in existing:
                cursor.execute(
                    f'SELECT id, order_id, product_name, quantity, unit_price, total_price '
                    f'FROM "{item_table}"'
                )
                for item in cursor.fetchall():
                    OrderItem(
                        id=item[0],
                        order_id=item[1],
                        product_name=item[2],
                        quantity=item[3],
                        unit_price=item[4],
                        total_price=item[5],
                    ).save(force_insert=True)

        with connection.schema_editor() as editor:
            editor.execute(f'DROP TABLE IF EXISTS "{item_table}" CASCADE')
            editor.execute(f'DROP TABLE IF EXISTS "{order_table}" CASCADE')

    if connection.vendor == "postgresql":
        with connection.cursor() as cursor:
            for table in ("orders_order", "orders_orderitem"):
                cursor.execute(
                    f"""
                    SELECT setval(
                        pg_get_serial_sequence(%s, 'id'),
                        COALESCE((SELECT MAX(id) FROM {table}), 1),
                        true
                    )
                    """,
                    [table],
                )


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0006_per_store_order_tables"),
        ("organizations", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="Order",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("source_order_number", models.CharField(blank=True, db_index=True, max_length=100)),
                ("buyer_first_name", models.CharField(blank=True, max_length=100)),
                ("buyer_last_name", models.CharField(blank=True, max_length=100)),
                ("buyer_phone", models.CharField(blank=True, max_length=20)),
                ("postal_code", models.CharField(blank=True, max_length=20)),
                ("address", models.TextField(blank=True)),
                ("total_price", models.DecimalField(blank=True, decimal_places=2, default=None, max_digits=14, null=True)),
                ("status", models.CharField(choices=[("DRAFT", "Draft"), ("PENDING", "Pending"), ("CONFIRMED", "Confirmed"), ("PROCESSING", "Processing"), ("SHIPPED", "Shipped"), ("DELIVERED", "Delivered"), ("CANCELLED", "Cancelled")], default="DRAFT", max_length=20)),
                ("processing_status", models.CharField(choices=[("PENDING", "Pending"), ("PROCESSING", "Processing"), ("COMPLETED", "Completed"), ("FAILED", "Failed")], default="PENDING", max_length=20)),
                ("raw_input", models.TextField(blank=True)),
                ("source", models.CharField(default="MANUAL", max_length=50)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("organization", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="orders", to="organizations.organization")),
            ],
        ),
        migrations.CreateModel(
            name="OrderItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("product_name", models.CharField(max_length=255)),
                ("quantity", models.PositiveIntegerField(default=1)),
                ("unit_price", models.DecimalField(blank=True, decimal_places=2, max_digits=14, null=True)),
                ("total_price", models.DecimalField(blank=True, decimal_places=2, default=None, max_digits=14, null=True)),
                ("order", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="items", to="orders.order")),
            ],
        ),
        migrations.RunPython(restore_orders_from_store_tables, migrations.RunPython.noop),
    ]
