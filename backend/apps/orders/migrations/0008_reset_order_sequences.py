from django.db import connection, migrations


def reset_order_sequences(apps, schema_editor):
    if connection.vendor != "postgresql":
        return

    with connection.cursor() as cursor:
        for table in ("orders_order", "orders_orderitem"):
            cursor.execute(
                """
                SELECT setval(
                    pg_get_serial_sequence(%s, 'id'),
                    COALESCE((SELECT MAX(id) FROM """
                + table
                + """), 1),
                    true
                )
                """,
                [table],
            )


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0007_restore_shared_order_tables"),
    ]

    operations = [
        migrations.RunPython(reset_order_sequences, migrations.RunPython.noop),
    ]
