"""Church calendar uses IST (UTC+5:30, no DST). Store instants as naive UTC in Mongo."""

from __future__ import annotations

from datetime import datetime, date, timezone, timedelta
from typing import Union

IST = timezone(timedelta(hours=5, minutes=30))


def ist_today() -> date:
    return datetime.now(IST).date()


def storage_calendar_date(value: Union[datetime, date, None]) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    return value


def ist_calendar_month_start_utc_naive() -> datetime:
    """First instant of the current calendar month in IST, stored as UTC-naive (for Mongo queries)."""
    ist_now = datetime.now(IST)
    start_ist = ist_now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return start_ist.astimezone(timezone.utc).replace(tzinfo=None)


def days_until_next_annual_occurrence(event_date: date, today: date) -> int:
    try:
        next_occurrence = event_date.replace(year=today.year)
    except ValueError:
        next_occurrence = date(today.year, 2, 28)
    if next_occurrence < today:
        try:
            next_occurrence = event_date.replace(year=today.year + 1)
        except ValueError:
            next_occurrence = date(today.year + 1, 2, 28)
    return (next_occurrence - today).days
