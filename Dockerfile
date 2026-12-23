FROM php:8.3-fpm

# Install system dependencies
RUN apt-get update && apt-get install -y \
    git \
    curl \
    libpng-dev \
    libonig-dev \
    libxml2-dev \
    zip \
    unzip \
    mariadb-client \
    subversion \
    && docker-php-ext-install pdo_mysql mysqli \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Install Composer
COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

# Set working directory
WORKDIR /var/www/html

# Install Node.js for building assets
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs

# Copy composer files first for better layer caching
COPY composer.json ./

# Install PHP dependencies (vendor/ is gitignored and gets shadowed by the
# host bind-mount, so dependencies are also installed at container start
# via docker/entrypoint.sh)
RUN composer install --no-scripts --no-autoloader --prefer-dist --no-interaction

# Copy entire application
COPY . .

# Generate autoload files
RUN composer dump-autoload --optimize

# Set permissions
RUN chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html

# Expose port 9000 for PHP-FPM
EXPOSE 9000

# Default command: run PHP-FPM for web server usage
# For testing, use: docker compose run --rm php vendor/bin/phpunit
CMD ["php-fpm"]