#!/command/with-contenv bashio
set +u

export DATA_DIR=/data
export HOST=0.0.0.0
export NODE_ENV=production
export TRANSPORT_TYPE="$(bashio::config 'transport_type')"
export TRANSPORT_PATH="$(bashio::config 'transport_path')"
export BAUD_RATE="$(bashio::config 'baud_rate')"
export RTSCTS="$(bashio::config 'rtscts')"

if bashio::services.available 'mqtt'; then
  export MQTT_HOST="$(bashio::services mqtt 'host')"
  export MQTT_PORT="$(bashio::services mqtt 'port')"
  export MQTT_USERNAME="$(bashio::services mqtt 'username')"
  export MQTT_PASSWORD="$(bashio::services mqtt 'password')"
fi

cd /app
exec bun main.js
