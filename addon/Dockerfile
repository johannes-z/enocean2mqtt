ARG BUILD_FROM
FROM $BUILD_FROM

ENV LANG C.UTF-8
SHELL ["/bin/bash", "-o", "pipefail", "-c"]

RUN apk add --no-cache \
    curl \
    libgcc \
    libstdc++ \
    udev

COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun

COPY . /
RUN cd / && bun install --production --frozen-lockfile

COPY run.sh /
RUN chmod a+x /run.sh

CMD [ "/run.sh" ]
