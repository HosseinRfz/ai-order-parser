
from django.contrib import admin

from .models import Integration


@admin.register(Integration)
class IntegrationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "organization",
        "integration_type",
        "is_active",
        "created_at",
    )

    list_filter = ("integration_type", "is_active")

    search_fields = ("name", "organization__name")
