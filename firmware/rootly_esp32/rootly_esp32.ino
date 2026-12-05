#include <WiFi.h>
#include <DHT.h>
#include <InfluxDbClient.h>
#include <InfluxDbCloud.h>

// ---- Fill these in (never share or commit real values) ----
#define WIFI_SSID       "YOUR_WIFI_NAME"
#define WIFI_PASSWORD   "YOUR_WIFI_PASSWORD"
#define INFLUXDB_URL    "https://us-east-1-1.aws.cloud2.influxdata.com"
#define INFLUXDB_ORG    "5161cb95f016dc6f"
#define INFLUXDB_BUCKET "YMMWproject"
#define INFLUXDB_TOKEN  "YOUR_WRITE_TOKEN"

#define DHTPIN 4
#define DHTTYPE DHT11
#define SOIL_MOISTURE_PIN 34
#define SOIL_POWER_PIN 27
#define BAT_PIN 35                 // ADC1 pin behind a 2x100k divider
const bool HAS_BATTERY = false;    // set true once the battery divider is wired

DHT dht(DHTPIN, DHTTYPE);
InfluxDBClient influx(INFLUXDB_URL, INFLUXDB_ORG, INFLUXDB_BUCKET, INFLUXDB_TOKEN, InfluxDbCloud2CACert);
Point sensorPoint("environment");

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.println("Connecting to WiFi..."); }
  Serial.println("Connected to WiFi"); Serial.println(WiFi.localIP());
}

int readSoilRaw() {
  digitalWrite(SOIL_POWER_PIN, HIGH); delay(100);
  long sum = 0;
  for (int i = 0; i < 10; i++) { sum += analogRead(SOIL_MOISTURE_PIN); delay(10); }
  digitalWrite(SOIL_POWER_PIN, LOW);
  return sum / 10;
}

float readBatteryV() {
  uint32_t mv = 0;
  for (int i = 0; i < 16; i++) { mv += analogReadMilliVolts(BAT_PIN); delay(2); }
  return (mv / 16.0f) / 1000.0f * 2.0f;   // x2 = divider ratio; trim with a multimeter
}

void sendToInflux(float t, float h, int soilRaw) {
  sensorPoint.clearFields();
  if (!isnan(t)) sensorPoint.addField("temperature", t);
  if (!isnan(h)) sensorPoint.addField("humidity", h);
  sensorPoint.addField("soil_raw", soilRaw);
  if (HAS_BATTERY) sensorPoint.addField("battery_v", readBatteryV());
  if (influx.writePoint(sensorPoint)) Serial.println("Written to InfluxDB");
  else { Serial.print("InfluxDB write failed: "); Serial.println(influx.getLastErrorMessage()); }
}

void syncTime() {
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  Serial.print("Syncing time");
  while (time(nullptr) < 1000000000) { delay(200); Serial.print("."); }
  Serial.println(" done");
}

void setup() {
  Serial.begin(115200);
  connectWiFi();
  dht.begin();
  pinMode(SOIL_POWER_PIN, OUTPUT); digitalWrite(SOIL_POWER_PIN, LOW);
  syncTime();
  sensorPoint.addTag("device", "esp32-garden");
  if (influx.validateConnection()) { Serial.print("Connected to InfluxDB: "); Serial.println(influx.getServerUrl()); }
  else { Serial.print("InfluxDB connection failed: "); Serial.println(influx.getLastErrorMessage()); }
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); delay(5000); return; }
  sendToInflux(dht.readTemperature(), dht.readHumidity(), readSoilRaw());
  delay(30000);
}
