FROM node:22.23.2-bookworm-slim
WORKDIR /probe
COPY experiments/collection-probe/package.json experiments/collection-probe/package-lock.json ./
RUN npm ci --ignore-scripts && npx playwright install --with-deps chromium \
    && apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* /root/.npm
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
# Move browser binaries to a shared read-only location for the non-root worker.
RUN mv /root/.cache/ms-playwright /ms-playwright && chmod -R a+rX /ms-playwright
COPY tsconfig.json ./
COPY scripts/reporter-collection-probe.ts ./scripts/
COPY src/lib/security/safe-fetch.ts ./src/lib/security/
COPY src/lib/reporter/collection-probe.ts ./src/lib/reporter/
ENV TS_NODE_COMPILER_OPTIONS='{"module":"CommonJS","moduleResolution":"Node"}'
USER node
ENTRYPOINT ["node", "-r", "ts-node/register", "scripts/reporter-collection-probe.ts"]
CMD ["--host-label=docker-local", "--output=/tmp/collection-probes", "--json-stdout"]
