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

    def create(self, validated_data):
        items_data = validated_data.pop("items")
        order = Order.objects.create(**validated_data)

        for item_data in items_data:
            OrderItem.objects.create(order=order, **item_data)

        order.total_price = sum(
            item.total_price for item in order.items.all()
        )
        order.save(update_fields=["total_price"])

        return order

    def validate_organization(self, organization):
        user = self.context["request"].user

        if not organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "You are not a member of this organization."
            )

        return organization