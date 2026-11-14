from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/organizations/", include("apps.organizations.urls")),
    path("api/v1/orders/", include("apps.orders.urls")),
    path("api/v1/ai/", include("apps.ai_engine.urls")),
    path("api/v1/products/", include("apps.products.urls")),
    path("api/v1/files/", include("apps.files.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
