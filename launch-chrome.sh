#!/bin/bash

# Helper script to launch Chrome with remote debugging
# This makes it easier to start Chrome in the correct mode

PORT=${1:-9222}
USER_DATA_DIR=${2:-/tmp/chrome-debug}

echo "Launching Chrome with remote debugging..."
echo "Port: $PORT"
echo "User data dir: $USER_DATA_DIR"
echo ""

# Detect OS and launch Chrome
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    /Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
        --remote-debugging-port=$PORT \
        --user-data-dir=$USER_DATA_DIR
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    google-chrome \
        --remote-debugging-port=$PORT \
        --user-data-dir=$USER_DATA_DIR
else
    echo "Unsupported OS: $OSTYPE"
    echo "Please launch Chrome manually with these flags:"
    echo "  --remote-debugging-port=$PORT"
    echo "  --user-data-dir=$USER_DATA_DIR"
    exit 1
fi
