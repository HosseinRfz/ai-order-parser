from django.urls import path

from .views import OrderFileUploadView

urlpatterns = [
    path(
        "upload/",
        OrderFileUploadView.as_view(),
        name="order-file-upload",
    ),
]
