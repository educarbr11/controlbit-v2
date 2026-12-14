/*
  ControlBit — Controle RGB: ESP32 via Bluetooth Classic (SPP), só Android.
  NÃO funciona em ESP32-C3/S3 (sem Bluetooth Classic) nem no iPhone — nesses casos use rgb_esp32_ble.ino.
  Requer o pacote "esp32 by Espressif" 3.x (usa analogWrite).

  Antes de usar, pareie "ControlBit-RGB" nas configurações de Bluetooth do Android;
  depois ele aparece na lista do app.

  O app envia linhas de texto:  RGB:r,g,b\n   (cada valor de 0 a 255)

  Ligações (LED RGB de cátodo comum, resistor de ~220 Ω em cada cor):
    LED R -> GPIO 25    LED G -> GPIO 26    LED B -> GPIO 27    LED GND -> GND
  LED de ânodo comum (pino comum no 3V3): troque COMMON_ANODE para true.
*/
#include "BluetoothSerial.h"

#if !defined(CONFIG_BT_ENABLED) || !defined(CONFIG_BLUEDROID_ENABLED)
#error "Esta placa não tem Bluetooth Classic. Use rgb_esp32_ble.ino."
#endif

const uint8_t PIN_R = 25, PIN_G = 26, PIN_B = 27;
const bool COMMON_ANODE = false;

BluetoothSerial SerialBT;
String buffer;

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

void setup() {
  setColor(0, 0, 0);
  SerialBT.begin("ControlBit-RGB");
}

void loop() {
  while (SerialBT.available()) {
    char ch = SerialBT.read();
    if (ch == '\n') { handleLine(buffer); buffer = ""; }
    else if (ch != '\r' && buffer.length() < 32) buffer += ch;
  }
}
