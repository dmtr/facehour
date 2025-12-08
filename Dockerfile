FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --only=production

COPY . .

EXPOSE 9080

ENV PORT=9080

CMD ["npm", "start"]
