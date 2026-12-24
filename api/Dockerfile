# The Go API image, and the migration job's image (story 1.7). Build from the
# api folder: docker build -t mygeneology-api api
#
# libvips 8.19 is built from source because Alpine's stable branch ships an
# older release (Spine: Built for libvips). The same image runs the migration
# job with /usr/local/bin/goose as its command.

ARG ALPINE_VERSION=3.24
ARG GO_VERSION=1.27.5

FROM alpine:${ALPINE_VERSION} AS vips
ARG VIPS_VERSION=8.19.0
ARG VIPS_SHA256=a2eb91459bd12bbe25c5a76e186efb410f56291bec4b8939a40f80228c153464
RUN apk add --no-cache build-base meson ninja pkgconf curl \
      glib-dev expat-dev libjpeg-turbo-dev libpng-dev libexif-dev lcms2-dev \
      libheif-dev
RUN curl -fsSL -o /tmp/vips.tar.xz \
      "https://github.com/libvips/libvips/releases/download/v${VIPS_VERSION}/vips-${VIPS_VERSION}.tar.xz" \
 && echo "${VIPS_SHA256}  /tmp/vips.tar.xz" | sha256sum -c - \
 && tar -xJf /tmp/vips.tar.xz -C /tmp \
 && cd "/tmp/vips-${VIPS_VERSION}" \
 && meson setup build --prefix=/usr/local --libdir=lib --buildtype=release \
      -Dintrospection=disabled -Dmodules=disabled -Dcplusplus=false \
      -Ddeprecated=false -Dexamples=false \
 && meson compile -C build \
 && meson install -C build --destdir /vips

FROM golang:${GO_VERSION}-alpine${ALPINE_VERSION} AS build
RUN apk add --no-cache build-base pkgconf glib-dev expat-dev libjpeg-turbo-dev \
      libpng-dev libexif-dev lcms2-dev libheif-dev
COPY --from=vips /vips/usr/local /usr/local
ENV PKG_CONFIG_PATH=/usr/local/lib/pkgconfig CGO_ENABLED=1
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -trimpath -ldflags='-s -w' -o /out/api ./cmd/api \
 && go build -trimpath -ldflags='-s -w' -o /out/goose github.com/pressly/goose/v3/cmd/goose

FROM alpine:${ALPINE_VERSION}
# libtiff and libwebp come with libheif's build dependencies, so libvips links them.
RUN apk add --no-cache ca-certificates glib expat libjpeg-turbo libpng libexif \
      lcms2 libheif libde265 tiff libwebp libwebpdemux libwebpmux \
 && adduser -D -H -u 10001 api
COPY --from=vips /vips/usr/local/lib /usr/local/lib
COPY --from=build /out/api /out/goose /usr/local/bin/
COPY migrations /migrations
USER api
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/api"]
