#!/bin/bash
set -e

# Install PHP dependencies if vendor directory is missing.
# This handles the case where the host bind-mount shadows the
# vendor/ directory baked into the image.
if [ ! -f /var/www/html/vendor/autoload.php ]; then
    echo "Installing PHP dependencies..."
    cd /var/www/html && composer install --prefer-dist --no-interaction
fi

# Install npm dependencies if node_modules is missing.
if [ ! -d /var/www/html/node_modules ]; then
    echo "Installing Node.js dependencies..."
    cd /var/www/html && npm install
fi

exec "$@"