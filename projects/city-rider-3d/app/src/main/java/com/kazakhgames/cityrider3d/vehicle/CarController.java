package com.kazakhgames.cityrider3d.vehicle;

public class CarController {
    // Spatial state
    public float x = 0f;
    public float y = 0f;
    public float z = 0f;
    public float yaw = 0f; // degrees (0 = facing +Z)
    public float pitch = 0f;
    public float roll = 0f;

    // Movement dynamics
    public float speed = 0f; // m/s
    public float speedKmh = 0f;
    public float steerAngle = 0f; // degrees (-30 to +30)
    public float wheelRotation = 0f; // degrees

    // Engine & transmission
    public float engineRpm = 1000f;
    public int currentGear = 1; // -1 for reverse, 1..5 forward
    public String gearName = "D1";

    // Nitro
    public float nitroPercent = 100f;
    public boolean isNitroActive = false;

    // Drift system
    public boolean isHandbraking = false;
    public boolean isDrifting = false;
    public float driftAngle = 0f;
    public int driftScore = 0;
    public int driftMultiplier = 1;
    private float driftComboTimer = 0f;

    // Inputs
    public float inputThrottle = 0f;
    public float inputBrake = 0f;
    public float inputSteer = 0f; // -1.0 (left) to +1.0 (right)
    public boolean inputHandbrake = false;
    public boolean inputNitro = false;

    // Physical constants
    private static final float MAX_SPEED_FORWARD = 68.0f; // ~245 km/h
    private static final float MAX_SPEED_NITRO = 85.0f;   // ~306 km/h
    private static final float MAX_SPEED_REVERSE = -14.0f; // ~50 km/h
    private static final float ACCEL_BASE = 18.0f; // m/s^2
    private static final float BRAKE_FORCE = 32.0f;
    private static final float NATURAL_FRICTION = 4.0f;

    // Listeners / events
    public interface DriftListener {
        void onDriftUpdate(int currentScore, int multiplier, boolean isDrifting);
    }
    private DriftListener driftListener;

    public void setDriftListener(DriftListener listener) {
        this.driftListener = listener;
    }

    public void update(float dt) {
        // 1. Steering input smoothing and speed-dependent sensitivity
        float targetSteer = inputSteer * 32.0f;
        // At high speed, reduce max steering angle to maintain stability
        float speedFactor = Math.max(0.35f, 1.0f - (Math.abs(speed) / MAX_SPEED_FORWARD) * 0.6f);
        targetSteer *= speedFactor;
        steerAngle += (targetSteer - steerAngle) * Math.min(1.0f, dt * 12.0f);

        // 2. Nitro logic
        isNitroActive = inputNitro && nitroPercent > 1.0f && inputThrottle > 0.1f && speed >= 0f;
        if (isNitroActive) {
            nitroPercent = Math.max(0f, nitroPercent - dt * 25.0f);
        } else {
            // Passive recharge
            nitroPercent = Math.min(100f, nitroPercent + dt * 5.0f);
        }

        // 3. Acceleration and braking
        float maxSpeed = isNitroActive ? MAX_SPEED_NITRO : MAX_SPEED_FORWARD;
        float accelRate = ACCEL_BASE * (isNitroActive ? 2.3f : 1.0f);

        if (inputThrottle > 0.05f) {
            if (speed < 0f) {
                // Moving backward while pressing gas acts as brake
                speed += BRAKE_FORCE * dt;
                if (speed > 0f) speed = 0f;
            } else if (speed < maxSpeed) {
                speed += accelRate * inputThrottle * dt;
            }
        } else if (inputBrake > 0.05f) {
            if (speed > 0.5f) {
                // Braking while moving forward
                speed -= BRAKE_FORCE * inputBrake * dt;
                if (speed < 0f) speed = 0f;
            } else {
                // Reverse
                if (speed > MAX_SPEED_REVERSE) {
                    speed -= (accelRate * 0.55f) * inputBrake * dt;
                }
            }
        } else {
            // Coasting / rolling friction
            if (speed > 0f) {
                speed = Math.max(0f, speed - NATURAL_FRICTION * dt);
            } else if (speed < 0f) {
                speed = Math.min(0f, speed + NATURAL_FRICTION * dt);
            }
        }

        // 4. Handbrake and Drift handling
        isHandbraking = inputHandbrake;
        if (isHandbraking) {
            if (Math.abs(speed) > 0.5f) {
                speed -= Math.signum(speed) * (BRAKE_FORCE * 0.9f) * dt;
            }
        }

        float turnSpeed = (speed / 14.0f) * (steerAngle * 2.8f);
        if (isHandbraking && Math.abs(speed) > 10.0f) {
            // Handbrake initiates drift slide
            turnSpeed *= 2.2f;
            isDrifting = true;
            driftAngle = Math.abs(steerAngle) * 1.5f;
        } else if (Math.abs(steerAngle) > 20.0f && Math.abs(speed) > 22.0f) {
            isDrifting = true;
            driftAngle = Math.abs(steerAngle);
        } else {
            isDrifting = false;
            driftAngle = 0f;
        }

        // Update drift score & combo
        if (isDrifting && Math.abs(speed) > 8.0f) {
            driftComboTimer = 1.5f;
            int pointsInc = (int) (driftAngle * (Math.abs(speed) * 0.5f) * dt * 2.0f);
            driftScore += pointsInc * driftMultiplier;
            // Bonus nitro from drifting
            nitroPercent = Math.min(100f, nitroPercent + dt * 15.0f);

            if (driftScore > 3000) driftMultiplier = 5;
            else if (driftScore > 1800) driftMultiplier = 4;
            else if (driftScore > 800) driftMultiplier = 3;
            else if (driftScore > 300) driftMultiplier = 2;
        } else {
            if (driftComboTimer > 0f) {
                driftComboTimer -= dt;
                if (driftComboTimer <= 0f) {
                    driftMultiplier = 1;
                }
            }
        }
        if (driftListener != null) {
            driftListener.onDriftUpdate(driftScore, driftMultiplier, isDrifting);
        }

        // Apply turning to yaw
        yaw += turnSpeed * dt;

        // Move vehicle in direction of heading
        double rad = Math.toRadians(yaw);
        x += (float) (Math.sin(rad) * speed * dt);
        z += (float) (Math.cos(rad) * speed * dt);

        // Wheel rotation
        wheelRotation += (speed / 0.35f) * (180.0f / (float) Math.PI) * dt;

        // Speed in KM/H
        speedKmh = Math.abs(speed) * 3.6f;

        // Transmission and RPM simulation
        computeGearsAndRpm();
    }

    private void computeGearsAndRpm() {
        if (speed < -0.1f) {
            currentGear = -1;
            gearName = "R";
            engineRpm = 1000f + (Math.abs(speedKmh) / 45.0f) * 4500f;
            return;
        }

        if (speedKmh < 1.0f) {
            currentGear = 1;
            gearName = "D1";
            engineRpm = 1000f + inputThrottle * 1500f;
            return;
        }

        if (speedKmh < 45.0f) {
            currentGear = 1;
            gearName = "D1";
            engineRpm = 1200f + (speedKmh / 45.0f) * 4800f;
        } else if (speedKmh < 90.0f) {
            currentGear = 2;
            gearName = "D2";
            engineRpm = 2000f + ((speedKmh - 45f) / 45.0f) * 4500f;
        } else if (speedKmh < 145.0f) {
            currentGear = 3;
            gearName = "D3";
            engineRpm = 2200f + ((speedKmh - 90f) / 55.0f) * 4500f;
        } else if (speedKmh < 210.0f) {
            currentGear = 4;
            gearName = "D4";
            engineRpm = 2500f + ((speedKmh - 145f) / 65.0f) * 4500f;
        } else {
            currentGear = 5;
            gearName = "D5";
            engineRpm = 2800f + Math.min(1.0f, (speedKmh - 210f) / 95.0f) * 4700f;
        }

        engineRpm = Math.max(900f, Math.min(7500f, engineRpm));
    }

    public void bounceOff(float normalX, float normalZ, float bounceDamping) {
        speed = -speed * bounceDamping;
        x += normalX * 0.8f;
        z += normalZ * 0.8f;
    }

    public void reset(float startX, float startZ, float startYaw) {
        this.x = startX;
        this.y = 0f;
        this.z = startZ;
        this.yaw = startYaw;
        this.speed = 0f;
        this.speedKmh = 0f;
        this.steerAngle = 0f;
        this.nitroPercent = 100f;
        this.driftScore = 0;
        this.driftMultiplier = 1;
    }
}
