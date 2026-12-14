/*
  ControlBit — Controle RGB: ESP32 via BLE (funciona no Android, no iPhone e no navegador).
  Serve para qualquer ESP32, inclusive C3/S3 (que não têm Bluetooth Classic).
  Requer o pacote "esp32 by Espressif" 3.x no Arduino IDE (usa analogWrite).

  O app envia linhas de texto:  RGB:r,g,b\n   (cada valor de 0 a 255)

  ATENÇÃO: o app escreve na característica ...0003 do serviço Nordic UART (convenção do micro:bit).
  No padrão da Nordic a característica de escrita seria a ...0002 — aqui ela é a ...0003 de propósito.

  Ligações (LED RGB de cátodo comum, resistor de ~220 Ω em cada cor):
    ESP32 clássico: LED R -> GPIO 25   LED G -> GPIO 26   LED B -> GPIO 27   LED GND -> GND
    ESP32-C3/S3:    LED R -> GPIO 3    LED G -> GPIO 4    LED B -> GPIO 5    (os GPIO 25-27 não existem/são da flash)
  Em outra placa, ajuste os pinos abaixo.
  LED de ânodo comum (pino comum no 3V3): troque COMMON_ANODE para true.
*/
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>

#if defined(CONFIG_IDF_TARGET_ESP32C3) || defined(CONFIG_IDF_TARGET_ESP32S3)
const uint8_t PIN_R = 3, PIN_G = 4, PIN_B = 5;
#else
const uint8_t PIN_R = 25, PIN_G = 26, PIN_B = 27;
#endif
const bool COMMON_ANODE = false;

#define UART_SERVICE_UUID "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
#define UART_WRITE_UUID   "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"

void setColor(int r, int g, int b) {
  r = constrain(r, 0, 255);
  g = constrain(g, 0, 255);
  b = constrain(b, 0, 255);
  if (COMMON_ANODE) { r = 255 - r; g = 255 - g; b = 255 - b; }
  analogWrite(PIN_R, r);
  analogWrite(PIN_G, g);
  analogWrite(PIN_B, b);
}

void handleLine(const String &line) {
  int r, g, b;
  if (sscanf(line.c_str(), "RGB:%d,%d,%d", &r, &g, &b) == 3) setColor(r, g, b);
}

class WriteCallbacks : public BLECharacteristicCallbacks {
  String buffer;  // uma linha pode chegar dividida em vários pacotes
  void onWrite(BLECharacteristic *c) override {
    String data = String(c->getValue().c_str());
    for (size_t i = 0; i < data.length(); i++) {
      char ch = data[i];
      if (ch == '\n') { handleLine(buffer); buffer = ""; }
      else if (ch != '\r' && buffer.length() < 32) buffer += ch;
    }
  }
};

class ServerCallbacks : public BLEServerCallbacks {
  void onDisconnect(BLEServer *server) override {
    server->getAdvertising()->start();  // sem isto o ESP32 some da busca depois da 1ª desconexão
  }
};

void setup() {
  setColor(0, 0, 0);

  BLEDevice::init("ControlBit-RGB");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  BLEService *service = server->createService(UART_SERVICE_UUID);
  BLECharacteristic *rx = service->createCharacteristic(
      UART_WRITE_UUID,
      BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new WriteCallbacks());
  service->start();

  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(UART_SERVICE_UUID);
  adv->start();
}

void loop() {
  delay(1000);  // tudo acontece nos callbacks
}
