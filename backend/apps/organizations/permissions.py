from rest_framework.permissions import BasePermission

from .models import Membership


class OrganizationPermission(BasePermission):
    allowed_roles = []

    def get_organization_id(self, request, view, obj=None):
        if obj is not None:
            if isinstance(obj, Membership):
                return obj.organization_id

            if hasattr(obj, "organization_id"):
                return obj.organization_id

            if hasattr(obj, "pk"):
                return obj.pk

        return (
            view.kwargs.get("pk")
            or request.data.get("organization")
            or request.query_params.get("organization")
        )

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        organization_id = request.data.get("organization") or request.query_params.get(
            "organization"
        )

        # Object-level permissions will check detail endpoints.
        if organization_id is None:
            return True

        return Membership.objects.filter(
            user=request.user,
            organization_id=organization_id,
            role__in=self.allowed_roles,
        ).exists()

    def has_object_permission(self, request, view, obj):
        organization_id = self.get_organization_id(
            request,
            view,
            obj,
        )

        return Membership.objects.filter(
            user=request.user,
            organization_id=organization_id,
            role__in=self.allowed_roles,
        ).exists()


class IsOrganizationMember(OrganizationPermission):
    allowed_roles = [
        Membership.Role.OWNER,
        Membership.Role.ADMIN,
        Membership.Role.STAFF,
    ]


class IsOrganizationAdmin(OrganizationPermission):
    allowed_roles = [
        Membership.Role.OWNER,
        Membership.Role.ADMIN,
    ]


class IsOrganizationOwner(OrganizationPermission):
    allowed_roles = [
        Membership.Role.OWNER,
    ]
