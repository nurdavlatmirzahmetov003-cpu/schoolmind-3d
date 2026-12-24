# NOVA Web: the phone/browser version for Google Cloud Run.
# The API key and access code come from Secret Manager as environment variables, never from this image.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONIOENCODING=utf-8 NOVA_CLOUD=1
WORKDIR /app
COPY requirements-cloud.txt .
RUN pip install --no-cache-dir -r requirements-cloud.txt
COPY . .
RUN useradd -m nova && mkdir -p data && chown -R nova /app
USER nova
CMD ["python", "main.py", "--cloud"]
