const byte BUTTON1 = 2, BUTTON2 = 3, LED1 = 8, LED2 = 9;
enum State { RELEASE, WAITING, PLAYING, RESULT };
State state = RELEASE;
unsigned long deadline, waitStarted, signalTime, resultTime;

void setup() {
  pinMode(BUTTON1, INPUT_PULLUP);
  pinMode(BUTTON2, INPUT_PULLUP);
  pinMode(LED1, OUTPUT);
  pinMode(LED2, OUTPUT);
  randomSeed(analogRead(A1));
  Serial.begin(9600);
  Serial.println("Reaction game: release both buttons");
}
void showResult(int winner, bool early) {
  digitalWrite(LED1, winner == 1 ? HIGH : LOW);
  digitalWrite(LED2, winner == 2 ? HIGH : LOW);
  if (winner == 0) Serial.println("Tie: both pressed in the same scan");
  else {
    Serial.print("Winner: Player "); Serial.println(winner);
    if (early) Serial.println("Other player pressed before GO");
    else {
      Serial.print("Reaction time: ");
      Serial.print(millis() - signalTime); Serial.println(" ms");
    }
  }
  Serial.println("Restart: wait 3 seconds and release both buttons");
  resultTime = millis();
  state = RESULT;
}
void loop() {
  unsigned long now = millis();
  bool p1 = digitalRead(BUTTON1) == LOW;
  bool p2 = digitalRead(BUTTON2) == LOW;
  switch (state) {
    case RELEASE:
      if (!p1 && !p2) {
        digitalWrite(LED1, LOW); digitalWrite(LED2, LOW);
        deadline = now + random(2000L, 5001L);
        waitStarted = now;
        Serial.println("Wait for both LEDs and GO!");
        state = WAITING;
      }
      break;
    case WAITING:
      if (p1 || p2) {
        showResult(p1 && p2 ? 0 : (p1 ? 2 : 1), true);
      } else if ((long)(now - deadline) >= 0) {
        digitalWrite(LED1, HIGH); digitalWrite(LED2, HIGH);
        signalTime = now;
        Serial.println("GO!");
        Serial.print("Waited: "); Serial.print(now - waitStarted); Serial.println(" ms");
        state = PLAYING;
      }
      break;
    case PLAYING:
      if (p1 || p2) showResult(p1 && p2 ? 0 : (p1 ? 1 : 2), false);
      break;
    case RESULT:
      if (now - resultTime >= 3000UL && !p1 && !p2) state = RELEASE;
      break;
  }
  delay(1);
}
