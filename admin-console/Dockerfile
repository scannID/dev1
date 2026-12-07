FROM node:22-alpine AS build

WORKDIR /app
COPY admin-console/package.json admin-console/package-lock.json ./admin-console/
WORKDIR /app/admin-console
RUN npm ci
WORKDIR /app
COPY shared ./shared
COPY admin-console ./admin-console
# shared/ imports resolve from /app/shared, so expose admin deps at /app/node_modules.
RUN ln -s /app/admin-console/node_modules /app/node_modules
WORKDIR /app/admin-console

ARG VITE_API_BASE_URL
ARG VITE_KEYCLOAK_URL
ARG VITE_KEYCLOAK_REALM=scanny
ARG VITE_KEYCLOAK_CLIENT_ID=scanny-admin
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID

RUN npm run build

FROM nginx:alpine AS runtime

COPY admin-console/nginx.conf /etc/nginx/nginx.conf
COPY --from=build --chown=nginx:nginx /app/admin-console/dist /usr/share/nginx/html

USER nginx
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
