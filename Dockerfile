FROM python:3.13-slim

# git is needed because the agent clones repos
RUN apt-get update && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

# uv for fast, reproducible installs
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

WORKDIR /app
COPY . .
RUN uv sync --no-dev

# Put the virtualenv on PATH so `uvicorn` / `celery` are directly runnable,
# and skip re-syncing at runtime (the env is already built).
ENV PATH="/app/.venv/bin:$PATH"
ENV UV_NO_SYNC=1

# Default command = the API. The worker service overrides this in Copilot.
EXPOSE 8000
CMD ["uvicorn", "service:app", "--host", "0.0.0.0", "--port", "8000"]