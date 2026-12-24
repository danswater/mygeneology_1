# The nightly backup job's image (AD-11, AD-21; story 1.7).
# Build from this folder: docker build -t mygeneology-backup ops/backup
# pg_dump 18 dumps Supabase's Postgres 17 and any later release up to 18.
# age comes from its own release: age-keygen 1.4 makes post-quantum keys by
# default, which Alpine's age 1.3 cannot encrypt to.
FROM alpine:3.24
ARG TARGETARCH
ARG AGE_VERSION=1.4.0
ARG AGE_SHA256_amd64=63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd
ARG AGE_SHA256_arm64=2d6f8a8c3eb30f365103993601a71fce71e57eeccf6a4c43c42192f899eab436
RUN apk add --no-cache bash curl jq postgresql18-client \
 && arch="${TARGETARCH:-amd64}" \
 && if [ "$arch" = arm64 ]; then sum="$AGE_SHA256_arm64"; else sum="$AGE_SHA256_amd64"; fi \
 && curl -fsSL -o /tmp/age.tgz "https://github.com/FiloSottile/age/releases/download/v${AGE_VERSION}/age-v${AGE_VERSION}-linux-${arch}.tar.gz" \
 && echo "$sum  /tmp/age.tgz" | sha256sum -c - \
 && tar -xzf /tmp/age.tgz -C /usr/local/bin --strip-components 1 age/age age/age-keygen \
 && rm /tmp/age.tgz \
 && adduser -D -H -u 10001 backup
COPY backup.sh /usr/local/bin/backup.sh
USER backup
ENTRYPOINT ["/usr/local/bin/backup.sh"]
