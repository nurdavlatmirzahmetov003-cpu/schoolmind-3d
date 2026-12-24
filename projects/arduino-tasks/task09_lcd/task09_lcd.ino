#include <Adafruit_LiquidCrystal.h>

// I2C LCD MCP23008 address 0x20; SDA=A4, SCL=A5, 5V/GND.
// Potentiometer wiper=A1, terminals=GND/5V; sets refresh interval.
Adafruit_LiquidCrystal lcd(0);
void setup() {
  lcd.begin(16, 2);
  lcd.setBacklight(1);
  lcd.print("Temperature");
  Serial.begin(9600);
}
void loop() {
  int raw = analogRead(A0);
  float celsius = (raw * (5.0 / 1023.0) - 0.5) * 100.0;
  char temperature[12];
  char row[17];
  dtostrf(celsius, 5, 1, temperature);
  snprintf(row, sizeof(row), "Temp:%s%cC    ", temperature, char(223));
  lcd.setCursor(0, 1);
  lcd.print(row);
  unsigned long interval = map(analogRead(A1), 0, 1023, 200, 1000);
  Serial.print("Temperature="); Serial.print(celsius, 1);
  Serial.print(" C Update="); Serial.print(interval); Serial.println(" ms");
  delay(interval);
}
