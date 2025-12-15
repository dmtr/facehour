FROM node:18-alpine

WORKDIR /app

# Install build dependencies for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm ci --only=production

COPY src/* ./

# Clean up build dependencies to reduce image size
RUN apk del python3 make g++

EXPOSE 9080

ENV PORT=9080

CMD ["npm", "start"]
