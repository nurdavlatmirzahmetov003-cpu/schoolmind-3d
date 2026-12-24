#include <Servo.h>

Servo motor;
void setup() {
  motor.attach(9, 500, 2500);
  Serial.begin(9600);
}
void loop() {
  int raw = analogRead(A0);
  int angle = map(raw, 0, 1023, 0, 180);
  motor.write(angle);
  Serial.print("A0="); Serial.print(raw);
  Serial.print(" Angle="); Serial.println(angle);
  delay(100);
}
