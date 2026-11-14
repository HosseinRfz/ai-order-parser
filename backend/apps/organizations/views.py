from rest_framework import generics
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

from .models import Organization, Membership
from .serializers import (
    OrganizationSerializer,
    MembershipSerializer,
    MembershipCreateSerializer,
    MembershipUpdateSerializer,
)
from .permissions import (
    IsOrganizationMember,
    IsOrganizationAdmin,
    IsOrganizationOwner,
)
from .scoping import (
    admin_organizations_for_user,
    owned_organizations_for_user,
    organizations_for_user,
)


class OrganizationListCreateView(generics.ListCreateAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return organizations_for_user(self.request.user)

    def perform_create(self, serializer):
        organization = serializer.save(created_by=self.request.user)

        Membership.objects.create(
            user=self.request.user,
            organization=organization,
            role=Membership.Role.OWNER,
        )


class OrganizationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = OrganizationSerializer

    def get_queryset(self):
        return organizations_for_user(self.request.user)

    def get_permissions(self):
        if self.request.method == "DELETE":
            permission_classes = [
                IsAuthenticated,
                IsOrganizationOwner,
            ]
        elif self.request.method in ["PUT", "PATCH"]:
            permission_classes = [
                IsAuthenticated,
                IsOrganizationAdmin,
            ]
        else:
            permission_classes = [
                IsAuthenticated,
                IsOrganizationMember,
            ]

        return [permission() for permission in permission_classes]


class MembershipListView(generics.ListAPIView):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.request.query_params.get("organization"):
            permission_classes = [
                IsAuthenticated,
                IsOrganizationAdmin,
            ]
        else:
            permission_classes = [
                IsAuthenticated,
            ]

        return [permission() for permission in permission_classes]

    def get_queryset(self):
        organization_id = self.request.query_params.get("organization")

        if organization_id:
            return (
                Membership.objects.filter(
                    organization_id=organization_id,
                    organization__in=admin_organizations_for_user(self.request.user),
                )
                .select_related("organization", "user")
                .distinct()
            )

        # Without organization filter: only the caller's own membership rows.
        return Membership.objects.filter(user=self.request.user).select_related(
            "organization"
        )


class MembershipCreateView(generics.CreateAPIView):
    serializer_class = MembershipCreateSerializer
    permission_classes = [
        IsAuthenticated,
        IsOrganizationAdmin,
    ]


class MembershipDeleteView(generics.DestroyAPIView):
    permission_classes = [
        IsAuthenticated,
        IsOrganizationAdmin,
    ]

    def get_queryset(self):
        return (
            Membership.objects.filter(
                organization__in=admin_organizations_for_user(self.request.user),
            )
            .select_related("organization")
            .distinct()
        )

    def perform_destroy(self, instance):
        current_membership = instance.organization.memberships.filter(
            user=self.request.user
        ).first()

        if not current_membership:
            raise PermissionDenied("You do not have permission to remove this member.")

        if instance.role == Membership.Role.OWNER:
            raise PermissionDenied("The store owner cannot be removed.")

        if current_membership.role == Membership.Role.ADMIN:
            if instance.role != Membership.Role.STAFF:
                raise PermissionDenied("Admins can only remove STAFF members.")
        elif current_membership.role != Membership.Role.OWNER:
            raise PermissionDenied("You do not have permission to remove this member.")

        instance.delete()


class MembershipUpdateView(generics.UpdateAPIView):
    serializer_class = MembershipUpdateSerializer

    permission_classes = [
        IsAuthenticated,
        IsOrganizationOwner,
    ]

    http_method_names = ["patch", "options", "head"]

    def get_queryset(self):
        return (
            Membership.objects.filter(
                organization__in=owned_organizations_for_user(self.request.user),
            )
            .select_related("organization")
            .distinct()
        )
