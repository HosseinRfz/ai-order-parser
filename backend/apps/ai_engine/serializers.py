from rest_framework import serializers
from apps.organizations.models import Organization
from apps.organizations.permissions import IsOrganizationMember


class OrderExtractionSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.all()
    )
    raw_text = serializers.CharField(
        required=True,
        allow_blank=False,
    )

    def validate_organization(self, organization):
        user = self.context["request"].user

        if not organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "You are not a member of this organization."
            )

        return organization
