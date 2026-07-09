"""Support chat API: the buyer's own thread + the staff inbox."""
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SupportMessage, SupportThread
from .serializers import AdminThreadListSerializer, SupportThreadSerializer

MAX_LEN = 5000


def _get_or_create_thread(user):
    thread = SupportThread.objects.filter(user=user).order_by("-updated_at").first()
    return thread or SupportThread.objects.create(user=user)


class MyThreadView(APIView):
    """The logged-in user's support conversation (created on first view)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        thread = _get_or_create_thread(request.user)
        return Response(SupportThreadSerializer(thread).data)


class MyMessageView(APIView):
    """The user sends a message to support."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        body = (request.data.get("body") or "").strip()
        if not body:
            return Response({"detail": "Message can't be empty."}, status=400)
        thread = _get_or_create_thread(request.user)
        if thread.status == SupportThread.STATUS_CLOSED:
            thread.status = SupportThread.STATUS_OPEN
        thread.save()  # bumps updated_at
        SupportMessage.objects.create(thread=thread, is_from_staff=False, body=body[:MAX_LEN])
        return Response(SupportThreadSerializer(thread).data, status=201)


class AdminThreadListView(APIView):
    """Staff inbox: every support conversation, newest activity first."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        threads = SupportThread.objects.select_related("user").prefetch_related("messages")
        data = AdminThreadListSerializer(threads, many=True).data
        return Response(
            {
                "threads": data,
                "needs_reply": sum(1 for t in data if t["needs_reply"]),
            }
        )


class AdminThreadDetailView(APIView):
    """Staff: one conversation with all its messages."""

    permission_classes = [IsAdminUser]

    def get(self, request, thread_id):
        thread = get_object_or_404(SupportThread, id=thread_id)
        return Response(SupportThreadSerializer(thread).data)


class AdminReplyView(APIView):
    """Staff replies to a conversation."""

    permission_classes = [IsAdminUser]

    def post(self, request, thread_id):
        body = (request.data.get("body") or "").strip()
        if not body:
            return Response({"detail": "Reply can't be empty."}, status=400)
        thread = get_object_or_404(SupportThread, id=thread_id)
        SupportMessage.objects.create(thread=thread, is_from_staff=True, body=body[:MAX_LEN])
        thread.save()
        return Response(SupportThreadSerializer(thread).data, status=201)
