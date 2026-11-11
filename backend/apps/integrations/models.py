
from django.db import models

from apps.organizations.models import Organization


class Integration(models.Model):

    class Type(models.TextChoices):
        WEBSITE = "WEBSITE", "Website"
        TELEGRAM = "TELEGRAM", "Telegram"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="integrations",
    )

    name = models.CharField(max_length=150)

    integration_type = models.CharField(
        max_length=20,
        choices=Type.choices,
    )

    credentials = models.JSONField(default=dict, blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} - {self.organization.name}"
