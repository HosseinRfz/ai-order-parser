
from difflib import SequenceMatcher

from .models import Product


def calculate_similarity(first_text, second_text):
    first_text = first_text.lower().strip()
    second_text = second_text.lower().strip()

    return round(
        SequenceMatcher(None, first_text, second_text).ratio() * 100,
        2,
    )


def find_matching_products(
    organization_id,
    product_name,
    limit=5,
):
    products = Product.objects.filter(
        organization_id=organization_id,
        is_active=True,
    )

    matches = []

    for product in products:
        similarity = calculate_similarity(
            product_name,
            product.name,
        )

        if product.description:
            description_similarity = calculate_similarity(
                product_name,
                product.description,
            )
            similarity = max(similarity, description_similarity)

        matches.append({
            "product_id": product.id,
            "product_name": product.name,
            "sku": product.sku,
            "price": str(product.price),
            "currency": product.currency,
            "similarity": similarity,
        })

    matches.sort(
        key=lambda item: item["similarity"],
        reverse=True,
    )

    return matches[:limit]
