/*
  ControlBit — Controle RGB: Arduino Uno + módulo HC-05/HC-06 (Bluetooth Classic, só Android)
  ou HM-10 (BLE, Android e iPhone).

  O app envia linhas de texto:  RGB:r,g,b\n   (cada valor de 0 a 255)

  Ligações (LED RGB de cátodo comum, um resistor de ~220 Ω em cada cor):
    LED R -> pino 3     LED G -> pino 5     LED B -> pino 6     LED GND -> GND
    Módulo TX -> pino 10 (Arduino RX)
    Módulo RX -> pino 11 (Arduino TX) — o módulo trabalha com 3,3 V: use divisor de tensão
                 (resistor 1 kΩ do pino 11 ao RX do módulo e 2 kΩ do RX ao GND)

  LED de ânodo comum (pino comum no 5 V): troque COMMON_ANODE para true.
*/
#include <SoftwareSerial.h>

const uint8_t PIN_R = 3, PIN_G = 5, PIN_B = 6;   // precisam ser pinos PWM (~)
const bool COMMON_ANODE = false;
const long BAUD = 9600;                           // padrão de fábrica do HC-05/06 e do HM-10

SoftwareSerial bt(10, 11);                        // RX, TX

char line[24];
uint8_t len = 0;

void setColor(int r, int g, int b) {
  r = constrain(r, 0, 255);
  g = constrain(g, 0, 255);
  b = constrain(b, 0, 255);
  if (COMMON_ANODE) { r = 255 - r; g = 255 - g; b = 255 - b; }
  analogWrite(PIN_R, r);
  analogWrite(PIN_G, g);
  analogWrite(PIN_B, b);
}

void handleLine() {
  int r, g, b;
  if (sscanf(line, "RGB:%d,%d,%d", &r, &g, &b) == 3) setColor(r, g, b);
}

void setup() {
  pinMode(PIN_R, OUTPUT);
  pinMode(PIN_G, OUTPUT);
  pinMode(PIN_B, OUTPUT);
  setColor(0, 0, 0);
  bt.begin(BAUD);
}

void loop() {
  while (bt.available()) {
    char c = bt.read();
    if (c == '\n') {
      line[len] = 0;
      handleLine();
      len = 0;
    } else if (c != '\r' && len < sizeof(line) - 1) {
      line[len++] = c;   // linha maior que o buffer é cortada e simplesmente não casa no sscanf
    }
  }
}
