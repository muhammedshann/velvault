from django.contrib import admin

from .models import SupportMessage, SupportThread


class SupportMessageInline(admin.TabularInline):
    model = SupportMessage
    extra = 0
    readonly_fields = ["is_from_staff", "body", "created_at"]


@admin.register(SupportThread)
class SupportThreadAdmin(admin.ModelAdmin):
    list_display = ["id", "user", "status", "updated_at"]
    list_filter = ["status"]
    search_fields = ["user__email"]
    inlines = [SupportMessageInline]
