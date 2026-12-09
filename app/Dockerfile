FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY build.mjs ./
COPY src ./src
RUN node build.mjs

FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist
ENV HOST=0.0.0.0 PORT=3000 DATA_DIR=/data TRUST_PROXY=1 COOKIE_SECURE=1
USER node
EXPOSE 3000
CMD ["node", "server/server.mjs"]
