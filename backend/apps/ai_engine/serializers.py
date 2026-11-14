from rest_framework import serializers

from apps.organizations.models import Organization
from apps.organizations.scoping import organizations_for_user


class OrderExtractionSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.none()
    )
    raw_text = serializers.CharField(
        required=True,
        allow_blank=False,
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and getattr(request.user, "is_authenticated", False):
            self.fields["organization"].queryset = organizations_for_user(request.user)
