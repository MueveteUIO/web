# The pages are the same for every platform: build them once, natively.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /web
ENV ASTRO_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
ARG SITE_URL=
RUN npm run build

# Caddy as released, built again with today's Go and these two libraries: the
# published binary still carries versions with known holes. When the image scan
# passes without a --replace, delete it.
FROM --platform=$BUILDPLATFORM caddy:2.11-builder-alpine AS server
ARG TARGETOS TARGETARCH
RUN GOOS=$TARGETOS GOARCH=$TARGETARCH xcaddy build \
	--replace golang.org/x/net=golang.org/x/net@v0.64.0 \
	--replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2.11-alpine
RUN apk upgrade --no-cache
COPY --from=server /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
RUN caddy validate --config /etc/caddy/Caddyfile
USER 10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD ["wget", "-qO-", "http://127.0.0.1:8080/health/ready"]
