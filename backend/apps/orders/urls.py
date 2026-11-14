from django.urls import path

from .views import (
    OrderListCreateView,
    OrderDetailView,
    OrderConfirmView,
)

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order-list-create"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path(
        "<int:pk>/confirm/",
        OrderConfirmView.as_view(),
        name="order-confirm",
    ),
]
