FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY pyproject.toml README.md alembic.ini ./
COPY app ./app
COPY adapters ./adapters
COPY migrations ./migrations
COPY assets ./assets

RUN apt-get update && apt-get install -y --no-install-recommends libgobject-2.0-0 libpango-1.0-0 libpangocairo-1.0-0 libcairo2 libffi-dev && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir --default-timeout=100 --retries 10 pip setuptools wheel && \
    pip install --no-cache-dir --default-timeout=100 --retries 10 -e .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
