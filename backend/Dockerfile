FROM node:20-alpine
WORKDIR /app
RUN mkdir -p logs
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["node", "src/index.js"]
