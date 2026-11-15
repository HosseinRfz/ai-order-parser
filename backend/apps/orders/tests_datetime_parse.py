from datetime import datetime
from zoneinfo import ZoneInfo

from django.test import SimpleTestCase
from django.utils import timezone

from apps.orders.datetime_parse import (
    jalali_to_gregorian,
    parse_registration_datetime,
    registration_datetime_from_mapping,
)


class RegistrationDatetimeParseTests(SimpleTestCase):
    def test_iso_with_offset(self):
        dt = parse_registration_datetime("2024-03-15T10:30:00+03:30")
        self.assertEqual(dt.year, 2024)
        self.assertEqual(dt.month, 3)
        self.assertEqual(dt.day, 15)
        self.assertEqual(dt.hour, 10)
        self.assertEqual(dt.minute, 30)

    def test_persian_digits_gregorian_date(self):
        dt = parse_registration_datetime("۲۰۲۴/۰۳/۱۵")
        self.assertEqual(dt.astimezone(ZoneInfo("Asia/Tehran")).date().isoformat(), "2024-03-15")

    def test_jalali_date_converts_to_gregorian(self):
        g = jalali_to_gregorian(1403, 1, 1)
        self.assertEqual(g.isoformat(), "2024-03-20")
        dt = parse_registration_datetime("1403/01/01")
        self.assertEqual(dt.astimezone(ZoneInfo("Asia/Tehran")).date(), g)

    def test_empty_returns_none(self):
        self.assertIsNone(parse_registration_datetime(""))
        self.assertIsNone(parse_registration_datetime(None))
        self.assertIsNone(registration_datetime_from_mapping({}))

    def test_mapping_aliases(self):
        dt = registration_datetime_from_mapping({"order_date": "2024-06-01"})
        self.assertIsInstance(dt, datetime)
        self.assertTrue(timezone.is_aware(dt))

    def test_unrecognized_raises(self):
        with self.assertRaises(ValueError):
            parse_registration_datetime("not-a-date")
