from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.identity import OAuthAccount, User
from app.security.google_oidc import GoogleIdentity


class LoginRejected(Exception):
    pass


def resolve_google_account(db: Session, identity: GoogleIdentity) -> User:
    account = db.scalar(select(User).join(OAuthAccount).where(
        OAuthAccount.provider == "google", OAuthAccount.provider_subject == identity.subject
    ).with_for_update(of=User))
    email_owner_id = db.scalar(select(User.id).where(User.email == identity.email))
    if account is None:
        if email_owner_id:
            raise LoginRejected("identity_collision")
        account = User(email=identity.email, display_name=identity.name)
        db.add(account)
        db.flush()
        db.add(OAuthAccount(provider="google", provider_subject=identity.subject, user_id=account.id))
    elif account.status != "active":
        raise LoginRejected("account_disabled")
    elif email_owner_id and email_owner_id != account.id:
        raise LoginRejected("identity_collision")
    else:
        account.email = identity.email
        account.display_name = identity.name
    return account
