import django.db.models.deletion
from django.db import migrations, models


def link_attachments_to_orders(apps, schema_editor):
    OrderAttachment = apps.get_model("files", "OrderAttachment")
    Order = apps.get_model("orders", "Order")

    for attachment in list(OrderAttachment.objects.all()):
        order = (
            Order.objects.filter(
                id=attachment.order_id,
                organization_id=attachment.organization_id,
            ).first()
            or Order.objects.filter(id=attachment.order_id).first()
        )
        if order is None:
            attachment.delete()
            continue
        attachment.order_link_id = order.id
        attachment.save(update_fields=["order_link_id"])


class Migration(migrations.Migration):

    dependencies = [
        ("files", "0003_orderattachment_per_store"),
        ("orders", "0007_restore_shared_order_tables"),
    ]

    operations = [
        migrations.AddField(
            model_name="orderattachment",
            name="order_link",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="attachments",
                to="orders.order",
            ),
        ),
        migrations.RunPython(link_attachments_to_orders, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name="orderattachment",
            name="organization",
        ),
        migrations.RemoveField(
            model_name="orderattachment",
            name="order_id",
        ),
        migrations.RenameField(
            model_name="orderattachment",
            old_name="order_link",
            new_name="order",
        ),
        migrations.AlterField(
            model_name="orderattachment",
            name="order",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="attachments",
                to="orders.order",
            ),
        ),
    ]
