from decimal import InvalidOperation

from django.core.exceptions import ImproperlyConfigured
from django.db import transaction

from openai import OpenAIError

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from .serializers import OrderExtractionSerializer
from .services import build_orders_from_extraction, extract_order_data

from apps.organizations.permissions import IsOrganizationMember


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
            extracted_payload = extract_order_data(raw_text)

            with transaction.atomic():
                created = build_orders_from_extraction(
                    organization=organization,
                    raw_text=raw_text,
                    extracted_payload=extracted_payload,
                    created_by=request.user,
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

        orders_payload = [
            {
                "order_id": item["order"].id,
                "store_order_number": item["order"].store_order_number,
                "order_status": item["order"].status,
                "data": item["data"],
            }
            for item in created
        ]
        first = orders_payload[0]

        return Response(
            {
                "message": (
                    "Order drafts created successfully."
                    if len(orders_payload) > 1
                    else "Order draft created successfully."
                ),
                "created_orders_count": len(orders_payload),
                "orders": orders_payload,
                # Backward-compatible single-order fields (first order).
                "order_id": first["order_id"],
                "store_order_number": first["store_order_number"],
                "order_status": first["order_status"],
                "data": first["data"],
            },
            status=status.HTTP_201_CREATED,
        )
