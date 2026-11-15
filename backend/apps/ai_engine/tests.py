from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from rest_framework import status
from rest_framework.test import APITestCase

from apps.organizations.models import Organization, Membership
from apps.orders.models import Order, OrderItem

User = get_user_model()


class OrderExtractionAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="ai_owner",
            password="StrongPass123!",
        )
        self.staff = User.objects.create_user(
            username="ai_staff",
            password="StrongPass123!",
        )
        self.other_user = User.objects.create_user(
            username="ai_other",
            password="StrongPass123!",
        )

        self.organization = Organization.objects.create(
            name="AI Organization",
        )
        self.other_organization = Organization.objects.create(
            name="Other AI Organization",
        )

        Membership.objects.create(
            user=self.owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        Membership.objects.create(
            user=self.staff,
            organization=self.organization,
            role=Membership.Role.STAFF,
        )
        Membership.objects.create(
            user=self.other_user,
            organization=self.other_organization,
            role=Membership.Role.OWNER,
        )

        self.url = "/api/v1/ai/extract/"
        self.raw_text = "Order for Ali Rezaei: 2 shirts at 100000 IRR."

        self.extracted_data = {
            "buyer_first_name": "Ali",
            "buyer_last_name": "Rezaei",
            "buyer_phone": "09123456789",
            "postal_code": "1234567890",
            "address": "Tehran",
            "items": [
                {
                    "product_name": "Shirt",
                    "quantity": 2,
                    "unit_price": "100000",
                }
            ],
        }

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def post_valid_request(self):
        return self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "raw_text": self.raw_text,
            },
            format="json",
        )

    # Authentication and access tests

    def test_unauthenticated_user_cannot_extract_order(self):
        response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_organization_member_can_extract_order(self):
        self.authenticate(self.staff)

        with patch(
            "apps.ai_engine.views.extract_order_data",
            return_value=self.extracted_data.copy(),
        ), patch(
            "apps.ai_engine.services.match_extracted_products",
            side_effect=lambda data, organization_id: data,
        ):
            response = self.post_valid_request()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_non_member_cannot_extract_order(self):
        self.authenticate(self.other_user)

        response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_non_member_cannot_use_another_organization(self):
        self.authenticate(self.other_user)

        response = self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "raw_text": self.raw_text,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # Input validation tests

    def test_missing_organization_is_rejected(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.url,
            {"raw_text": self.raw_text},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_missing_raw_text_is_rejected(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.url,
            {"organization": self.organization.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_blank_raw_text_is_rejected(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.url,
            {
                "organization": self.organization.id,
                "raw_text": "",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # Successful extraction tests

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_extraction_creates_draft_order(self, mock_extract, mock_match):
        self.authenticate(self.owner)

        mock_extract.return_value = self.extracted_data.copy()
        mock_match.side_effect = lambda data, organization_id: data

        response = self.post_valid_request()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(id=response.data["order_id"])

        self.assertEqual(order.organization, self.organization)
        self.assertEqual(order.status, Order.Status.DRAFT)
        self.assertEqual(
            order.processing_status,
            Order.ProcessingStatus.COMPLETED,
        )
        self.assertEqual(order.source, "AI")
        self.assertEqual(order.raw_input, self.raw_text)

        mock_extract.assert_called_once_with(self.raw_text)
        mock_match.assert_called_once_with(
            self.extracted_data,
            self.organization.id,
        )

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_extraction_applies_created_at_when_present(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        payload = self.extracted_data.copy()
        payload["created_at"] = "2024-03-15T10:30:00+03:30"
        mock_extract.return_value = payload
        mock_match.side_effect = lambda data, organization_id: data

        response = self.post_valid_request()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(id=response.data["order_id"])
        self.assertEqual(
            order.created_at.isoformat(),
            "2024-03-15T07:00:00+00:00",
        )

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_extracted_buyer_information_is_saved(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        mock_extract.return_value = self.extracted_data.copy()
        mock_match.side_effect = lambda data, organization_id: data

        response = self.post_valid_request()

        order = Order.objects.get(id=response.data["order_id"])

        self.assertEqual(order.buyer_first_name, "Ali")
        self.assertEqual(order.buyer_last_name, "Rezaei")
        self.assertEqual(order.buyer_phone, "09123456789")
        self.assertEqual(order.postal_code, "1234567890")
        self.assertEqual(order.address, "Tehran")

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_extracted_items_and_total_are_saved(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        mock_extract.return_value = self.extracted_data.copy()
        mock_match.side_effect = lambda data, organization_id: data

        response = self.post_valid_request()

        order = Order.objects.get(id=response.data["order_id"])
        item = order.items.get()

        self.assertEqual(item.product_name, "Shirt")
        self.assertEqual(item.quantity, 2)
        self.assertEqual(item.unit_price, Decimal("100000"))
        self.assertEqual(item.total_price, Decimal("200000"))
        self.assertEqual(order.total_price, Decimal("200000"))

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_missing_item_price_results_in_null_order_total(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        data = {
            **self.extracted_data,
            "items": [
                {
                    "product_name": "Unknown Price Product",
                    "quantity": 1,
                    "unit_price": None,
                }
            ],
        }

        mock_extract.return_value = data
        mock_match.side_effect = lambda extracted, organization_id: extracted

        response = self.post_valid_request()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(id=response.data["order_id"])
        self.assertIsNone(order.total_price)

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_extraction_creates_multiple_draft_orders(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        mock_extract.return_value = {
            "orders": [
                {
                    "buyer_first_name": "Ali",
                    "buyer_last_name": "Rezaei",
                    "buyer_phone": "09123456789",
                    "postal_code": "",
                    "address": "Tehran",
                    "items": [
                        {
                            "product_name": "Shirt",
                            "quantity": 1,
                            "unit_price": "100000",
                        }
                    ],
                },
                {
                    "buyer_first_name": "Sara",
                    "buyer_last_name": "Ahmadi",
                    "buyer_phone": "09111111111",
                    "postal_code": "",
                    "address": "Shiraz",
                    "items": [
                        {
                            "product_name": "Hat",
                            "quantity": 2,
                            "unit_price": "50000",
                        }
                    ],
                },
            ]
        }
        mock_match.side_effect = lambda data, organization_id: data

        response = self.post_valid_request()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["created_orders_count"], 2)
        self.assertEqual(len(response.data["orders"]), 2)
        self.assertEqual(
            Order.objects.filter(organization=self.organization).count(),
            2,
        )
        self.assertEqual(
            response.data["order_id"],
            response.data["orders"][0]["order_id"],
        )

    # Extracted data validation tests

    def assert_extraction_fails(self, extracted_data):
        self.authenticate(self.owner)

        with patch(
            "apps.ai_engine.views.extract_order_data",
            return_value=extracted_data,
        ), patch(
            "apps.ai_engine.services.match_extracted_products",
            side_effect=lambda data, organization_id: data,
        ):
            response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )
        self.assertEqual(Order.objects.count(), 0)

    def test_invalid_items_type_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": "invalid",
            }
        )

    def test_missing_product_name_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": [
                    {
                        "product_name": "",
                        "quantity": 1,
                        "unit_price": "100",
                    }
                ],
            }
        )

    def test_invalid_quantity_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": [
                    {
                        "product_name": "Shirt",
                        "quantity": 0,
                        "unit_price": "100",
                    }
                ],
            }
        )

    def test_invalid_quantity_format_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": [
                    {
                        "product_name": "Shirt",
                        "quantity": "invalid",
                        "unit_price": "100",
                    }
                ],
            }
        )

    def test_negative_price_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": [
                    {
                        "product_name": "Shirt",
                        "quantity": 1,
                        "unit_price": "-100",
                    }
                ],
            }
        )

    def test_non_finite_price_is_rejected(self):
        self.assert_extraction_fails(
            {
                **self.extracted_data,
                "items": [
                    {
                        "product_name": "Shirt",
                        "quantity": 1,
                        "unit_price": "NaN",
                    }
                ],
            }
        )

    # External service error tests

    @patch("apps.ai_engine.views.extract_order_data")
    def test_missing_deepseek_api_key_returns_server_error(
        self,
        mock_extract,
    ):
        self.authenticate(self.owner)
        mock_extract.side_effect = ImproperlyConfigured(
            "DEEPSEEK_API_KEY is not configured."
        )

        response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
        self.assertEqual(
            response.data["error"],
            "DeepSeek API key is not configured.",
        )
        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.ai_engine.views.extract_order_data")
    def test_deepseek_failure_returns_bad_gateway(self, mock_extract):
        self.authenticate(self.owner)
        mock_extract.side_effect = ValueError("Invalid AI response")

        response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )
        self.assertEqual(Order.objects.count(), 0)

    @patch("apps.ai_engine.services.match_extracted_products")
    @patch("apps.ai_engine.views.extract_order_data")
    def test_product_matching_failure_does_not_create_order(
        self,
        mock_extract,
        mock_match,
    ):
        self.authenticate(self.owner)

        mock_extract.return_value = self.extracted_data.copy()
        mock_match.side_effect = ValueError("Product matching failed")

        response = self.post_valid_request()

        self.assertEqual(
            response.status_code,
            status.HTTP_502_BAD_GATEWAY,
        )
        self.assertEqual(Order.objects.count(), 0)
