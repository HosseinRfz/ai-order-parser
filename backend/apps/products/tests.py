from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.organizations.models import Organization, Membership
from .models import Product

User = get_user_model()


class ProductAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="product_owner",
            password="StrongPass123!",
        )
        self.admin = User.objects.create_user(
            username="product_admin",
            password="StrongPass123!",
        )
        self.staff = User.objects.create_user(
            username="product_staff",
            password="StrongPass123!",
        )
        self.other_owner = User.objects.create_user(
            username="other_product_owner",
            password="StrongPass123!",
        )

        self.organization = Organization.objects.create(
            name="Product Organization",
        )
        self.other_organization = Organization.objects.create(
            name="Other Product Organization",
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

        self.product = Product.objects.create(
            organization=self.organization,
            name="Test Product",
            description="Test description",
            sku="TEST-001",
            price=Decimal("150000.00"),
            is_active=True,
        )

        self.other_product = Product.objects.create(
            organization=self.other_organization,
            name="Other Product",
            sku="OTHER-001",
            price=Decimal("200000.00"),
        )

        self.products_url = "/api/v1/products/"

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def product_detail_url(self, product_id):
        return f"{self.products_url}{product_id}/"

    # List tests

    def test_member_can_list_organization_products(self):
        self.authenticate(self.staff)

        response = self.client.get(
            self.products_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.product.id)

    def test_user_cannot_see_other_organization_products(self):
        self.authenticate(self.owner)

        response = self.client.get(
            self.products_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        product_ids = [item["id"] for item in response.data]
        self.assertIn(self.product.id, product_ids)
        self.assertNotIn(self.other_product.id, product_ids)

    def test_list_products_requires_organization_query(self):
        self.authenticate(self.staff)

        response = self.client.get(self.products_url)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unauthenticated_user_cannot_list_products(self):
        response = self.client.get(
            self.products_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # Create tests

    def test_owner_can_create_product(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.organization.id,
                "name": "New Product",
                "description": "New description",
                "sku": "NEW-001",
                "price": "250000.00",
                "is_active": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Product.objects.filter(
                organization=self.organization,
                sku="NEW-001",
            ).exists()
        )

    def test_admin_can_create_product(self):
        self.authenticate(self.admin)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.organization.id,
                "name": "Admin Product",
                "sku": "ADMIN-001",
                "price": "100000.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_staff_cannot_create_product(self):
        self.authenticate(self.staff)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.organization.id,
                "name": "Unauthorized Product",
                "sku": "UNAUTH-001",
                "price": "100000.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_non_member_cannot_create_product(self):
        self.authenticate(self.other_owner)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.organization.id,
                "name": "Foreign Product",
                "sku": "FOREIGN-001",
                "price": "100000.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_duplicate_sku_in_same_organization_is_rejected(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.organization.id,
                "name": "Duplicate SKU Product",
                "sku": "TEST-001",
                "price": "100000.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_same_sku_can_exist_in_different_organizations(self):
        self.authenticate(self.other_owner)

        response = self.client.post(
            self.products_url,
            {
                "organization": self.other_organization.id,
                "name": "Same SKU Different Organization",
                "sku": "TEST-001",
                "price": "100000.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # Detail tests

    def test_member_can_retrieve_product(self):
        self.authenticate(self.staff)

        response = self.client.get(self.product_detail_url(self.product.id))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], self.product.name)

    def test_non_member_cannot_retrieve_product(self):
        self.authenticate(self.other_owner)

        response = self.client.get(self.product_detail_url(self.product.id))

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_member_cannot_retrieve_foreign_product(self):
        self.authenticate(self.owner)

        response = self.client.get(self.product_detail_url(self.other_product.id))

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # Update tests

    def test_owner_can_update_product(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.product_detail_url(self.product.id),
            {"name": "Updated Product"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.product.refresh_from_db()
        self.assertEqual(self.product.name, "Updated Product")

    def test_admin_can_update_product(self):
        self.authenticate(self.admin)

        response = self.client.patch(
            self.product_detail_url(self.product.id),
            {"price": "300000.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_staff_cannot_update_product(self):
        self.authenticate(self.staff)

        response = self.client.patch(
            self.product_detail_url(self.product.id),
            {"name": "Unauthorized Update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_user_cannot_change_product_organization(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.product_detail_url(self.product.id),
            {"organization": self.other_organization.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_user_cannot_update_foreign_product(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            self.product_detail_url(self.other_product.id),
            {"name": "Changed Foreign Product"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # Delete tests

    def test_owner_can_delete_product(self):
        self.authenticate(self.owner)

        response = self.client.delete(self.product_detail_url(self.product.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(Product.objects.filter(id=self.product.id).exists())

    def test_admin_can_delete_product(self):
        self.authenticate(self.admin)

        response = self.client.delete(self.product_detail_url(self.product.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

    def test_staff_cannot_delete_product(self):
        self.authenticate(self.staff)

        response = self.client.delete(self.product_detail_url(self.product.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(Product.objects.filter(id=self.product.id).exists())

    def test_user_cannot_delete_foreign_product(self):
        self.authenticate(self.owner)

        response = self.client.delete(self.product_detail_url(self.other_product.id))

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )
