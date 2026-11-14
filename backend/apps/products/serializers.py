from rest_framework import serializers

from apps.organizations.scoping import organizations_for_user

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
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and getattr(request.user, "is_authenticated", False):
            self.fields["organization"].queryset = organizations_for_user(request.user)

    def validate_organization(self, organization):
        user = self.context["request"].user

        if not organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "You are not a member of this store."
            )

        if self.instance and organization != self.instance.organization:
            raise serializers.ValidationError(
                "Changing a product's store is not allowed."
            )

        return organization
