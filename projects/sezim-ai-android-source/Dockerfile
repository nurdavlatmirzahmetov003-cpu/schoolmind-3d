FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY shared ./shared
COPY src/lesson ./src/lesson
COPY dist ./dist
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "server/index.js"]
