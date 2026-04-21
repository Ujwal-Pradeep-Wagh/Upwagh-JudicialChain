# frontend/Dockerfile
# Stage 1: Build React app
FROM node:20-alpine AS builder
WORKDIR /app

ARG REACT_APP_API_URL
ARG REACT_APP_CHAIN_ID
ARG REACT_APP_NETWORK_NAME
ARG REACT_APP_RPC_URL
ARG REACT_APP_EXPLORER_URL

ENV REACT_APP_API_URL=$REACT_APP_API_URL
ENV REACT_APP_CHAIN_ID=$REACT_APP_CHAIN_ID
ENV REACT_APP_NETWORK_NAME=$REACT_APP_NETWORK_NAME
ENV REACT_APP_RPC_URL=$REACT_APP_RPC_URL
ENV REACT_APP_EXPLORER_URL=$REACT_APP_EXPLORER_URL

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine AS runner
COPY --from=builder /app/build /usr/share/nginx/html

# React Router SPA support
RUN echo 'server { \
  listen 80; \
  root /usr/share/nginx/html; \
  index index.html; \
  location / { \
    try_files $uri $uri/ /index.html; \
  } \
  location ~* \.(js|css|png|jpg|svg|ico|woff2?)$ { \
    expires 1y; \
    add_header Cache-Control "public, immutable"; \
  } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
