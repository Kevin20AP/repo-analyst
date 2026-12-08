"""tasks.py — Celery background worker that runs the agent and saves to Postgres."""
import asyncio
import os

from celery import Celery
import runner
import database

REDIS_HOST = os.environ.get("REDIS_HOST")
REDIS_URL = os.environ.get("REDIS_URL") or (
    f"redis://{REDIS_HOST}:6379/0" if REDIS_HOST else "redis://localhost:6379/0"
)
celery_app = Celery("repo_analyst", broker=REDIS_URL, backend=REDIS_URL)


@celery_app.task(name="run_analysis")
def run_analysis(job_id: str, repo_url: str):
    database.update_job(job_id, status="running")
    try:
        result = asyncio.run(runner.analyze(repo_url))
        database.update_job(job_id, status="done",
                            report=result["report"],
                            steps=result["steps"],
                            tool_calls=result["tool_calls"])
    except Exception as e:
        database.update_job(job_id, status="failed", report=str(e))