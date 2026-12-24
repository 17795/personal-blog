FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY quartz.version.json ./
COPY builder/ builder/
COPY website/ website/
RUN npm run setup
ENV BLOG_CONTAINER=1
CMD ["node", "builder/main.ts", "schedule"]
