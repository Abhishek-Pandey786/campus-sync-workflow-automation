"""
Create (or promote) an administrator account.

Public registration only ever creates students, so this is how admins are made.

Environment variables:
    ADMIN_EMAIL      (required)
    ADMIN_PASSWORD   (required; never printed)
    ADMIN_USERNAME   (optional; defaults to the part of the email before "@")
    ADMIN_FULL_NAME  (optional; defaults to "Administrator")

Safe to run repeatedly: an existing user with that email is promoted/updated.

Usage (from the backend directory):  python create_admin.py
"""

import os
import sys

from pydantic import ValidationError

from core.security import get_password_hash, verify_password
from db.database import Base, SessionLocal, engine
from db.models import User, UserRole
from schemas.user import UserCreate


def fail(message: str) -> None:
    print(f"create_admin: {message}", file=sys.stderr)
    sys.exit(1)


def main() -> None:
    missing = [name for name in ("ADMIN_EMAIL", "ADMIN_PASSWORD") if not os.environ.get(name)]
    if missing:
        fail(f"missing environment variable(s): {', '.join(missing)}")

    username = os.environ.get("ADMIN_USERNAME")
    full_name = os.environ.get("ADMIN_FULL_NAME")

    # Same email and password rules as public registration
    try:
        data = UserCreate(
            email=os.environ["ADMIN_EMAIL"],
            password=os.environ["ADMIN_PASSWORD"],
            full_name=full_name or "Administrator",
            username=username or os.environ["ADMIN_EMAIL"].split("@")[0],
        )
    except ValidationError as exc:
        # Report field names and rules only, never the submitted values
        problems = "; ".join(f"{err['loc'][0]}: {err['msg']}" for err in exc.errors())
        fail(f"invalid input - {problems}")

    engine.echo = False  # DEBUG mode would log SQL parameters, including the password hash
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == data.email).first()

        # A new account needs a free username; so does an explicit rename
        if user is None or username:
            owner = db.query(User).filter(User.username == data.username).first()
            if owner is not None and (user is None or owner.id != user.id):
                fail("that username belongs to another account; set ADMIN_USERNAME")

        if user is None:
            db.add(User(
                email=data.email,
                username=data.username,
                hashed_password=get_password_hash(data.password),
                full_name=data.full_name,
                role=UserRole.ADMIN,
                is_active=True,
            ))
            result = "created"
        else:
            changes = {"role": UserRole.ADMIN, "is_active": True}
            if username:
                changes["username"] = data.username
            if full_name:
                changes["full_name"] = data.full_name
            changes = {k: v for k, v in changes.items() if getattr(user, k) != v}
            if not verify_password(data.password, user.hashed_password):
                changes["hashed_password"] = get_password_hash(data.password)
            for key, value in changes.items():
                setattr(user, key, value)
            result = "updated" if changes else "already up to date"

        db.commit()
        print(f"create_admin: {result}: {data.email}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
