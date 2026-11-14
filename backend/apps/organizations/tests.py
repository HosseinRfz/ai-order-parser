from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Organization, Membership

User = get_user_model()


class OrganizationAndMembershipTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner",
            password="StrongPass123!",
        )
        self.admin = User.objects.create_user(
            username="admin",
            password="StrongPass123!",
        )
        self.staff = User.objects.create_user(
            username="staff",
            password="StrongPass123!",
        )
        self.outsider = User.objects.create_user(
            username="outsider",
            password="StrongPass123!",
        )

        self.organization = Organization.objects.create(
            name="Main Organization",
            created_by=self.owner,
        )
        self.other_organization = Organization.objects.create(
            name="Other Organization",
            created_by=self.outsider,
        )

        self.owner_membership = Membership.objects.create(
            user=self.owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        self.admin_membership = Membership.objects.create(
            user=self.admin,
            organization=self.organization,
            role=Membership.Role.ADMIN,
        )
        self.staff_membership = Membership.objects.create(
            user=self.staff,
            organization=self.organization,
            role=Membership.Role.STAFF,
        )
        self.outsider_membership = Membership.objects.create(
            user=self.outsider,
            organization=self.other_organization,
            role=Membership.Role.OWNER,
        )

        self.organization_url = "/api/v1/organizations/"
        self.memberships_url = "/api/v1/organizations/memberships/"
        self.add_member_url = "/api/v1/organizations/memberships/add/"

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    # Organization tests

    def test_user_sees_only_their_organizations(self):
        self.authenticate(self.owner)

        response = self.client.get(self.organization_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["id"],
            self.organization.id,
        )

    def test_creating_organization_assigns_owner_role(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.organization_url,
            {"name": "New Organization"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        organization = Organization.objects.get(name="New Organization")

        self.assertEqual(organization.created_by_id, self.owner.id)
        self.assertTrue(
            Membership.objects.filter(
                user=self.owner,
                organization=organization,
                role=Membership.Role.OWNER,
            ).exists()
        )

    def test_non_member_cannot_retrieve_organization(self):
        self.authenticate(self.outsider)

        response = self.client.get(f"{self.organization_url}{self.organization.id}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_staff_cannot_update_organization(self):
        self.authenticate(self.staff)

        response = self.client.patch(
            f"{self.organization_url}{self.organization.id}/",
            {"name": "Changed Name"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_update_organization(self):
        self.authenticate(self.admin)

        response = self.client.patch(
            f"{self.organization_url}{self.organization.id}/",
            {"name": "Updated Name"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.organization.refresh_from_db()
        self.assertEqual(self.organization.name, "Updated Name")

    def test_website_without_scheme_is_normalized(self):
        self.authenticate(self.admin)

        response = self.client.patch(
            f"{self.organization_url}{self.organization.id}/",
            {"website": "www.chdn.ir"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.organization.refresh_from_db()
        self.assertEqual(self.organization.website, "https://www.chdn.ir")

    def test_admin_cannot_delete_organization(self):
        self.authenticate(self.admin)

        response = self.client.delete(f"{self.organization_url}{self.organization.id}/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Organization.objects.filter(id=self.organization.id).exists())

    def test_owner_can_delete_organization(self):
        self.authenticate(self.owner)

        response = self.client.delete(f"{self.organization_url}{self.organization.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Organization.objects.filter(id=self.organization.id).exists())

    # Membership list tests

    def test_user_sees_only_their_memberships_by_default(self):
        self.authenticate(self.owner)

        response = self.client.get(self.memberships_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["organization"],
            self.organization.id,
        )

    def test_owner_can_list_organization_members(self):
        self.authenticate(self.owner)

        response = self.client.get(
            self.memberships_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 3)

    def test_staff_cannot_list_all_organization_members(self):
        self.authenticate(self.staff)

        response = self.client.get(
            self.memberships_url,
            {"organization": self.organization.id},
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # Membership creation tests

    def test_owner_can_add_staff_member(self):
        new_user = User.objects.create_user(
            username="newstaff",
            password="StrongPass123!",
        )
        self.authenticate(self.owner)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.STAFF,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Membership.objects.filter(
                user=new_user,
                organization=self.organization,
                role=Membership.Role.STAFF,
            ).exists()
        )

    def test_admin_can_add_staff_member(self):
        new_user = User.objects.create_user(
            username="adminadded",
            password="StrongPass123!",
        )
        self.authenticate(self.admin)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.STAFF,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_owner_can_add_admin_member(self):
        new_user = User.objects.create_user(
            username="storeadmin",
            password="StrongPass123!",
        )
        self.authenticate(self.owner)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.ADMIN,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Membership.objects.filter(
                user=new_user,
                organization=self.organization,
                role=Membership.Role.ADMIN,
            ).exists()
        )

    def test_admin_cannot_add_another_admin(self):
        new_user = User.objects.create_user(
            username="newadmin",
            password="StrongPass123!",
        )
        self.authenticate(self.admin)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.ADMIN,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_owner_role_cannot_be_assigned(self):
        new_user = User.objects.create_user(
            username="newowner",
            password="StrongPass123!",
        )
        self.authenticate(self.owner)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.OWNER,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_duplicate_membership_is_rejected(self):
        self.authenticate(self.owner)

        response = self.client.post(
            self.add_member_url,
            {
                "username": self.staff.username,
                "organization": self.organization.id,
                "role": Membership.Role.STAFF,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_staff_cannot_add_members(self):
        new_user = User.objects.create_user(
            username="unauthorized",
            password="StrongPass123!",
        )
        self.authenticate(self.staff)

        response = self.client.post(
            self.add_member_url,
            {
                "username": new_user.username,
                "organization": self.organization.id,
                "role": Membership.Role.STAFF,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # Membership removal tests

    def test_admin_can_remove_staff_member(self):
        self.authenticate(self.admin)

        response = self.client.delete(
            f"{self.memberships_url}{self.staff_membership.id}/remove/"
        )

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            Membership.objects.filter(id=self.staff_membership.id).exists()
        )

    def test_admin_cannot_remove_another_admin(self):
        another_admin = User.objects.create_user(
            username="anotheradmin",
            password="StrongPass123!",
        )
        membership = Membership.objects.create(
            user=another_admin,
            organization=self.organization,
            role=Membership.Role.ADMIN,
        )
        self.authenticate(self.admin)

        response = self.client.delete(f"{self.memberships_url}{membership.id}/remove/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Membership.objects.filter(id=membership.id).exists())

    def test_owner_can_remove_admin_member(self):
        self.authenticate(self.owner)

        response = self.client.delete(
            f"{self.memberships_url}{self.admin_membership.id}/remove/"
        )

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            Membership.objects.filter(id=self.admin_membership.id).exists()
        )

    def test_owner_cannot_be_removed(self):
        self.authenticate(self.owner)

        response = self.client.delete(
            f"{self.memberships_url}{self.owner_membership.id}/remove/"
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_staff_cannot_remove_members(self):
        self.authenticate(self.staff)

        response = self.client.delete(
            f"{self.memberships_url}{self.admin_membership.id}/remove/"
        )

        # Staff are outside the admin-scoped queryset → 404, not an existence leak
        # across organizations they do not administer.
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # Membership role update tests

    def test_owner_can_change_staff_role(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            f"{self.memberships_url}{self.staff_membership.id}/update-role/",
            {"role": Membership.Role.ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.staff_membership.refresh_from_db()
        self.assertEqual(
            self.staff_membership.role,
            Membership.Role.ADMIN,
        )

    def test_owner_can_change_admin_role_to_staff(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            f"{self.memberships_url}{self.admin_membership.id}/update-role/",
            {"role": Membership.Role.STAFF},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.admin_membership.refresh_from_db()
        self.assertEqual(self.admin_membership.role, Membership.Role.STAFF)

    def test_staff_cannot_change_membership_role(self):
        self.authenticate(self.staff)

        response = self.client.patch(
            f"{self.memberships_url}{self.admin_membership.id}/update-role/",
            {"role": Membership.Role.STAFF},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_founding_owner_cannot_change_own_owner_role(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            f"{self.memberships_url}{self.owner_membership.id}/update-role/",
            {"role": Membership.Role.ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_founding_owner_can_change_other_owner_role(self):
        co_owner = User.objects.create_user(
            username="coowner",
            password="StrongPass123!",
        )
        co_owner_membership = Membership.objects.create(
            user=co_owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        self.authenticate(self.owner)

        response = self.client.patch(
            f"{self.memberships_url}{co_owner_membership.id}/update-role/",
            {"role": Membership.Role.ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        co_owner_membership.refresh_from_db()
        self.assertEqual(co_owner_membership.role, Membership.Role.ADMIN)

    def test_non_founding_owner_cannot_change_other_owner_role(self):
        co_owner = User.objects.create_user(
            username="coowner2",
            password="StrongPass123!",
        )
        Membership.objects.create(
            user=co_owner,
            organization=self.organization,
            role=Membership.Role.OWNER,
        )
        self.authenticate(co_owner)

        response = self.client.patch(
            f"{self.memberships_url}{self.owner_membership.id}/update-role/",
            {"role": Membership.Role.STAFF},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.owner_membership.refresh_from_db()
        self.assertEqual(self.owner_membership.role, Membership.Role.OWNER)

    def test_cannot_update_membership_from_another_organization(self):
        self.authenticate(self.owner)

        response = self.client.patch(
            f"{self.memberships_url}{self.outsider_membership.id}/update-role/",
            {"role": Membership.Role.STAFF},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
