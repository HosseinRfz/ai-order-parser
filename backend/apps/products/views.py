from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from .models import Product
from .serializers import ProductSerializer

from apps.organizations.permissions import (
    IsOrganizationMember,
    IsOrganizationAdmin,
)
from apps.organizations.scoping import organizations_for_user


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
        qs = Product.objects.filter(
            organization__in=organizations_for_user(self.request.user),
        ).distinct()

        organization_id = self.request.query_params.get("organization")
        if organization_id:
            qs = qs.filter(organization_id=organization_id)

        return qs

    def list(self, request, *args, **kwargs):
        if not request.query_params.get("organization"):
            raise ValidationError(
                {"organization": "This query parameter is required."}
            )
        return super().list(request, *args, **kwargs)


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProductSerializer

    def get_queryset(self):
        return Product.objects.filter(
            organization__in=organizations_for_user(self.request.user),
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
