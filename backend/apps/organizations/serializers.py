from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Organization, Membership
from .scoping import admin_organizations_for_user

User = get_user_model()


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "email",
            "phone",
            "website",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def to_internal_value(self, data):
        if hasattr(data, "copy"):
            data = data.copy()
            website = data.get("website")
            if isinstance(website, str):
                website = website.strip()
                if website and "://" not in website:
                    website = f"https://{website}"
                data["website"] = website
        return super().to_internal_value(data)


class MembershipSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(
        source="organization.name",
        read_only=True,
    )
    user = serializers.IntegerField(source="user_id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)

    class Meta:
        model = Membership
        fields = [
            "id",
            "user",
            "username",
            "email",
            "first_name",
            "last_name",
            "organization",
            "organization_name",
            "role",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "created_at",
        ]


class MembershipCreateSerializer(serializers.ModelSerializer):
    username = serializers.CharField(write_only=True)

    class Meta:
        model = Membership
        fields = [
            "id",
            "username",
            "user",
            "organization",
            "role",
            "created_at",
        ]
        read_only_fields = ["id", "user", "created_at"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request and getattr(request.user, "is_authenticated", False):
            self.fields["organization"].queryset = admin_organizations_for_user(
                request.user
            )

    def validate(self, attrs):
        request = self.context["request"]
        organization = attrs["organization"]
        role = attrs.get("role", Membership.Role.STAFF)
        username = attrs.pop("username").strip()

        membership = organization.memberships.filter(user=request.user).first()

        if not membership or membership.role not in [
            Membership.Role.OWNER,
            Membership.Role.ADMIN,
        ]:
            raise serializers.ValidationError(
                "You do not have permission to manage this store."
            )

        if role == Membership.Role.OWNER:
            raise serializers.ValidationError(
                "The OWNER role cannot be assigned through this endpoint."
            )

        if membership.role == Membership.Role.ADMIN and role != Membership.Role.STAFF:
            raise serializers.ValidationError("Admins can only add STAFF members.")

        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            raise serializers.ValidationError(
                {"username": "No registered user found with this username."}
            )

        if organization.memberships.filter(user=user).exists():
            raise serializers.ValidationError(
                "This user is already a member of this store."
            )

        attrs["user"] = user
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
        request = self.context["request"]
        instance = self.instance
        organization = instance.organization

        if instance.role != Membership.Role.OWNER:
            return attrs

        # Only the founding owner may change another owner's role.
        if organization.created_by_id != request.user.id:
            raise serializers.ValidationError(
                "Only the store creator can change an owner's role."
            )

        if instance.user_id == request.user.id:
            raise serializers.ValidationError(
                "You cannot change your own owner role."
            )

        return attrs
