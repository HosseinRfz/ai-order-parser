from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from apps.organizations.scoping import organizations_for_user

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name",
            "quantity",
            "unit_price",
            "total_price",
        ]
        read_only_fields = ["id", "total_price"]


class OrderCreatedBySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    created_by = OrderCreatedBySerializer(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "organization",
            "store_order_number",
            "source_order_number",
            "buyer_first_name",
            "buyer_last_name",
            "buyer_phone",
            "city",
            "postal_code",
            "address",
            "total_price",
            "status",
            "processing_status",
            "raw_input",
            "source",
            "created_by",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "store_order_number",
            "source_order_number",
            "total_price",
            "status",
            "processing_status",
            "created_by",
            "updated_at",
        ]
        extra_kwargs = {
            "created_at": {"required": False},
        }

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
                "Changing an order's store is not allowed."
            )

        return organization

    def calculate_total_price(self, items):
        if any(item.unit_price is None for item in items):
            return None

        return sum(
            (item.total_price for item in items),
            Decimal("0"),
        )

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop("items")
        request = self.context.get("request")
        if request and getattr(request.user, "is_authenticated", False):
            validated_data["created_by"] = request.user
        order = Order.objects.create(**validated_data)

        created_items = []

        for item_data in items_data:
            created_items.append(OrderItem.objects.create(order=order, **item_data))

        order.total_price = self.calculate_total_price(created_items)
        order.save(update_fields=["total_price"])

        return order

    @transaction.atomic
    def update(self, instance, validated_data):
        items_data = validated_data.pop("items", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        instance.save()

        if items_data is not None:
            instance.items.all().delete()

            created_items = []

            for item_data in items_data:
                created_items.append(
                    OrderItem.objects.create(
                        order=instance,
                        **item_data,
                    )
                )

            instance.total_price = self.calculate_total_price(created_items)
            instance.save(update_fields=["total_price"])

        return instance
