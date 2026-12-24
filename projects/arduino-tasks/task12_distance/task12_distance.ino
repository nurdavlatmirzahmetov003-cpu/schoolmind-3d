const byte TRIG = 9;
const byte ECHO = 10;
void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  digitalWrite(TRIG, LOW);
  Serial.begin(9600);
}
void loop() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long duration = pulseIn(ECHO, HIGH, 30000UL);
  if (duration == 0) {
    Serial.println("No echo / out of range");
  } else {
    float distance = duration * 0.0343 / 2.0;
    Serial.print("Distance="); Serial.print(distance, 1);
    Serial.println(" cm");
  }
  delay(200);
}
