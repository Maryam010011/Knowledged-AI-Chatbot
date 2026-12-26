FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN npm run build && mkdir -p /app/uploads /tmp/transformers-cache && chmod -R 777 /app/uploads /tmp/transformers-cache

ENV NODE_ENV=production
ENV PORT=7860
ENV TRANSFORMERS_CACHE=/tmp/transformers-cache

EXPOSE 7860

CMD ["node", "dist/main"]
