import asyncio
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from memtree.ws_groups import user_group_name

LOG = logging.getLogger("django")

AUTH_TIMEOUT = 5


class Consumer(AsyncJsonWebsocketConsumer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.user = None
        self.group_name = None
        self.auth_timeout_task = None

    async def connect(self):
        await self.accept()
        if not isinstance(self.scope["user"], AnonymousUser):
            await self._authenticate(self.scope["user"])
            return
        self.auth_timeout_task = asyncio.create_task(self._auth_timeout())

    async def disconnect(self, code):
        if self.auth_timeout_task is not None:
            self.auth_timeout_task.cancel()
            self.auth_timeout_task = None
        await self._leave_group()

    async def _auth_timeout(self):
        try:
            await asyncio.sleep(AUTH_TIMEOUT)
        except asyncio.CancelledError:
            return
        if self.user is None:
            await self.send_json({"error": "401 Unauthorized"})
            await self.close()
            LOG.info(
                "WebSocket closed: no authentication within %s seconds", AUTH_TIMEOUT
            )

    async def _authenticate(self, user):
        self.user = user
        self.group_name = user_group_name(user.id)
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        if self.auth_timeout_task is not None:
            self.auth_timeout_task.cancel()
            self.auth_timeout_task = None
        await self.send_json({"type": "auth", "ok": True})

    async def _leave_group(self):
        if self.group_name is not None:
            await self.channel_layer.group_discard(self.group_name, self.channel_name)
            self.group_name = None
        self.user = None

    @database_sync_to_async
    def _user_by_token(self, token):
        try:
            access = AccessToken(token)
        except TokenError:
            return None
        return get_user_model().objects.filter(id=access["user_id"]).first()

    async def receive_json(self, content, **kwargs):
        if self.user is not None:
            return
        if (
            not isinstance(content, dict)
            or content.get("type") != "auth"
            or not content.get("token")
        ):
            await self.send_json({"error": "401 Unauthorized"})
            await self.close()
            return
        user = await self._user_by_token(content["token"])
        if user is None:
            await self.send_json({"error": "401 Unauthorized"})
            await self.close()
            return
        await self._authenticate(user)

    async def notify(self, event):
        await self.send_json(event["data"])
