#!/bin/bash
set -e

cd /app

# Start Redis server
redis-server --daemonize yes --port 6379

# Start Celery worker in background
celery -A app.tasks.extraction worker --loglevel=info &

# Start uvicorn in background (nginx will proxy to it)
uvicorn app.main:app --host 127.0.0.1 --port 8001 --workers 2 &

# Start nginx in foreground (main process)
nginx -g 'daemon off;'
