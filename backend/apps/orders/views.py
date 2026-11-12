from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Order
from .serializers import OrderSerializer
from apps.organizations.permissions import IsOrganizationMember


class OrderListCreateView(generics.ListCreateAPIView):
    serializer_class = OrderSerializer

    permission_classes = [
        IsAuthenticated,
        IsOrganizationMember,
    ]

    def get_queryset(self):
        return Order.objects.filter(
            organization__memberships__user=self.request.user
        ).distinct()


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer

    permission_classes = [
        IsAuthenticated,
        IsOrganizationMember,
    ]

    def get_queryset(self):
        return Order.objects.filter(
            organization__memberships__user=self.request.user
        ).distinct()
