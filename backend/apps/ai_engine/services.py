import json
import os

from django.core.exceptions import ImproperlyConfigured
from openai import OpenAI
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

Extract order information from the user's text.

Return only a JSON object with these fields:
{
    "buyer_first_name": null,
    "buyer_last_name": null,
    "buyer_phone": null,
    "postal_code": null,
    "address": null,
    "currency": null,
    "items": [
        {
            "product_name": "",
            "quantity": 1,
            "unit_price": null
        }
    ]
}

Rules:
- Never invent missing information.
- Use null for unknown values.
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
