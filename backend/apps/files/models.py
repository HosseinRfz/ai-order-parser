from django.db import models

from apps.orders.models import Order


def order_attachment_path(instance, filename):
    return f"orders/{instance.order.organization_id}/{instance.order_id}/{filename}"


class OrderAttachment(models.Model):

    class FileType(models.TextChoices):
        IMAGE = "IMAGE", "Image"
        PDF = "PDF", "PDF"
        CSV = "CSV", "CSV"

    class ProcessingStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PROCESSING = "PROCESSING", "Processing"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed"

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="attachments",
    )

    file = models.FileField(upload_to=order_attachment_path)

    file_type = models.CharField(
        max_length=10,
        choices=FileType.choices,
    )

    processing_status = models.CharField(
        max_length=20,
        choices=ProcessingStatus.choices,
        default=ProcessingStatus.PENDING,
    )

    original_filename = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.original_filename} - Order #{self.order_id}"
