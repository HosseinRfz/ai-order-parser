import os

from rest_framework import serializers

from apps.organizations.models import Organization


class OrderAttachmentUploadSerializer(serializers.Serializer):
    organization = serializers.PrimaryKeyRelatedField(
        queryset=Organization.objects.all()
    )

    file = serializers.FileField()

    def validate_organization(self, organization):
        user = self.context["request"].user

        if not organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "You are not a member of this organization."
            )

        return organization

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
