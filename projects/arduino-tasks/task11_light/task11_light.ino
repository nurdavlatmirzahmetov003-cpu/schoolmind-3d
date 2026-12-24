// Divider: 5V--photoresistor--A0--10k resistor--GND.
// D8--220 ohm resistor--LED anode; LED cathode--GND.
void setup() {
  pinMode(8, OUTPUT);
  Serial.begin(9600);
}
void loop() {
  int light = analogRead(A0);
  bool dark = light < 300;
  digitalWrite(8, dark ? HIGH : LOW);
  Serial.print("Light="); Serial.print(light);
  Serial.print(" LED="); Serial.println(dark ? "ON" : "OFF");
  delay(200);
}
