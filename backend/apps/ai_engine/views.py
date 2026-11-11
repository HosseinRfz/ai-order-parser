
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from django.core.exceptions import ImproperlyConfigured
from openai import OpenAIError

from .serializers import OrderExtractionSerializer
from .services import extract_order_data


class OrderExtractionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = OrderExtractionSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        raw_text = serializer.validated_data["raw_text"]

        try:
            extracted_data = extract_order_data(raw_text)

        except ImproperlyConfigured:
            return Response(
                {"error": "DeepSeek API key is not configured."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        except (OpenAIError, ValueError):
            return Response(
                {"error": "Order extraction failed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {
                "message": "Order extracted successfully.",
                "data": extracted_data,
            },
            status=status.HTTP_200_OK,
        )
