from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.organizations.models import Organization, Membership
from .models import Order, OrderItem

User = get_user_model()


class OrderAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="order_owner",
            password="StrongPass123!",
        )
        self.admin = User.objects.create_user(
            username="order_admin",
            password="StrongPass123!",
        )
        self.staff = User.objects.create_user(
            username="order_staff",
            password="StrongPass123!",
        )
        self.other_owner = User.objects.create_user(
            username="other_order_owner",
            password="StrongPass123!",
        )

        self.organization = Organization.objects.create(
            name="Order Organization",
        )
        self.other_organization = Organization.objects.create(
            name="Other Order Organization",
        )

        Membership.objects.create(
            user=self.owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        Membership.objects.create(
            user=self.admin,
            organization=self.organization,
            role=Membership.Role.ADMIN,
        )
        Membership.objects.create(
            user=self.staff,
            organization=self.organization,
            role=Membership.Role.STAFF,
        )
        Membership.objects.create(
            user=self.other_owner,
            organization=self.other_organization,
            role=Membership.Role.OWNER,
        )

        # This order makes the target order ID different from the organization ID.
        self.foreign_order = Order.objects.create(
            organization=self.other_organization,
            buyer_first_name="Foreign",
            status=Order.Status.DRAFT,
        )

        self.order = Order.objects.create(
            organization=self.organization,
            buyer_first_name="Ali",
            buyer_last_name="Rezaei",
            buyer_phone="09123456789",
            postal_code="1234567890",
            address="Tehran",
            status=Order.Status.DRAFT,
        )

        self.item = OrderItem.objects.create(
            order=self.order,
            product_name="Laptop",
            quantity=2,
            unit_price=Decimal("100000.00"),
        )

        self.orders_url = "/api/v1/orders/"

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def detail_url(self, order_id):
        return f"{self.orders_url}{order_id}/"

    def confirm_url(self, order_id):
        return f"{self.orders_url}{order_id}/confirm/"

    def valid_order_payload(self):
        return {
            "organization": self.organization.id,
            "buyer_first_name": "Sara",
            "buyer_last_name": "Ahmadi",
            "buyer_phone": "09111111111",
            "postal_code": "1111111111",
            "address": "Shiraz",
            "items": [
                {
                    "product_name": "Phone",
                    "quantity": 2,
                    "unit_price": "50000.00",
                },
                {
                    "product_name": "Charger",
                    "quantity": 1,
                    "unit_price": "10000.00",
                },
            ],
        }

    # List tests

    def test_member_can_list_organization_orders(self):
        self.authenticate(self.staff)

        response = self.client.get(
            self.orders_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.order.id)

    def test_user_cannot_see_other_organization_orders(self):
        self.authenticate(self.owner)

        response = self.client.get(
            self.orders_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        order_ids = [item["id"] for item in response.data]
        self.assertIn(self.order.id, order_ids)
        self.assertNotIn(self.foreign_order.id, order_ids)

    def test_list_orders_requires_organization_query(self):
        self.authenticate(self.staff)

        response = self.client.get(self.orders_url)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unauthenticated_user_cannot_list_orders(self):
        response = self.client.get(
            self.orders_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # Create tests

    def test_member_can_create_order(self):
        self.authenticate(self.staff)

        response = self.client.post(
            self.orders_url,
            self.valid_order_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(id=response.data["id"])
        self.assertEqual(order.organization, self.organization)
        self.assertEqual(order.status, Order.Status.DRAFT)
        self.assertEqual(order.items.count(), 2)
        self.assertEqual(order.total_price, Decimal("110000.00"))

    def test_owner_can_create_order(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.orders_url,
            self.valid_order_payload(),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_create_order_accepts_custom_created_at(self):
        self.authenticate(self.owner)

        payload = self.valid_order_payload()
        payload["created_at"] = "2024-03-15T10:30:00Z"

        response = self.client.post(
            self.orders_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(id=response.data["id"])
        self.assertEqual(
            order.created_at.isoformat().replace("+00:00", "Z"),
            "2024-03-15T10:30:00Z",
        )

    def test_non_member_cannot_create_order(self):
        self.authenticate(self.other_owner)

        response = self.client.post(
            self.orders_url,
            self.valid_order_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_create_order_with_missing_items_is_rejected(self):
        self.authenticate(self.owner)

        payload = self.valid_order_payload()
        payload.pop("items")

        response = self.client.post(
            self.orders_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_order_with_missing_item_price_has_no_total(self):
        self.authenticate(self.owner)

        payload = self.valid_order_payload()
        payload["items"] = [
            {
                "product_name": "Unknown Price Product",
                "quantity": 1,
                "unit_price": None,
            }
        ]

        response = self.client.post(
            self.orders_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(id=response.data["id"])
        self.assertIsNone(order.total_price)

    # Detail tests

    def test_member_can_retrieve_own_order(self):
        self.authenticate(self.staff)

        response = self.client.get(self.detail_url(self.order.id))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["buyer_first_name"], "Ali")

    def test_user_cannot_retrieve_foreign_order(self):
        self.authenticate(self.owner)

        response = self.client.get(self.detail_url(self.foreign_order.id))

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_unauthenticated_user_cannot_retrieve_order(self):
        response = self.client.get(self.detail_url(self.order.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # Update tests

    def test_member_can_update_draft_order(self):
        self.authenticate(self.staff)

        response = self.client.patch(
            self.detail_url(self.order.id),
            {
                "buyer_first_name": "Updated",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()
        self.assertEqual(self.order.buyer_first_name, "Updated")

    def test_member_can_replace_order_items(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.detail_url(self.order.id),
            {
                "items": [
                    {
                        "product_name": "New Product",
                        "quantity": 3,
                        "unit_price": "20000.00",
                    }
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()
        self.assertEqual(self.order.items.count(), 1)
        self.assertEqual(
            self.order.items.first().product_name,
            "New Product",
        )
        self.assertEqual(self.order.total_price, Decimal("60000.00"))

    def test_confirmed_order_cannot_be_updated(self):
        self.authenticate(self.owner)

        self.order.status = Order.Status.CONFIRMED
        self.order.save(update_fields=["status"])

        response = self.client.patch(
            self.detail_url(self.order.id),
            {"buyer_first_name": "Changed"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_user_cannot_change_order_organization(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.detail_url(self.order.id),
            {"organization": self.other_organization.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_user_cannot_update_foreign_order(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.detail_url(self.foreign_order.id),
            {"buyer_first_name": "Changed"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_put_method_is_not_allowed(self):
        self.authenticate(self.owner)

        response = self.client.put(
            self.detail_url(self.order.id),
            self.valid_order_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # Confirmation tests

    def test_owner_can_confirm_draft_order(self):
        self.authenticate(self.owner)

        response = self.client.post(self.confirm_url(self.order.id))

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.CONFIRMED)

    def test_admin_can_confirm_draft_order(self):
        self.authenticate(self.admin)

        response = self.client.post(self.confirm_url(self.order.id))

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_staff_cannot_confirm_order(self):
        self.authenticate(self.staff)

        response = self.client.post(self.confirm_url(self.order.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_non_member_cannot_confirm_foreign_order(self):
        self.authenticate(self.owner)

        response = self.client.post(self.confirm_url(self.foreign_order.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_confirmed_order_cannot_be_confirmed_again(self):
        self.authenticate(self.owner)

        self.order.status = Order.Status.CONFIRMED
        self.order.save(update_fields=["status"])

        response = self.client.post(self.confirm_url(self.order.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_member_can_delete_order(self):
        self.authenticate(self.staff)
        order_id = self.order.id

        response = self.client.delete(self.detail_url(order_id))

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Order.objects.filter(id=order_id).exists())

    def test_member_cannot_delete_foreign_order(self):
        self.authenticate(self.owner)

        response = self.client.delete(self.detail_url(self.foreign_order.id))

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Order.objects.filter(id=self.foreign_order.id).exists())
