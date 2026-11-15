"""Parse order registration datetimes from CSV cells and AI extraction."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from django.utils import timezone

TEHRAN = ZoneInfo("Asia/Tehran")

_FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")

_DATE_COLUMN_ALIASES = (
    "created_at",
    "order_date",
    "registration_date",
    "order_created_at",
    "registered_at",
)

_DATE_ONLY = re.compile(
    r"^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$"
)
_DATE_TIME = re.compile(
    r"^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$"
)


def normalize_digits(value: str) -> str:
    return value.translate(_FA_DIGITS)


def jalali_to_gregorian(jy: int, jm: int, jd: int) -> date:
    """Convert Jalali (Persian) calendar date to Gregorian date."""
    if not (1 <= jm <= 12 and 1 <= jd <= 31):
        raise ValueError("Invalid Jalali date.")

    jy -= 979
    jm -= 1
    jd -= 1
    j_day_no = 365 * jy + (jy // 33) * 8 + ((jy % 33) + 3) // 4
    for i in range(jm):
        j_day_no += 31 if i < 6 else 30
    j_day_no += jd

    g_day_no = j_day_no + 79
    gy = 1600 + 400 * (g_day_no // 146097)
    g_day_no %= 146097

    leap = True
    if g_day_no >= 36525:
        g_day_no -= 1
        gy += 100 * (g_day_no // 36524)
        g_day_no %= 36524
        if g_day_no >= 365:
            g_day_no += 1
        else:
            leap = False

    gy += 4 * (g_day_no // 1461)
    g_day_no %= 1461

    if g_day_no >= 366:
        leap = False
        g_day_no -= 1
        gy += g_day_no // 365
        g_day_no %= 365

    gd = g_day_no + 1
    month_days = [
        0,
        31,
        29 if leap else 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ]
    gm = 1
    while gm <= 12 and gd > month_days[gm]:
        gd -= month_days[gm]
        gm += 1

    return date(gy, gm, gd)


def _is_jalali_year(year: int) -> bool:
    return 1200 <= year <= 1500


def _aware_from_parts(
    year: int,
    month: int,
    day: int,
    hour: int = 0,
    minute: int = 0,
    second: int = 0,
) -> datetime:
    if _is_jalali_year(year):
        g = jalali_to_gregorian(year, month, day)
        year, month, day = g.year, g.month, g.day
    naive = datetime(year, month, day, hour, minute, second)
    return timezone.make_aware(naive, TEHRAN)


def parse_registration_datetime(value) -> datetime | None:
    """
    Parse a registration datetime from CSV/AI values.

    Supports ISO-8601, common Gregorian separators, Jalali years (1200–1500),
    and Persian/Arabic digits. Date-only values use 00:00 Asia/Tehran.
    Returns None for empty input.
    """
    if value is None:
        return None

    if isinstance(value, datetime):
        if timezone.is_naive(value):
            return timezone.make_aware(value, TEHRAN)
        return value

    if isinstance(value, date) and not isinstance(value, datetime):
        return timezone.make_aware(datetime.combine(value, time.min), TEHRAN)

    if isinstance(value, (int, float)):
        return None

    text = normalize_digits(str(value)).strip()
    if not text or text.lower() in {"null", "none", "-"}:
        return None

    # ISO with optional Z / offset
    iso_candidate = text.replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(iso_candidate)
        if timezone.is_naive(parsed):
            return timezone.make_aware(parsed, TEHRAN)
        return parsed
    except ValueError:
        pass

    match = _DATE_TIME.match(text)
    if match:
        year, month, day, hour, minute, second = match.groups()
        return _aware_from_parts(
            int(year),
            int(month),
            int(day),
            int(hour),
            int(minute),
            int(second or 0),
        )

    match = _DATE_ONLY.match(text)
    if match:
        year, month, day = match.groups()
        return _aware_from_parts(int(year), int(month), int(day))

    raise ValueError(f"Unrecognized registration date: {value!r}")


def registration_datetime_from_mapping(data: dict) -> datetime | None:
    """Read the first known date alias from a dict-like row or payload."""
    if not isinstance(data, dict):
        return None

    for key in _DATE_COLUMN_ALIASES:
        if key not in data:
            continue
        raw = data.get(key)
        if raw is None or (isinstance(raw, str) and not raw.strip()):
            continue
        return parse_registration_datetime(raw)

    return None
