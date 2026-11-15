import os
import tempfile
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from openai import OpenAIError

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser

from apps.ai_engine.services import (
    build_orders_from_extraction,
    extract_order_data,
)
from apps.orders.models import Order, OrderItem

from .models import OrderAttachment
from .serializers import OrderAttachmentUploadSerializer
from .services.text_extractor import extract_text
from .services.csv_parser import parse_orders_csv


class OrderFileUploadView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = OrderAttachmentUploadSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        organization = serializer.validated_data["organization"]
        uploaded_file = serializer.validated_data["file"]

        extension = os.path.splitext(uploaded_file.name)[1].lower()

        # CSV processing
        if extension == ".csv":
            try:
                if hasattr(uploaded_file, "seek"):
                    uploaded_file.seek(0)
                csv_orders = parse_orders_csv(uploaded_file)
            except (ValueError, UnicodeDecodeError) as error:
                return Response(
                    {"error": str(error)},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            created_orders = []

            try:
                with transaction.atomic():
                    for order_number, order_data in csv_orders.items():
                        create_kwargs = {
                            "organization": organization,
                            "source_order_number": order_number,
                            "buyer_first_name": order_data["buyer_first_name"],
                            "buyer_last_name": order_data["buyer_last_name"],
                            "buyer_phone": order_data["buyer_phone"],
                            "city": order_data.get("city") or "",
                            "status": Order.Status.DRAFT,
                            "processing_status": Order.ProcessingStatus.COMPLETED,
                            "source": "CSV",
                            "created_by": request.user,
                        }
                        if order_data.get("created_at") is not None:
                            create_kwargs["created_at"] = order_data["created_at"]

                        order = Order.objects.create(**create_kwargs)

                        created_items = []

                        for item_data in order_data["items"]:
                            item = OrderItem.objects.create(
                                order=order,
                                **item_data,
                            )
                            created_items.append(item)

                        if any(item.unit_price is None for item in created_items):
                            order.total_price = None
                        else:
                            order.total_price = sum(
                                (item.total_price for item in created_items),
                                Decimal("0"),
                            )

                        order.save(update_fields=["total_price", "updated_at"])

                        uploaded_file.seek(0)

                        attachment = OrderAttachment.objects.create(
                            order=order,
                            file=uploaded_file,
                            file_type=OrderAttachment.FileType.CSV,
                            processing_status=(
                                OrderAttachment.ProcessingStatus.COMPLETED
                            ),
                            original_filename=uploaded_file.name,
                        )

                        created_orders.append(
                            {
                                "order_id": order.id,
                                "store_order_number": order.store_order_number,
                                "order_number": order.source_order_number,
                                "status": order.status,
                                "attachment_id": attachment.id,
                            }
                        )

            except Exception:
                return Response(
                    {"error": "CSV order creation failed."},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            return Response(
                {
                    "message": "CSV orders imported successfully.",
                    "created_orders_count": len(created_orders),
                    "orders": created_orders,
                },
                status=status.HTTP_201_CREATED,
            )

        # Image and PDF processing
        try:
            with tempfile.NamedTemporaryFile(suffix=extension) as temp_file:
                for chunk in uploaded_file.chunks():
                    temp_file.write(chunk)

                temp_file.flush()
                raw_text = extract_text(temp_file.name)

        except Exception:
            return Response(
                {"error": "Could not extract text from file."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not raw_text.strip():
            return Response(
                {"error": "No readable text found in the file."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            extracted_payload = extract_order_data(raw_text)

            file_type = (
                OrderAttachment.FileType.PDF
                if extension == ".pdf"
                else OrderAttachment.FileType.IMAGE
            )

            with transaction.atomic():
                created = build_orders_from_extraction(
                    organization=organization,
                    raw_text=raw_text,
                    extracted_payload=extracted_payload,
                    created_by=request.user,
                )

                orders_payload = []
                for item in created:
                    uploaded_file.seek(0)
                    attachment = OrderAttachment.objects.create(
                        order=item["order"],
                        file=uploaded_file,
                        file_type=file_type,
                        processing_status=(
                            OrderAttachment.ProcessingStatus.COMPLETED
                        ),
                        original_filename=uploaded_file.name,
                    )
                    orders_payload.append(
                        {
                            "order_id": item["order"].id,
                            "store_order_number": item["order"].store_order_number,
                            "order_status": item["order"].status,
                            "attachment_id": attachment.id,
                            "data": item["data"],
                        }
                    )

        except ImproperlyConfigured:
            return Response(
                {"error": "DeepSeek API key is not configured."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        except (
            OpenAIError,
            ValueError,
            TypeError,
            InvalidOperation,
        ):
            return Response(
                {"error": "Order extraction failed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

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
                "order_id": first["order_id"],
                "store_order_number": first["store_order_number"],
                "order_status": first["order_status"],
                "attachment_id": first["attachment_id"],
                "data": first["data"],
            },
            status=status.HTTP_201_CREATED,
        )
