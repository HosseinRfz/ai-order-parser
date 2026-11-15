import json
import os
from decimal import Decimal

from django.core.exceptions import ImproperlyConfigured
from openai import OpenAI

from apps.orders.datetime_parse import registration_datetime_from_mapping
from apps.orders.models import Order, OrderItem
from apps.products.services import find_matching_products


def get_deepseek_client():
    api_key = os.getenv("DEEPSEEK_API_KEY")

    if not api_key:
        raise ImproperlyConfigured(
            "DEEPSEEK_API_KEY is not configured."
        )

    return OpenAI(
        api_key=api_key,
        base_url="https://api.deepseek.com",
    )


def extract_order_data(raw_text):
    if not raw_text or not raw_text.strip():
        raise ValueError("Order text cannot be empty.")

    client = get_deepseek_client()

    response = client.chat.completions.create(
        model="deepseek-flash",
        messages=[
            {
                "role": "system",
                "content": """
You are an order data extraction assistant.

Extract one or more orders from the user's text, image transcript, invoice, or message.

Return only a JSON object with this shape:
{
  "orders": [
    {
      "buyer_first_name": null,
      "buyer_last_name": null,
      "buyer_phone": null,
      "city": null,
      "postal_code": null,
      "address": null,
      "created_at": null,
      "items": [
        {
          "product_name": "",
          "quantity": 1,
          "unit_price": null
        }
      ]
    }
  ]
}

Rules:
- If the content contains multiple distinct orders (different buyers, phones, addresses, invoice/order numbers, or clearly separated order blocks), return one object per order inside "orders".
- If there is only one order, return a single-element "orders" array.
- Never invent missing information.
- Use null for unknown values.
- Put only the city/town name in "city"; put the full street address in "address".
- If an order registration / invoice / order date is explicitly present in the text (Gregorian or Jalali/Persian), set "created_at" to ISO-8601 in Gregorian calendar (example: "2024-03-15T10:30:00+03:30"). Convert Jalali dates such as 1403/01/01 to Gregorian. If only a date is given with no time, use 00:00:00 with offset +03:30. If no such date appears, use null — do not invent today's date.
- Quantity must be an integer.
- Unit price must be numeric or null.
- Do not calculate total prices.
- Do not add explanations outside JSON.
"""
            },
            {
                "role": "user",
                "content": raw_text,
            },
        ],
        response_format={"type": "json_object"},
        temperature=0.1,
    )

    content = response.choices[0].message.content

    if not content:
        raise ValueError("DeepSeek returned an empty response.")

    return json.loads(content)


def normalize_extracted_orders(extracted):
    """Accept multi-order payload or legacy single-order object."""
    if not isinstance(extracted, dict):
        raise ValueError("Invalid extracted order data.")

    if "orders" in extracted:
        orders = extracted.get("orders")
        if not isinstance(orders, list) or not orders:
            raise ValueError("No orders found in extracted data.")
        if not all(isinstance(order, dict) for order in orders):
            raise ValueError("Invalid extracted order data.")
        return orders

    # Legacy single-order response from older prompts/tests.
    if "items" in extracted or any(
        key in extracted
        for key in (
            "buyer_first_name",
            "buyer_last_name",
            "buyer_phone",
            "city",
            "address",
        )
    ):
        return [extracted]

    raise ValueError("Invalid extracted order data.")


def match_extracted_products(extracted_data, organization_id):
    for item in extracted_data.get("items", []):
        product_name = item.get("product_name", "").strip()

        if not product_name:
            item["product_matches"] = []
            continue

        item["product_matches"] = find_matching_products(
            organization_id=organization_id,
            product_name=product_name,
        )

    return extracted_data


def prepare_order_items(order_data):
    items_data = order_data.get("items", [])

    if not isinstance(items_data, list):
        raise ValueError("Invalid extracted items.")

    prepared_items = []

    for item in items_data:
        product_name = str(item.get("product_name") or "").strip()

        if not product_name:
            raise ValueError("Product name is missing.")

        quantity = int(item.get("quantity", 1))

        if quantity < 1:
            raise ValueError("Invalid product quantity.")

        unit_price = item.get("unit_price")

        if unit_price is not None:
            unit_price = Decimal(str(unit_price))

            if not unit_price.is_finite() or unit_price < 0:
                raise ValueError("Invalid product price.")

        prepared_items.append(
            {
                "product_name": product_name,
                "quantity": quantity,
                "unit_price": unit_price,
            }
        )

    if not prepared_items:
        raise ValueError("Product name is missing.")

    return prepared_items


def create_draft_order_from_extracted(
    *,
    organization,
    order_data,
    prepared_items,
    raw_text,
    source="AI",
    created_by=None,
):
    create_kwargs = {
        "organization": organization,
        "buyer_first_name": order_data.get("buyer_first_name") or "",
        "buyer_last_name": order_data.get("buyer_last_name") or "",
        "buyer_phone": order_data.get("buyer_phone") or "",
        "city": order_data.get("city") or "",
        "postal_code": order_data.get("postal_code") or "",
        "address": order_data.get("address") or "",
        "status": Order.Status.DRAFT,
        "processing_status": Order.ProcessingStatus.COMPLETED,
        "raw_input": raw_text,
        "source": source,
        "created_by": created_by,
    }

    try:
        created_at = registration_datetime_from_mapping(order_data)
    except ValueError:
        created_at = None

    if created_at is not None:
        create_kwargs["created_at"] = created_at

    order = Order.objects.create(**create_kwargs)

    created_items = [
        OrderItem.objects.create(order=order, **item_data)
        for item_data in prepared_items
    ]

    if any(item.unit_price is None for item in created_items):
        order.total_price = None
    else:
        order.total_price = sum(
            (item.total_price for item in created_items),
            Decimal("0"),
        )

    order.save(update_fields=["total_price", "updated_at"])
    return order


def build_orders_from_extraction(
    *,
    organization,
    raw_text,
    extracted_payload,
    created_by=None,
):
    """
    Normalize AI output, match products, and create draft orders.
    Returns list of {order, data} dicts.
    """
    order_payloads = normalize_extracted_orders(extracted_payload)
    created = []

    for order_data in order_payloads:
        matched = match_extracted_products(order_data, organization.id)
        prepared_items = prepare_order_items(matched)
        order = create_draft_order_from_extracted(
            organization=organization,
            order_data=matched,
            prepared_items=prepared_items,
            raw_text=raw_text,
            source="AI",
            created_by=created_by,
        )
        created.append({"order": order, "data": matched})

    return created
