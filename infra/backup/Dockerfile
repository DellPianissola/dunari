FROM postgres:17-alpine

RUN apk add --no-cache age curl rclone
COPY *.sh /usr/local/bin/

ENV RCLONE_CONFIG_OFFSITE_TYPE=s3 \
    RCLONE_CONFIG_OFFSITE_PROVIDER=Other \
    RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true \
    RCLONE_CONFIG_OFFSITE_NO_HEAD=true

ENTRYPOINT []
CMD ["bash", "/usr/local/bin/schedule.sh"]
