from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated

from .models import Order
from .serializers import OrderSerializer
from apps.organizations.permissions import IsOrganizationMember
from apps.organizations.permissions import IsOrganizationAdmin
from apps.organizations.scoping import organizations_for_user


class OrderListCreateView(generics.ListCreateAPIView):
    serializer_class = OrderSerializer

    permission_classes = [
        IsAuthenticated,
        IsOrganizationMember,
    ]

    def get_queryset(self):
        qs = (
            Order.objects.filter(
                organization__in=organizations_for_user(self.request.user),
            )
            .select_related("created_by")
            .prefetch_related("items")
            .distinct()
        )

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


class OrderDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated, IsOrganizationMember]
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return (
            Order.objects.filter(
                organization__in=organizations_for_user(self.request.user),
            )
            .select_related("created_by")
            .prefetch_related("items")
            .distinct()
        )

    def perform_update(self, serializer):
        if serializer.instance.status != Order.Status.DRAFT:
            raise ValidationError("Only draft orders can be edited.")

        serializer.save()


class OrderConfirmView(APIView):
    permission_classes = [IsAuthenticated, IsOrganizationAdmin]

    def post(self, request, pk):
        order = generics.get_object_or_404(
            Order.objects.filter(
                organization__in=organizations_for_user(request.user),
            ).distinct(),
            pk=pk,
        )

        self.check_object_permissions(request, order)

        if order.status != Order.Status.DRAFT:
            raise ValidationError("Only draft orders can be confirmed.")

        order.status = Order.Status.CONFIRMED
        order.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "message": "Order confirmed successfully.",
                "order_id": order.id,
                "status": order.status,
            }
        )
