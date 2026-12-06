FROM oven/bun:1-slim AS build

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY tsr.config.json ./
COPY src src
COPY public public
COPY scripts scripts

RUN bun run build

# Serial transports load glibc's libc.so.6 through bun-serialport, which Alpine (musl) lacks.
FROM oven/bun:1-slim

WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY --from=build /app/dist dist

ENV HOST=0.0.0.0
ENV PORT=3000
ENV DATA_DIR=/data

VOLUME ["/data"]
EXPOSE 3000

CMD ["bun", "run", "start"]
