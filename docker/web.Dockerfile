FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY propertyflow-web/package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY propertyflow-web/ ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.28-alpine AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
