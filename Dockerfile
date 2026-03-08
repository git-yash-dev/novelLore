FROM node:20-slim

# Install Chromium, Xvfb (virtual display), and dependencies
RUN apt-get update && apt-get install -y \
    chromium \
    xvfb \
    fonts-liberation \
    fonts-noto-color-emoji \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libnspr4 \
    libnss3 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    xdg-utils \
    dbus \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

# Tell Puppeteer to skip downloading Chrome (we use the system one)
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
# Use a virtual display for headed mode
ENV DISPLAY=:99

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --omit=dev && npm install typescript

# Copy source and build
COPY . .
RUN npx tsc && cp -r src/public dist/public

# Clean up build deps
RUN npm remove typescript

EXPOSE 5521

# Start Xvfb (virtual display) then the Node.js server
CMD Xvfb :99 -screen 0 1280x720x24 -nolisten tcp -nolisten unix & \
    sleep 1 && \
    node dist/index.js
