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
    extract_order_data,
    match_extracted_products,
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
                        order = Order.objects.create(
                            organization=organization,
                            source_order_number=order_number,
                            buyer_first_name=order_data["buyer_first_name"],
                            buyer_last_name=order_data["buyer_last_name"],
                            buyer_phone=order_data["buyer_phone"],
                            status=Order.Status.DRAFT,
                            processing_status=(Order.ProcessingStatus.COMPLETED),
                            source="CSV",
                        )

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
            extracted_data = extract_order_data(raw_text)

            if not isinstance(extracted_data, dict):
                raise ValueError("Invalid extracted order data.")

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

        with transaction.atomic():
            order = Order.objects.create(
                organization=organization,
                buyer_first_name=(extracted_data.get("buyer_first_name") or ""),
                buyer_last_name=(extracted_data.get("buyer_last_name") or ""),
                buyer_phone=(extracted_data.get("buyer_phone") or ""),
                postal_code=(extracted_data.get("postal_code") or ""),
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

            uploaded_file.seek(0)

            file_type = (
                OrderAttachment.FileType.PDF
                if extension == ".pdf"
                else OrderAttachment.FileType.IMAGE
            )

            attachment = OrderAttachment.objects.create(
                order=order,
                file=uploaded_file,
                file_type=file_type,
                processing_status=(OrderAttachment.ProcessingStatus.COMPLETED),
                original_filename=uploaded_file.name,
            )

        return Response(
            {
                "message": "Order draft created successfully.",
                "order_id": order.id,
                "order_status": order.status,
                "attachment_id": attachment.id,
                "data": extracted_data,
            },
            status=status.HTTP_201_CREATED,
        )
