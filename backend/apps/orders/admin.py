from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 1


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "organization",
        "buyer_first_name",
        "buyer_phone",
        "city",
        "created_by",
        "total_price",
        "status",
        "processing_status",
        "created_at",
    )

    list_filter = (
        "status",
        "processing_status",
        "source",
        "city",
    )

    search_fields = (
        "buyer_first_name",
        "buyer_last_name",
        "buyer_phone",
        "city",
        "address",
    )

    inlines = [OrderItemInline]
