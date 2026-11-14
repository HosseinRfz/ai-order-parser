from django.contrib.auth.models import User
from rest_framework import serializers

from apps.organizations.models import Membership


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
        ]

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
        ]
        read_only_fields = fields


class UserUpdateSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    current_password = serializers.CharField(required=False, write_only=True, allow_blank=True)
    new_password = serializers.CharField(
        required=False,
        write_only=True,
        allow_blank=True,
        min_length=8,
    )

    def validate(self, attrs):
        user = self.context["request"].user
        new_password = attrs.get("new_password") or ""
        current_password = attrs.get("current_password") or ""

        if new_password:
            if not current_password:
                raise serializers.ValidationError(
                    {"current_password": "Current password is required to set a new password."}
                )
            if not user.check_password(current_password):
                raise serializers.ValidationError(
                    {"current_password": "Current password is incorrect."}
                )

        email = attrs.get("email")
        if email is not None and email:
            conflict = (
                User.objects.filter(email__iexact=email)
                .exclude(pk=user.pk)
                .exists()
            )
            if conflict:
                raise serializers.ValidationError(
                    {"email": "This email is already in use."}
                )

        return attrs

    def update(self, instance, validated_data):
        for field in ("email", "first_name", "last_name"):
            if field in validated_data:
                setattr(instance, field, validated_data[field])

        new_password = validated_data.get("new_password") or ""
        if new_password:
            instance.set_password(new_password)

        instance.save()
        return instance


class AccountDeleteSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Password is incorrect.")
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        sole_owner_names = []
        owner_memberships = Membership.objects.filter(
            user=user,
            role=Membership.Role.OWNER,
        ).select_related("organization")

        for membership in owner_memberships:
            owners = Membership.objects.filter(
                organization_id=membership.organization_id,
                role=Membership.Role.OWNER,
            ).count()
            if owners == 1:
                sole_owner_names.append(membership.organization.name)

        if sole_owner_names:
            names = ", ".join(sole_owner_names)
            raise serializers.ValidationError(
                "You are the only owner of these stores. "
                f"Delete or transfer ownership first: {names}."
            )

        return attrs
