from decimal import Decimal, InvalidOperation

from django.core.exceptions import ImproperlyConfigured
from django.db import transaction

from openai import OpenAIError

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from .serializers import OrderExtractionSerializer
from .services import extract_order_data, match_extracted_products

from apps.organizations.permissions import IsOrganizationMember
from apps.orders.models import Order, OrderItem


class OrderExtractionView(APIView):
    permission_classes = [
        IsAuthenticated,
        IsOrganizationMember,
    ]

    def post(self, request):
        serializer = OrderExtractionSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        raw_text = serializer.validated_data["raw_text"]
        organization = serializer.validated_data["organization"]

        try:
            extracted_data = extract_order_data(raw_text)

            extracted_data = match_extracted_products(
                extracted_data,
                organization.id,
            )

            items_data = extracted_data.get("items", [])

            if not isinstance(items_data, list):
                raise ValueError("Invalid extracted items.")

            prepared_items = []

            for item in items_data:
                product_name = str(item.get("product_name") or "").strip()

                if not product_name:
                    raise ValueError("Product name is missing.")

                quantity = int(item.get("quantity", 1))

                if quantity < 1:
                    raise ValueError("Invalid product quantity.")

                unit_price = item.get("unit_price")

                if unit_price is not None:
                    unit_price = Decimal(str(unit_price))

                    if not unit_price.is_finite() or unit_price < 0:
                        raise ValueError("Invalid product price.")

                prepared_items.append(
                    {
                        "product_name": product_name,
                        "quantity": quantity,
                        "unit_price": unit_price,
                    }
                )

        except ImproperlyConfigured:
            return Response(
                {"error": "DeepSeek API key is not configured."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        except (OpenAIError, ValueError, TypeError, InvalidOperation):
            return Response(
                {"error": "Order extraction failed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        with transaction.atomic():
            order = Order.objects.create(
                organization=organization,
                buyer_first_name=extracted_data.get("buyer_first_name") or "",
                buyer_last_name=extracted_data.get("buyer_last_name") or "",
                buyer_phone=extracted_data.get("buyer_phone") or "",
                postal_code=extracted_data.get("postal_code") or "",
                address=extracted_data.get("address") or "",
                currency=extracted_data.get("currency") or "IRR",
                status=Order.Status.DRAFT,
                processing_status=Order.ProcessingStatus.COMPLETED,
                raw_input=raw_text,
                source="AI",
            )

            created_items = []

            for item_data in prepared_items:
                created_items.append(
                    OrderItem.objects.create(
                        order=order,
                        **item_data,
                    )
                )

            if any(item.unit_price is None for item in created_items):
                order.total_price = None
            else:
                order.total_price = sum(
                    (item.total_price for item in created_items),
                    Decimal("0"),
                )

            order.save(update_fields=["total_price", "updated_at"])

        return Response(
            {
                "message": "Order draft created successfully.",
                "order_id": order.id,
                "order_status": order.status,
                "data": extracted_data,
            },
            status=status.HTTP_201_CREATED,
        )
