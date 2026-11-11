from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Organization, Membership
from .serializers import OrganizationSerializer, MembershipSerializer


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
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user=self.request.user,
            memberships__role__in=[
                Membership.Role.OWNER,
                Membership.Role.ADMIN,
            ],
        ).distinct()


class MembershipListView(generics.ListAPIView):
    serializer_class = MembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Membership.objects.filter(
            user=self.request.user
        ).select_related("organization")