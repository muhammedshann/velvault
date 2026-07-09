from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import SupportThread

User = get_user_model()


class SupportTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="buyer@ex.com", password="x", is_verified=True)
        self.staff = User.objects.create_user(
            email="staff@ex.com", password="x", is_staff=True, is_verified=True
        )

    def test_user_thread_created_and_message_flow(self):
        self.client.force_authenticate(self.user)
        # First view creates the thread.
        r = self.client.get("/api/support/thread/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["messages"], [])
        # User sends a message.
        r = self.client.post("/api/support/messages/", {"body": "Where is my file?"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data["messages"]), 1)
        self.assertFalse(r.data["messages"][0]["is_from_staff"])
        # Empty message rejected.
        self.assertEqual(
            self.client.post("/api/support/messages/", {"body": "  "}, format="json").status_code, 400
        )

    def test_admin_inbox_and_reply(self):
        self.client.force_authenticate(self.user)
        self.client.post("/api/support/messages/", {"body": "Hello?"}, format="json")

        # Staff sees the thread and that it needs a reply.
        self.client.force_authenticate(self.staff)
        r = self.client.get("/api/admin/support/threads/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["needs_reply"], 1)
        thread_id = r.data["threads"][0]["id"]

        # Staff replies.
        r = self.client.post(
            f"/api/admin/support/threads/{thread_id}/reply/", {"body": "Check your library."}, format="json"
        )
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data["messages"][-1]["is_from_staff"])

        # No longer needs a reply.
        r = self.client.get("/api/admin/support/threads/")
        self.assertEqual(r.data["needs_reply"], 0)

        # The user sees the staff reply.
        self.client.force_authenticate(self.user)
        r = self.client.get("/api/support/thread/")
        self.assertTrue(any(m["is_from_staff"] for m in r.data["messages"]))

    def test_admin_endpoints_require_staff(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.get("/api/admin/support/threads/").status_code, 403)

    def test_support_requires_login(self):
        self.assertEqual(self.client.get("/api/support/thread/").status_code, 401)
