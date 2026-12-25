
"""Pure scheduling logic: intersect candidate and interviewer availability,
avoid conflicts, and find interview slots within common free time.
"""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

Interval = tuple[datetime, datetime]

GRID = timedelta(minutes=30)


def merge(intervals: list[Interval]) -> list[Interval]:
    out: list[Interval] = []

    for s, e in sorted(intervals):
        if out and s <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], e))
        else:
            out.append((s, e))

    return out


def subtract(
    base: list[Interval],
    blocks: list[Interval]
) -> list[Interval]:

    result = []

    for s, e in base:
        cur = s

        for bs, be in merge(blocks):
            if be <= cur or bs >= e:
                continue

            if bs > cur:
                result.append((cur, bs))

            cur = max(cur, be)

        if cur < e:
            result.append((cur, e))

    return result


def intersect(
    a: list[Interval],
    b: list[Interval]
) -> list[Interval]:

    out = []

    for s1, e1 in a:
        for s2, e2 in b:
            s = max(s1, s2)
            e = min(e1, e2)

            if s < e:
                out.append((s, e))

    return merge(out)


def covers(
    windows: list[Interval],
    start: datetime,
    end: datetime
) -> bool:

    return any(
        s <= start and end <= e
        for s, e in merge(windows)
    )


def overlaps(
    blocks: list[Interval],
    start: datetime,
    end: datetime
) -> bool:

    return any(
        s < end and start < e
        for s, e in blocks
    )


def _next_grid(dt: datetime) -> datetime:
    dt = dt.replace(second=0, microsecond=0)

    remainder = dt.minute % 30

    if remainder == 0:
        return dt

    return dt + timedelta(minutes=30 - remainder)


def find_slots(
    *,
    candidate: list[Interval],
    interviewer_free: list[Interval],
    blocked: list[Interval],
    duration_minutes: int,
    tz: str,
    now: datetime | None = None,
    business_days: int = 10,
    max_slots: int = 3,
    min_lead_hours: int = 24
) -> list[Interval]:

    now = now or datetime.now(timezone.utc)
    zone = ZoneInfo(tz)

    earliest = now + timedelta(hours=min_lead_hours)

    # Calculate the search horizon using business days.
    # Weekends are still allowed for actual interviews.
    horizon = now
    days = 0

    while days < business_days:
        horizon += timedelta(days=1)

        if horizon.astimezone(zone).weekday() < 5:
            days += 1

    # Find time intervals when BOTH are available.
    interviewer_available = subtract(
        merge(interviewer_free),
        blocked
    )

    common = intersect(
        interviewer_available,
        merge(candidate)
    )

    duration = timedelta(minutes=duration_minutes)

    options: list[Interval] = []

    for start, end in common:

        cur = _next_grid(max(start, earliest))

        while cur + duration <= min(end, horizon):

            interview_end = cur + duration

            # Only require the complete interview to fit
            # inside both availability windows.
            options.append((cur, interview_end))

            cur += GRID

    options.sort()

    picked: list[Interval] = []
    used_days = set()

    # First, select the earliest slot on different dates.
    for slot in options:

        day = slot[0].astimezone(zone).date()

        if day not in used_days and len(picked) < max_slots:
            picked.append(slot)
            used_days.add(day)

    # Fill any remaining slots without overlapping.
    for slot in options:

        if len(picked) >= max_slots:
            break

        if slot not in picked and not overlaps(picked, *slot):
            picked.append(slot)

    return sorted(picked)
