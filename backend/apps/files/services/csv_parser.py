import csv
import io

from decimal import Decimal, InvalidOperation

from apps.orders.datetime_parse import registration_datetime_from_mapping

REQUIRED_COLUMNS = [
    "order_number",
    "buyer_first_name",
    "buyer_last_name",
    "buyer_phone",
    "product_name",
    "quantity",
    "unit_price",
]


def parse_orders_csv(file):
    if hasattr(file, "seek"):
        try:
            file.seek(0)
        except (OSError, ValueError):
            pass

    content = file.read()
    if isinstance(content, str):
        content = content.encode("utf-8")

    if not content or not content.strip():
        raise ValueError("CSV file is empty.")

    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValueError("CSV file must use UTF-8 encoding.")

    # Drop leading/trailing blank lines so a starting newline does not
    # make DictReader treat the header row as empty.
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines:
        raise ValueError("CSV file is empty.")

    reader = csv.DictReader(io.StringIO("\n".join(lines)))

    if not reader.fieldnames:
        raise ValueError("CSV file is empty.")

    reader.fieldnames = [(name or "").strip() for name in reader.fieldnames]

    missing_columns = [
        column for column in REQUIRED_COLUMNS if column not in reader.fieldnames
    ]

    if missing_columns:
        raise ValueError(f"Missing CSV columns: {', '.join(missing_columns)}")

    orders = {}

    for row_number, row in enumerate(reader, start=2):
        order_number = (row.get("order_number") or "").strip()
        product_name = (row.get("product_name") or "").strip()

        if not order_number or not product_name:
            raise ValueError(
                f"Missing order number or product name at row {row_number}."
            )

        try:
            quantity = int(row["quantity"])
            if quantity < 1:
                raise ValueError
        except (ValueError, TypeError):
            raise ValueError(f"Invalid quantity at row {row_number}.")

        price_value = (row.get("unit_price") or "").strip()

        try:
            unit_price = Decimal(price_value) if price_value else None

            if unit_price is not None:
                if not unit_price.is_finite() or unit_price < 0:
                    raise ValueError

        except (InvalidOperation, ValueError):
            raise ValueError(f"Invalid unit price at row {row_number}.")

        if order_number not in orders:
            try:
                created_at = registration_datetime_from_mapping(row)
            except ValueError as error:
                raise ValueError(f"{error} at row {row_number}.") from error

            orders[order_number] = {
                "buyer_first_name": (row.get("buyer_first_name") or "").strip(),
                "buyer_last_name": (row.get("buyer_last_name") or "").strip(),
                "buyer_phone": (row.get("buyer_phone") or "").strip(),
                "city": (row.get("city") or "").strip(),
                "created_at": created_at,
                "items": [],
            }

        orders[order_number]["items"].append(
            {
                "product_name": product_name,
                "quantity": quantity,
                "unit_price": unit_price,
            }
        )

    if not orders:
        raise ValueError("CSV contains no orders.")

    return orders
