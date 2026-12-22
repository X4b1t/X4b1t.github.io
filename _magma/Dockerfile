FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm test && npm run build:live && npm prune --omit=dev
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY src/domain.ts src/sommelier.ts ./src/
RUN mkdir /data && chown node:node /data
USER node
ENV DB_PATH=/data/magma.db
EXPOSE 3000
CMD ["npm","start"]
