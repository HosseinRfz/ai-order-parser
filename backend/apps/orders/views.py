from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated

from .models import Order
from .serializers import OrderSerializer
from apps.organizations.permissions import IsOrganizationMember
from apps.organizations.permissions import IsOrganizationAdmin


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


class OrderDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated, IsOrganizationMember]
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        return Order.objects.filter(
            organization__memberships__user=self.request.user
        ).distinct()

    def perform_update(self, serializer):
        if serializer.instance.status != Order.Status.DRAFT:
            from rest_framework.exceptions import ValidationError

            raise ValidationError("Only draft orders can be edited.")

        serializer.save()


class OrderConfirmView(APIView):
    permission_classes = [IsAuthenticated, IsOrganizationAdmin]

    def post(self, request, pk):
        order = generics.get_object_or_404(
            Order.objects.filter(
                organization__memberships__user=request.user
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
