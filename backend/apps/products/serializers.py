from rest_framework import serializers

from .models import Product


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = [
            "id",
            "organization",
            "name",
            "description",
            "sku",
            "price",
            "currency",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate_organization(self, organization):
        user = self.context["request"].user

        if not organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "You are not a member of this organization."
            )

        if self.instance and organization != self.instance.organization:
            raise serializers.ValidationError(
                "Changing a product's organization is not allowed."
            )

        return organization
