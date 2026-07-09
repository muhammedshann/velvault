from rest_framework import serializers

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    """A review as shown publicly on the product page."""

    reviewer_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ["id", "rating", "body", "reviewer_name", "created_at", "updated_at"]
        read_only_fields = fields

    def get_reviewer_name(self, obj):
        return obj.user.full_name or obj.user.email.split("@")[0]


class ReviewWriteSerializer(serializers.ModelSerializer):
    """What a buyer submits: just a star rating + an optional comment."""

    class Meta:
        model = Review
        fields = ["rating", "body"]

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5 stars.")
        return value
