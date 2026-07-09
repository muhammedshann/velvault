from rest_framework import serializers

from .models import SupportMessage, SupportThread


class SupportMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportMessage
        fields = ["id", "is_from_staff", "body", "created_at"]
        read_only_fields = fields


class SupportThreadSerializer(serializers.ModelSerializer):
    messages = SupportMessageSerializer(many=True, read_only=True)

    class Meta:
        model = SupportThread
        fields = ["id", "status", "created_at", "updated_at", "messages"]
        read_only_fields = fields


class AdminThreadListSerializer(serializers.ModelSerializer):
    """Row in the admin support inbox."""

    user_email = serializers.CharField(source="user.email", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    last_message = serializers.SerializerMethodField()
    last_at = serializers.SerializerMethodField()
    needs_reply = serializers.SerializerMethodField()
    message_count = serializers.SerializerMethodField()

    class Meta:
        model = SupportThread
        fields = [
            "id",
            "user_email",
            "user_name",
            "status",
            "last_message",
            "last_at",
            "needs_reply",
            "message_count",
        ]
        read_only_fields = fields

    def _last(self, obj):
        return obj.messages.last()  # ordered by created_at → newest

    def get_last_message(self, obj):
        m = self._last(obj)
        return (m.body[:90] if m else "")

    def get_last_at(self, obj):
        m = self._last(obj)
        return (m.created_at if m else obj.updated_at)

    def get_needs_reply(self, obj):
        m = self._last(obj)
        return bool(m and not m.is_from_staff)

    def get_message_count(self, obj):
        return obj.messages.count()
