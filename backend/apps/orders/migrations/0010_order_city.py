from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0009_order_store_order_number"),
    ]

    operations = [
        migrations.AddField(
            model_name="order",
            name="city",
            field=models.CharField(
                blank=True,
                db_index=True,
                max_length=100,
            ),
        ),
    ]
