void setup() { Serial.begin(9600); }
void loop() {
  int raw = analogRead(A0);
  float voltage = raw * (5.0 / 1023.0);
  float celsius = (voltage - 0.5) * 100.0;
  Serial.print("ADC="); Serial.print(raw);
  Serial.print(" Voltage="); Serial.print(voltage, 3);
  Serial.print(" V Temperature="); Serial.print(celsius, 1);
  Serial.println(" C");
  delay(500);
}
