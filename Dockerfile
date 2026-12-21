FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Runtime image: no nginx, just Node serving ./dist and forwarding /api to BACKEND_URL.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 BACKEND_URL=http://backend:8000
COPY server.mjs ./
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
