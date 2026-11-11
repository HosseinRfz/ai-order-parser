from django.urls import path

from .views import (
    OrganizationListCreateView,
    OrganizationDetailView,
    MembershipListView,
)

urlpatterns = [
    path("", OrganizationListCreateView.as_view(), name="organization-list"),
    path("<int:pk>/", OrganizationDetailView.as_view(), name="organization-detail"),
    path("memberships/", MembershipListView.as_view(), name="membership-list"),
]