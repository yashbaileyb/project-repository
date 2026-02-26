FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Build React app
RUN npm run build

# Backend stage - Create API server with monitoring
FROM node:18-alpine AS backend-builder

WORKDIR /backend

# Copy backend package files (will create these)
COPY package*.json ./

# Install production dependencies including monitoring
RUN npm install --production && \
    npm install express cors aws-sdk prom-client dotenv

# Copy backend code
COPY server.js ./
COPY ecosystem.config.js ./

# Final stage - Nginx + Backend
FROM nginx:alpine

# Install Node.js in nginx image for running backend
RUN apk add --no-cache nodejs npm

WORKDIR /app

# Copy built frontend from builder
COPY --from=builder /app/build /usr/share/nginx/html

# Copy backend and dependencies
COPY --from=backend-builder /backend/node_modules /backend/node_modules
COPY --from=backend-builder /backend/server.js /backend/
COPY --from=backend-builder /backend/ecosystem.config.js /backend/

# Copy nginx config with backend proxy
COPY nginx.conf /etc/nginx/nginx.conf
COPY default.conf /etc/nginx/conf.d/default.conf

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost/health || exit 1

# Expose ports:
# 80: Frontend (nginx)
# 9090: Backend metrics
# 5000: Backend API
EXPOSE 80 5000 9090

# Create non-root user for security
RUN addgroup -g 1000 todouser && \
    adduser -D -u 1000 -G todouser todouser && \
    chown -R todouser:todouser /backend /usr/share/nginx/html /var/log/nginx /var/run/nginx

USER todouser

# Start both nginx and Node.js backend
CMD ["sh", "-c", "nginx -g 'daemon off;' & cd /backend && node server.js"]




