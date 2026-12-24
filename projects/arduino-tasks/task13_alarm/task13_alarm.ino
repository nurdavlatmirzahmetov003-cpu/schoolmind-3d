const byte PIR = 2, BUZZER = 8, LED = 7;
bool alarm = false;
bool previousMotion = false;
unsigned long lastMotion = 0;
void setup() {
  pinMode(PIR, INPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Ready: no motion");
}
void loop() {
  unsigned long now = millis();
  bool motion = digitalRead(PIR) == HIGH;
  if (motion != previousMotion) {
    lastMotion = now;
    Serial.print("PIR="); Serial.print(motion ? "HIGH" : "LOW");
    Serial.print(" at "); Serial.print(now); Serial.println(" ms");
    previousMotion = motion;
  }
  if (motion) lastMotion = now;
  bool nextAlarm = motion || (alarm && now - lastMotion < 3000UL);
  if (nextAlarm != alarm) {
    alarm = nextAlarm;
    digitalWrite(LED, alarm ? HIGH : LOW);
    if (alarm) {
      tone(BUZZER, 1000);
      Serial.println("ALARM ON: motion detected");
    } else {
      noTone(BUZZER);
      Serial.println("ALARM OFF: 3 seconds without motion");
      Serial.print("Quiet time: "); Serial.print(now - lastMotion); Serial.println(" ms");
    }
  }
  delay(10);
}
