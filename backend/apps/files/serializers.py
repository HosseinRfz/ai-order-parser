import os

from rest_framework import serializers

from apps.organizations.models import Organization
from apps.organizations.scoping import organizations_for_user


class OrderAttachmentUploadSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.none()
    )
    file = serializers.FileField()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and getattr(request.user, "is_authenticated", False):
            self.fields["organization"].queryset = organizations_for_user(request.user)

    def validate_file(self, file):
        allowed_extensions = [
            ".jpg",
            ".jpeg",
            ".png",
            ".tif",
            ".tiff",
            ".bmp",
            ".pdf",
            ".csv",
        ]

        extension = os.path.splitext(file.name)[1].lower()

        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Only JPG, JPEG, PNG, TIFF, BMP, PDF, and CSV files are allowed."
            )

        if file.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("Maximum file size is 10 MB.")

        return file
