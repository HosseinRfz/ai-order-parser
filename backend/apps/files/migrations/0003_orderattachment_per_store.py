import django.db.models.deletion
from django.db import migrations, models


def populate_organization_and_order_ref(apps, schema_editor):
    OrderAttachment = apps.get_model("files", "OrderAttachment")
    Order = apps.get_model("orders", "Order")
    for attachment in OrderAttachment.objects.all():
        order = Order.objects.get(pk=attachment.order_id)
        attachment.order_ref = attachment.order_id
        attachment.organization_id = order.organization_id
        attachment.save(update_fields=["order_ref", "organization_id"])


class Migration(migrations.Migration):

    dependencies = [
        ("files", "0002_alter_orderattachment_file_type"),
        ("organizations", "0001_initial"),
        ("orders", "0005_remove_order_currency"),
    ]

    operations = [
        migrations.AddField(
            model_name="orderattachment",
            name="organization",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="order_attachments",
                to="organizations.organization",
            ),
        ),
        migrations.AddField(
            model_name="orderattachment",
            name="order_ref",
            field=models.PositiveIntegerField(null=True),
        ),
        migrations.RunPython(populate_organization_and_order_ref, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name="orderattachment",
            name="order",
        ),
        migrations.RenameField(
            model_name="orderattachment",
            old_name="order_ref",
            new_name="order_id",
        ),
        migrations.AlterField(
            model_name="orderattachment",
            name="organization",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="order_attachments",
                to="organizations.organization",
            ),
        ),
        migrations.AlterField(
            model_name="orderattachment",
            name="order_id",
            field=models.PositiveIntegerField(db_index=True),
        ),
    ]
