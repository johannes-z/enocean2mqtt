# Serial transports load glibc's libc.so.6 through bun-serialport, so the add-on needs a Debian base.
FROM ghcr.io/home-assistant/base-debian:trixie

COPY --from=oven/bun:1-slim /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app
COPY app/ /app/
COPY run.sh /
RUN chmod a+x /run.sh

CMD [ "/run.sh" ]
