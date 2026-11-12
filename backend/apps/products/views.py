from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Product
from .serializers import ProductSerializer

from apps.organizations.permissions import (
    IsOrganizationMember,
    IsOrganizationAdmin,
)


class ProductListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductSerializer

    def get_permissions(self):
        if self.request.method == "POST":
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

    def get_queryset(self):
        return Product.objects.filter(
            organization__memberships__user=self.request.user
        ).distinct()


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProductSerializer

    def get_queryset(self):
        return Product.objects.filter(
            organization__memberships__user=self.request.user
        ).distinct()

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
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
