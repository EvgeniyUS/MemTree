from django.contrib.auth import get_user_model
from django.contrib.auth import password_validation
from rest_framework import serializers

User = get_user_model()


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(
        regex=r"^[\w.@+-]+$",
        max_length=150,
        min_length=1,
        error_messages={"invalid": "Enter a valid username."},
    )
    password1 = serializers.CharField(trim_whitespace=False)
    password2 = serializers.CharField(trim_whitespace=False)

    def validate_username(self, value):
        value = value.strip()
        if value and User._default_manager.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "A user with that username already exists."
            )
        return value

    def validate(self, attrs):
        if attrs["password1"] != attrs["password2"]:
            raise serializers.ValidationError(
                {"password2": ["The two password fields didn't match."]}
            )
        try:
            password_validation.validate_password(attrs["password1"])
        except password_validation.ValidationError as exc:
            raise serializers.ValidationError({"password2": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            password=validated_data["password1"],
        )


class PasswordChangeSerializer(serializers.Serializer):
    old_password = serializers.CharField(trim_whitespace=False)
    new_password1 = serializers.CharField(trim_whitespace=False)
    new_password2 = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        errors = {}
        if not user.check_password(attrs.get("old_password", "")):
            errors["old_password"] = ["Old password is wrong."]
        if attrs["new_password1"] != attrs["new_password2"]:
            errors["new_password2"] = ["The two password fields didn't match."]
        elif "old_password" not in errors:
            try:
                password_validation.validate_password(attrs["new_password1"], user)
            except password_validation.ValidationError as exc:
                errors["new_password1"] = list(exc.messages)
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def save(self):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password1"])
        user.save()
        return user


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(default="", trim_whitespace=False)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs.get("password", "")):
            raise serializers.ValidationError({"password": ["Wrong password."]})
        return attrs
