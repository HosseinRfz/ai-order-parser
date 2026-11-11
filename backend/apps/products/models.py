
from django.db import models

from apps.organizations.models import Organization


class Product(models.Model):

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="products",
    )

    name = models.CharField(max_length=255)

    description = models.TextField(blank=True)

    sku = models.CharField(max_length=100, blank=True)

    price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
    )

    currency = models.CharField(max_length=10, default="IRR")

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "sku"],
                condition=~models.Q(sku=""),
                name="unique_product_sku_per_organization",
            )
        ]

    def __str__(self):
        return f"{self.name} - {self.organization.name}"
