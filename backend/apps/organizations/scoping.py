from .models import Membership, Organization


def organizations_for_user(user):
    return Organization.objects.filter(memberships__user=user).distinct()


def admin_organizations_for_user(user):
    return Organization.objects.filter(
        memberships__user=user,
        memberships__role__in=[
            Membership.Role.OWNER,
            Membership.Role.ADMIN,
        ],
    ).distinct()


def owned_organizations_for_user(user):
    return Organization.objects.filter(
        memberships__user=user,
        memberships__role=Membership.Role.OWNER,
    ).distinct()
