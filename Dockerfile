FROM node:20-bookworm-slim

ENV NODE_ENV=production
ENV PORT=7860
ENV STORAGE_DIR=/data

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node . .
RUN mkdir -p /data/database /data/auth && chown -R node:node /app /data
USER node
EXPOSE 7860
CMD ["npm", "start"]
