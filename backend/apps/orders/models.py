from django.conf import settings
from django.db import models, transaction
from django.db.models import Max
from django.utils import timezone

from apps.organizations.models import Organization


class Order(models.Model):

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        PROCESSING = "PROCESSING", "Processing"
        SHIPPED = "SHIPPED", "Shipped"
        DELIVERED = "DELIVERED", "Delivered"
        CANCELLED = "CANCELLED", "Cancelled"

    class ProcessingStatus(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PROCESSING = "PROCESSING", "Processing"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    store_order_number = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Sequential order number within the store.",
    )
    source_order_number = models.CharField(
        max_length=100,
        blank=True,
        db_index=True,
    )

    buyer_first_name = models.CharField(max_length=100, blank=True)
    buyer_last_name = models.CharField(max_length=100, blank=True)
    buyer_phone = models.CharField(max_length=20, blank=True)

    city = models.CharField(max_length=100, blank=True, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)

    total_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        default=None,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )

    processing_status = models.CharField(
        max_length=20,
        choices=ProcessingStatus.choices,
        default=ProcessingStatus.PENDING,
    )

    raw_input = models.TextField(blank=True)

    source = models.CharField(max_length=50, default="MANUAL")

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_orders",
    )

    created_at = models.DateTimeField(default=timezone.now, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "store_order_number"],
                name="orders_unique_store_order_number",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.store_order_number is None and self.organization_id:
            with transaction.atomic():
                Organization.objects.select_for_update().filter(
                    pk=self.organization_id
                ).exists()
                last = (
                    Order.objects.filter(organization_id=self.organization_id)
                    .aggregate(Max("store_order_number"))
                    .get("store_order_number__max")
                )
                self.store_order_number = (last or 0) + 1
                super().save(*args, **kwargs)
            return
        super().save(*args, **kwargs)

    def __str__(self):
        number = self.store_order_number or self.id
        return f"Order #{number} - {self.organization.name}"


class OrderItem(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )

    product_name = models.CharField(max_length=255)

    quantity = models.PositiveIntegerField(default=1)

    unit_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
    )

    total_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        default=None,
    )

    def save(self, *args, **kwargs):
        if self.unit_price is None:
            self.total_price = None
        else:
            self.total_price = self.quantity * self.unit_price

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product_name} x {self.quantity}"
