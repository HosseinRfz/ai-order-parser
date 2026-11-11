
from django.urls import path

from .views import OrderExtractionView


urlpatterns = [
    path(
        "extract/",
        OrderExtractionView.as_view(),
        name="order-extract",
    ),
]
