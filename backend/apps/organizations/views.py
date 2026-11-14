from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied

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


class OrganizationListCreateView(generics.ListCreateAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user=self.request.user
        ).distinct()

    def perform_create(self, serializer):
        organization = serializer.save()

        Membership.objects.create(
            user=self.request.user,
            organization=organization,
            role=Membership.Role.OWNER,
        )


class OrganizationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = OrganizationSerializer

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user=self.request.user
        ).distinct()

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
            return Membership.objects.filter(
                organization_id=organization_id
            ).select_related("organization", "user")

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
    def get_queryset(self):
        return (
            Membership.objects.filter(organization__memberships__user=self.request.user)
            .select_related("organization")
            .distinct()
        )

    permission_classes = [
        IsAuthenticated,
        IsOrganizationAdmin,
    ]

    def perform_destroy(self, instance):
        current_membership = instance.organization.memberships.filter(
            user=self.request.user
        ).first()

        if instance.role == Membership.Role.OWNER:
            raise PermissionDenied("The organization owner cannot be removed.")

        if (
            current_membership.role == Membership.Role.ADMIN
            and instance.role != Membership.Role.STAFF
        ):
            raise PermissionDenied("Admins can only remove STAFF members.")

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
                organization__memberships__user=self.request.user,
                organization__memberships__role=Membership.Role.OWNER,
            )
            .select_related("organization")
            .distinct()
        )
