from rest_framework import serializers
from .models import Organization, Membership


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "email",
            "phone",
            "website",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class MembershipSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(
        source="organization.name",
        read_only=True,
    )

    class Meta:
        model = Membership
        fields = [
            "id",
            "organization",
            "organization_name",
            "role",
            "created_at",
        ]
        read_only_fields = ["id", "role", "created_at"]


class MembershipCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Membership
        fields = [
            "id",
            "user",
            "organization",
            "role",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        request = self.context["request"]
        organization = attrs["organization"]
        role = attrs.get("role", Membership.Role.STAFF)

        membership = organization.memberships.filter(user=request.user).first()

        if not membership or membership.role not in [
            Membership.Role.OWNER,
            Membership.Role.ADMIN,
        ]:
            raise serializers.ValidationError(
                "You do not have permission to manage this organization."
            )

        if role == Membership.Role.OWNER:
            raise serializers.ValidationError(
                "The OWNER role cannot be assigned through this endpoint."
            )

        if membership.role == Membership.Role.ADMIN and role != Membership.Role.STAFF:
            raise serializers.ValidationError("Admins can only add STAFF members.")

        if organization.memberships.filter(user=attrs["user"]).exists():
            raise serializers.ValidationError(
                "This user is already a member of this organization."
            )

        return attrs


class MembershipUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Membership
        fields = ["role"]

    def validate_role(self, value):
        if value == Membership.Role.OWNER:
            raise serializers.ValidationError(
                "The OWNER role cannot be assigned through this endpoint."
            )

        return value

    def validate(self, attrs):
        if self.instance.role == Membership.Role.OWNER:
            raise serializers.ValidationError(
                "The organization owner's role cannot be changed."
            )

        return attrs
