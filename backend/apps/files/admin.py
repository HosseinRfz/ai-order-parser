
from django.contrib import admin

from .models import OrderAttachment


@admin.register(OrderAttachment)
class OrderAttachmentAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "order",
        "file_type",
        "processing_status",
        "original_filename",
        "created_at",
    )

    list_filter = ("file_type", "processing_status")
    search_fields = ("original_filename",)
