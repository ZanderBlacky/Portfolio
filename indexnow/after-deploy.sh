#!/bin/sh
# Run as the portfolio deployment user, inside the normal production deployment lock.
set -eu
if [ "$#" -eq 0 ]; then
    echo "Usage: sh after-deploy.sh DEPLOY_COMMAND [ARG ...]" >&2
    exit 2
fi
"$@"
exec python3 /opt/portfolio/source/indexnow/notify.py --submit
