from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

Portal = Literal["client", "admin", "superadmin"]
MembershipRole = Literal["CLIENT", "ADMIN"]
AccountStatus = Literal["active", "disabled"]


class OrganizationGrant(BaseModel):
    id: UUID
    name: str
    slug: str
    role: MembershipRole


class Profile(BaseModel):
    id: UUID
    email: str
    display_name: str
    role: Literal["CLIENT", "SUPERADMIN"]
    expires_at: datetime
    permissions: list[str]
    portals: list[Portal]
    organizations: list[OrganizationGrant]


class MembershipUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: MembershipRole
    status: AccountStatus


class AccountUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: AccountStatus
