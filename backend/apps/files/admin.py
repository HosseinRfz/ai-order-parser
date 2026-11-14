from django.contrib import admin

from .models import OrderAttachment


@admin.register(OrderAttachment)
class OrderAttachmentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "order",
        "original_filename",
        "file_type",
        "processing_status",
        "created_at",
    )

    list_filter = (
        "file_type",
        "processing_status",
        "created_at",
    )

    search_fields = (
        "original_filename",
        "order__buyer_first_name",
        "order__buyer_last_name",
    )

    readonly_fields = ("created_at",)
