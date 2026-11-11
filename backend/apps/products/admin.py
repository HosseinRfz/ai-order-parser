
from django.contrib import admin

from .models import Product


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "organization",
        "sku",
        "price",
        "currency",
        "is_active",
        "created_at",
    )

    list_filter = (
        "organization",
        "is_active",
        "currency",
    )

    search_fields = (
        "name",
        "description",
        "sku",
        "organization__name",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )
