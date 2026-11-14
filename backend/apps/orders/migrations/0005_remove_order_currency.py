from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0004_order_source_order_number"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="order",
            name="currency",
        ),
    ]
