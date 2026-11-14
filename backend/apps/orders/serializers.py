from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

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


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "organization",
            "buyer_first_name",
            "buyer_last_name",
            "buyer_phone",
            "postal_code",
            "address",
            "total_price",
            "currency",
            "status",
            "processing_status",
            "raw_input",
            "source",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "total_price",
            "status",
            "processing_status",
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
                "Changing an order's organization is not allowed."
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
