FROM node:22-alpine AS base
WORKDIR /app

COPY package.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json

RUN npm install --workspace=server

COPY server ./server

RUN npm run build --workspace=server

EXPOSE 4000
CMD ["npm", "run", "start", "--workspace=server"]
