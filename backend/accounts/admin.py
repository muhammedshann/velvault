"""Makes accounts manageable inside the Django admin control panel."""
from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import ReadOnlyPasswordHashField

from .models import EmailCode, User


class UserCreationForm(forms.ModelForm):
    """Add-a-user form in the admin: takes a password twice and hashes it."""

    password1 = forms.CharField(label="Password", widget=forms.PasswordInput)
    password2 = forms.CharField(label="Confirm password", widget=forms.PasswordInput)

    class Meta:
        model = User
        fields = ["email", "full_name"]

    def clean_password2(self):
        p1 = self.cleaned_data.get("password1")
        p2 = self.cleaned_data.get("password2")
        if p1 and p2 and p1 != p2:
            raise forms.ValidationError("The two passwords don't match.")
        return p2

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data["password1"])
        if commit:
            user.save()
        return user


class UserChangeForm(forms.ModelForm):
    """Edit-a-user form: shows the password as a safe read-only hash."""

    password = ReadOnlyPasswordHashField(
        label="Password",
        help_text="Passwords are stored hashed. Use the admin's password-change form to reset.",
    )

    class Meta:
        model = User
        fields = "__all__"


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    add_form = UserCreationForm
    form = UserChangeForm
    model = User

    list_display = ["email", "full_name", "is_verified", "is_seller", "is_staff", "date_joined"]
    list_filter = ["is_verified", "is_seller", "is_staff", "is_superuser", "is_active"]
    search_fields = ["email", "full_name"]
    ordering = ["-date_joined"]
    filter_horizontal = ["groups", "user_permissions"]
    readonly_fields = ["last_login", "date_joined"]

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profile", {"fields": ("full_name",)}),
        ("Status", {"fields": ("is_active", "is_verified", "is_seller")}),
        ("Permissions", {"fields": ("is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "full_name", "password1", "password2")}),
    )


@admin.register(EmailCode)
class EmailCodeAdmin(admin.ModelAdmin):
    """Read-only view of issued codes (for support/debugging). Codes are stored hashed."""

    list_display = ["user", "purpose", "created_at", "expires_at", "used_at", "attempts"]
    list_filter = ["purpose"]
    search_fields = ["user__email"]
    readonly_fields = [f.name for f in EmailCode._meta.fields]

    def has_add_permission(self, request):
        return False
