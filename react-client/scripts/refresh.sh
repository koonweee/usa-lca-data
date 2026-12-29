#!/bin/sh
# Nginx entrypoint hook. Run one unprivileged check at a time, including
# after a restart. The next check retries even if the renderer crashes.
if [ -n "${REFRESH_API_ORIGIN:-}" ]; then
  (
    while true; do
      su-exec nginx node /app/scripts/refresh.mjs
      sleep 120
    done
  ) &
fi
