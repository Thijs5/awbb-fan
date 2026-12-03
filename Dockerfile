# syntax=docker/dockerfile:1

# ---- frontend build ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
COPY shared ./shared
COPY public ./public
ARG AWBB_BASE=/
# Optional GoatCounter endpoint, e.g. https://CODE.goatcounter.com/count (ADR 0012).
ARG GOATCOUNTER_URL=
RUN AWBB_BASE="$AWBB_BASE" VITE_GOATCOUNTER_URL="$GOATCOUNTER_URL" npx vite build

# ---- runtime: Apache + PHP, SQLite cache in a volume ----
FROM php:8.4-apache AS runtime
RUN apt-get update \
 && apt-get install -y --no-install-recommends libwebp-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev libicu-dev \
 && docker-php-ext-configure gd --with-webp --with-jpeg --with-freetype \
 && docker-php-ext-install -j"$(nproc)" gd intl \
 && rm -rf /var/lib/apt/lists/* \
 && a2enmod rewrite headers deflate \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/apache.conf /etc/apache2/conf-enabled/awbb-fan.conf
COPY docker/php.ini "$PHP_INI_DIR/conf.d/awbb-fan.ini"
COPY --from=build /app/dist/ /var/www/html/
COPY server/ /var/www/html/server/
RUN mkdir -p /var/www/data && chown www-data:www-data /var/www/data
ENV DATA_DIR=/var/www/data
VOLUME /var/www/data
HEALTHCHECK --interval=1m --timeout=5s CMD curl -fsS http://localhost/ >/dev/null || exit 1
