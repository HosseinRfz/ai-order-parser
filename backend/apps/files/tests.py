import shutil
import tempfile
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework import status
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.organizations.models import Organization, Membership
from apps.orders.models import Order, OrderItem
from apps.files.models import OrderAttachment


class OrderFileUploadAPITests(TestCase):

    def setUp(self):
        self.media_root = tempfile.mkdtemp()
        self.media_settings = override_settings(MEDIA_ROOT=self.media_root)
        self.media_settings.enable()

        User = get_user_model()

        self.owner = User.objects.create_user(
            username="owner",
            password="test-password",
        )

        self.other_user = User.objects.create_user(
            username="other",
            password="test-password",
        )

        self.organization = Organization.objects.create(
            name="First Organization",
        )

        self.other_organization = Organization.objects.create(
            name="Second Organization",
        )

        Membership.objects.create(
            user=self.owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )

        Membership.objects.create(
            user=self.other_user,
            organization=self.other_organization,
            role=Membership.Role.OWNER,
        )

        self.client = APIClient()
        self.url = "/api/v1/files/upload/"

        self.extracted_data = {
            "buyer_first_name": "Ali",
            "buyer_last_name": "Rezaei",
            "buyer_phone": "09123456789",
            "postal_code": "1234567890",
            "address": "Tehran",
            "items": [
                {
                    "product_name": "Laptop",
                    "quantity": 2,
                    "unit_price": 100000,
                }
            ],
        }

    def tearDown(self):
        self.media_settings.disable()
        shutil.rmtree(self.media_root, ignore_errors=True)

    def authenticate(self):
        self.client.force_authenticate(user=self.owner)

    def upload_csv(self, content=None, filename="orders.csv"):
        if content is None:
            content = (
                "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
                "product_name,quantity,unit_price\n"
                "1001,Ali,Rezaei,09123456789,Laptop,2,100000\n"
                "1001,Ali,Rezaei,09123456789,Mouse,1,50000\n"
                "1002,Rezaei,Mohammad,09111111111,Keyboard,1,200000\n"
            )

        uploaded_file = SimpleUploadedFile(
            filename,
            content.encode("utf-8") if isinstance(content, str) else content,
            content_type="text/csv",
        )

        return self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

    def upload_document(self, filename="invoice.pdf", content=b"test file"):
        uploaded_file = SimpleUploadedFile(
            filename,
            content,
            content_type="application/pdf",
        )

        return self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

    # Authentication and organization access

    def test_unauthenticated_user_cannot_upload_file(self):
        response = self.upload_csv()

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_non_member_cannot_upload_to_another_organization(self):
        self.client.force_authenticate(user=self.owner)

        uploaded_file = SimpleUploadedFile(
            "orders.csv",
            b"order_number,buyer_first_name",
            content_type="text/csv",
        )

        response = self.client.post(
            self.url,
            {
                "organization": self.other_organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    def test_missing_organization_is_rejected(self):
        self.authenticate()

        uploaded_file = SimpleUploadedFile(
            "orders.csv",
            b"test",
            content_type="text/csv",
        )

        response = self.client.post(
            self.url,
            {"file": uploaded_file},
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_missing_file_is_rejected(self):
        self.authenticate()

        response = self.client.post(
            self.url,
            {"organization": self.organization.id},
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # File validation

    def test_unsupported_file_extension_is_rejected(self):
        self.authenticate()

        uploaded_file = SimpleUploadedFile(
            "orders.txt",
            b"some text",
            content_type="text/plain",
        )

        response = self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_file_larger_than_10_mb_is_rejected(self):
        self.authenticate()

        uploaded_file = SimpleUploadedFile(
            "large.csv",
            b"a" * (10 * 1024 * 1024 + 1),
            content_type="text/csv",
        )

        response = self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # CSV processing

    def test_member_can_upload_csv(self):
        self.authenticate()

        response = self.upload_csv()

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(response.data["created_orders_count"], 2)
        self.assertEqual(Order.objects.count(), 2)
        self.assertEqual(OrderAttachment.objects.count(), 2)

    def test_csv_orders_are_created_for_correct_organization(self):
        self.authenticate()

        response = self.upload_csv()

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        for order in Order.objects.all():
            self.assertEqual(
                order.organization_id,
                self.organization.id,
            )

    def test_csv_orders_are_created_as_drafts(self):
        self.authenticate()

        self.upload_csv()

        for order in Order.objects.all():
            self.assertEqual(order.status, Order.Status.DRAFT)
            self.assertEqual(
                order.processing_status,
                Order.ProcessingStatus.COMPLETED,
            )
            self.assertEqual(order.source, "CSV")

    def test_csv_created_at_column_sets_registration_date(self):
        self.authenticate()

        content = (
            "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
            "product_name,quantity,unit_price,created_at\n"
            "2001,Ali,Rezaei,09123456789,Laptop,1,100000,2024-03-15T10:30:00+03:30\n"
        )
        response = self.upload_csv(content=content)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(source_order_number="2001")
        self.assertEqual(
            order.created_at.isoformat(),
            "2024-03-15T07:00:00+00:00",
        )

    def test_csv_jalali_order_date_is_accepted(self):
        from zoneinfo import ZoneInfo

        self.authenticate()

        content = (
            "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
            "product_name,quantity,unit_price,order_date\n"
            "2002,Ali,Rezaei,09123456789,Laptop,1,100000,1403/01/01\n"
        )
        response = self.upload_csv(content=content)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(source_order_number="2002")
        self.assertEqual(
            order.created_at.astimezone(ZoneInfo("Asia/Tehran")).date().isoformat(),
            "2024-03-20",
        )

    def test_csv_groups_rows_with_same_order_number(self):
        self.authenticate()

        self.upload_csv()

        order = Order.objects.get(source_order_number="1001")

        self.assertEqual(order.items.count(), 2)

    def test_csv_items_and_total_price_are_saved(self):
        self.authenticate()

        self.upload_csv()

        order = Order.objects.get(source_order_number="1001")

        self.assertEqual(order.items.count(), 2)
        self.assertEqual(order.total_price, Decimal("250000"))

    def test_csv_attachment_is_created_for_each_order(self):
        self.authenticate()

        self.upload_csv()

        self.assertEqual(OrderAttachment.objects.count(), 2)

        for attachment in OrderAttachment.objects.all():
            self.assertEqual(
                attachment.file_type,
                OrderAttachment.FileType.CSV,
            )
            self.assertEqual(
                attachment.processing_status,
                OrderAttachment.ProcessingStatus.COMPLETED,
            )
            self.assertEqual(attachment.original_filename, "orders.csv")

    def test_empty_csv_is_rejected(self):
        self.authenticate()

        response = self.upload_csv(content=b"")

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    def test_csv_with_leading_blank_line_is_accepted(self):
        self.authenticate()

        content = (
            "\n"
            "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
            "product_name,quantity,unit_price\n"
            "1001,Ali,Rezaei,09123456789,Laptop,1,50000000\n"
        )
        response = self.upload_csv(content=content)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["created_orders_count"], 1)

    def test_csv_with_missing_columns_is_rejected(self):
        self.authenticate()

        response = self.upload_csv(content="order_number,buyer_first_name\n1001,Ali\n")

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    def test_csv_with_invalid_quantity_is_rejected(self):
        self.authenticate()

        content = (
            "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
            "product_name,quantity,unit_price\n"
            "1001,Ali,Rezaei,09123456789,Laptop,0,100000\n"
        )

        response = self.upload_csv(content=content)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    def test_csv_with_invalid_price_is_rejected(self):
        self.authenticate()

        content = (
            "order_number,buyer_first_name,buyer_last_name,buyer_phone,"
            "product_name,quantity,unit_price\n"
            "1001,Ali,Rezaei,09123456789,Laptop,1,-100\n"
        )

        response = self.upload_csv(content=content)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    def test_csv_with_invalid_encoding_is_rejected(self):
        self.authenticate()

        response = self.upload_csv(
            content=b"\xff\xfe\xfa\xfb",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    # PDF and image processing

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.files.views.extract_order_data")
    @patch("apps.files.views.extract_text")
    def test_member_can_upload_pdf(
        self,
        mock_extract_text,
        mock_extract_order,
        mock_match_products,
    ):
        self.authenticate()

        mock_extract_text.return_value = "Extracted order text"
        mock_extract_order.return_value = self.extracted_data.copy()
        mock_match_products.side_effect = lambda data, org_id: data

        response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        order = Order.objects.get()

        self.assertEqual(order.organization_id, self.organization.id)
        self.assertEqual(order.source, "AI")
        self.assertEqual(order.status, Order.Status.DRAFT)
        self.assertEqual(order.raw_input, "Extracted order text")

        attachment = OrderAttachment.objects.get()

        self.assertEqual(
            attachment.file_type,
            OrderAttachment.FileType.PDF,
        )
        self.assertEqual(attachment.order_id, order.id)

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.files.views.extract_order_data")
    @patch("apps.files.views.extract_text")
    def test_member_can_upload_image(
        self,
        mock_extract_text,
        mock_extract_order,
        mock_match_products,
    ):
        self.authenticate()

        mock_extract_text.return_value = "Extracted image text"
        mock_extract_order.return_value = self.extracted_data.copy()
        mock_match_products.side_effect = lambda data, org_id: data

        uploaded_file = SimpleUploadedFile(
            "invoice.jpg",
            b"fake image content",
            content_type="image/jpeg",
        )

        response = self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "file": uploaded_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        attachment = OrderAttachment.objects.get()

        self.assertEqual(
            attachment.file_type,
            OrderAttachment.FileType.IMAGE,
        )

    @patch("apps.files.views.extract_text")
    def test_file_without_readable_text_is_rejected(self, mock_extract_text):
        self.authenticate()

        mock_extract_text.return_value = "   "

        response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.files.views.extract_text")
    def test_text_extraction_failure_returns_bad_request(
        self,
        mock_extract_text,
    ):
        self.authenticate()

        mock_extract_text.side_effect = Exception("OCR failed")

        response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.files.views.extract_order_data")
    @patch("apps.files.views.extract_text")
    def test_deepseek_failure_returns_bad_gateway(
        self,
        mock_extract_text,
        mock_extract_order,
        mock_match_products,
    ):
        self.authenticate()

        mock_extract_text.return_value = "Extracted order text"
        mock_extract_order.side_effect = ValueError("Extraction failed")

        response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )

        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.files.views.extract_text")
    def test_missing_deepseek_api_key_returns_server_error(
        self,
        mock_extract_text,
    ):
        self.authenticate()

        from django.core.exceptions import ImproperlyConfigured

        mock_extract_text.return_value = "Extracted order text"

        with patch(
            "apps.files.views.extract_order_data",
            side_effect=ImproperlyConfigured("Missing API key"),
        ):
            response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.files.views.extract_order_data")
    @patch("apps.files.views.extract_text")
    def test_invalid_extracted_items_do_not_create_order(
        self,
        mock_extract_text,
        mock_extract_order,
        mock_match_products,
    ):
        self.authenticate()

        mock_extract_text.return_value = "Extracted order text"
        mock_extract_order.return_value = {
            "items": "invalid",
        }
        mock_match_products.side_effect = lambda data, org_id: data

        response = self.upload_document()

        self.assertEqual(
            response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )

        self.assertEqual(Order.objects.count(), 0)
