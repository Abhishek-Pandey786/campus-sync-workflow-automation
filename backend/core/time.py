"""
Timezone helpers
"""

from datetime import datetime, timezone


def as_utc(dt: datetime) -> datetime:
    """
    Return dt as a timezone-aware UTC datetime.

    Naive values are treated as already being in UTC: SQLite drops tzinfo,
    while PostgreSQL returns aware values for DateTime(timezone=True).
    """
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)
