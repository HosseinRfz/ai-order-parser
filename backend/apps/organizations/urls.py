from django.urls import path

from .views import (
    OrganizationListCreateView,
    OrganizationDetailView,
    MembershipListView,
    MembershipCreateView,
    MembershipDeleteView,
    MembershipUpdateView,
)

urlpatterns = [
    path("", OrganizationListCreateView.as_view(), name="organization-list"),
    path("<int:pk>/", OrganizationDetailView.as_view(), name="organization-detail"),
    path("memberships/", MembershipListView.as_view(), name="membership-list"),
    path("memberships/add/", MembershipCreateView.as_view(), name="membership-add"),
    path(
        "memberships/<int:pk>/remove/",
        MembershipDeleteView.as_view(),
        name="membership-remove",
    ),
    path(
        "memberships/<int:pk>/update-role/",
        MembershipUpdateView.as_view(),
        name="membership-update-role",
    ),
]
