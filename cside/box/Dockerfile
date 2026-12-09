# C-Side box image, copied from Campsite (ReliOptic/Campsite next/services/cside @ 0cf5056). Build context: cside/box/ (wrangler builds it from cside/wrangler.toml).
# The slim image measured in docs/check-sandbox.md (1.36 GB): node and the chromium headless shell pinned by
# playwright-core 1.63.0, borrowed from the Playwright image, on plain Ubuntu with Chromium's libraries and CJK fonts.
FROM mcr.microsoft.com/playwright:v1.63.0-noble AS pw
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

FROM mcr.microsoft.com/mirror/docker/library/ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive PLAYWRIGHT_BROWSERS_PATH=/ms-playwright NODE_ENV=production PORT=8080
COPY --from=pw /usr/bin/node /usr/local/bin/node
COPY --from=pw /app/node_modules /app/node_modules
COPY --from=pw /ms-playwright/chromium_headless_shell-1243 /ms-playwright/chromium_headless_shell-1243
WORKDIR /app
RUN apt-get update \
 && node node_modules/playwright-core/cli.js install-deps chromium-headless-shell \
 && apt-get install -y --no-install-recommends fonts-noto-cjk python3 ca-certificates \
 && rm -rf /var/lib/apt/lists/* && fc-cache -f
# A clip's captions (watch/captions.py): yt-dlp's own single-file release, the newest at each build, since YouTube
# routinely breaks older ones. It needs only python3; captions are read, media never.
ADD --chmod=755 https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp /usr/local/bin/yt-dlp
COPY package.json page.mjs server.mjs ./
COPY watch/*.py watch/LICENSE ./watch/
# No secrets in the image or passed in. Chromium runs with --no-sandbox as an unprivileged user: the container is the sandbox.
USER ubuntu
EXPOSE 8080
CMD ["node", "server.mjs"]
