# Multi-stage build for the Next.js frontend.
#
# deps    -> installs node_modules from package-lock.json
# build   -> runs `next build`, producing the standalone server
# runner  -> the final image: Node plus the standalone output only
#
# Node 26.13.0 is the version pinned under "volta" in package.json.
ARG NODE_IMAGE=node:26.13.0-bookworm-slim

# ---------- Stage 1: dependencies ----------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
# Copy only the manifests first so Docker can cache this slow step and reuse
# it until package.json or package-lock.json changes.
COPY package.json package-lock.json ./
# `npm ci` installs exactly what the lockfile says (the project uses npm).
RUN npm ci

# ---------- Stage 2: build ----------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* variables are inlined into the browser JavaScript by
# `next build`, so they must be known now, not when the container starts.
# This is the URL the *browser* uses: the backend Cloud Run service URL,
# passed in by frontend/cloudbuild.yaml. It is public, never a secret.
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- Stage 3: runtime ----------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    # Listen on all interfaces inside the container. Without this the
    # standalone server binds to $HOSTNAME, which Docker sets to the
    # container id, and published ports would not reach it.
    HOSTNAME=0.0.0.0

# The standalone folder contains server.js and a trimmed node_modules.
# Static assets (.next/static) are not included in it and must be copied
# next to it. (This project has no public/ folder.)
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

# The official Node image ships an unprivileged "node" user.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
