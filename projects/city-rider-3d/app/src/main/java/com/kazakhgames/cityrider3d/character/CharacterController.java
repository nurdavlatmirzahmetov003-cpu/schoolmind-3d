package com.kazakhgames.cityrider3d.character;

public class CharacterController {
    public float x = 0f;
    public float y = 0f;
    public float z = 0f;
    public float yaw = 0f; // character facing direction in degrees

    // Camera orbit around character
    public float cameraYaw = 0f;
    public float cameraPitch = 15f; // degrees tilt
    public float cameraDist = 4.2f; // meters

    // Physics
    public float vy = 0f;
    public boolean isGrounded = true;
    public boolean isSprinting = false;

    // Movement inputs from virtual joystick
    public float moveX = 0f; // -1.0 to 1.0 (strafe)
    public float moveZ = 0f; // -1.0 to 1.0 (forward/backward)

    // Animation state
    public float animPhase = 0f;
    public float currentSpeed = 0f;

    private static final float GRAVITY = -22.0f;
    private static final float JUMP_VELOCITY = 7.5f;
    private static final float WALK_SPEED = 4.0f;   // m/s (~14 km/h)
    private static final float SPRINT_SPEED = 8.5f; // m/s (~30 km/h)

    public void jump() {
        if (isGrounded) {
            vy = JUMP_VELOCITY;
            isGrounded = false;
        }
    }

    public void update(float dt) {
        // Compute desired movement vector relative to camera yaw
        float inputMag = (float) Math.sqrt(moveX * moveX + moveZ * moveZ);
        if (inputMag > 0.05f) {
            float moveAngle = (float) Math.toDegrees(Math.atan2(moveX, moveZ));
            yaw = cameraYaw + moveAngle;

            float speed = (isSprinting ? SPRINT_SPEED : WALK_SPEED) * Math.min(1.0f, inputMag);
            currentSpeed = speed;

            double rad = Math.toRadians(yaw);
            x += (float) (Math.sin(rad) * speed * dt);
            z += (float) (Math.cos(rad) * speed * dt);

            // Animate leg and arm swing
            animPhase += dt * (isSprinting ? 14.0f : 8.0f);
        } else {
            currentSpeed = 0f;
            // Decay anim phase to standing idle
            animPhase += (0f - animPhase) * Math.min(1.0f, dt * 6.0f);
        }

        // Apply gravity and ground collision
        if (!isGrounded) {
            vy += GRAVITY * dt;
            y += vy * dt;
            if (y <= 0f) {
                y = 0f;
                vy = 0f;
                isGrounded = true;
            }
        }
    }

    public boolean isNearCar(float carX, float carZ) {
        float dx = x - carX;
        float dz = z - carZ;
        return (dx * dx + dz * dz) <= (4.5f * 4.5f); // 4.5 meter interaction radius
    }

    public void spawnNearCar(float carX, float carY, float carZ, float carYaw) {
        // Spawn right outside the driver door (left side of vehicle)
        double rad = Math.toRadians(carYaw);
        float sideX = -(float) Math.cos(rad) * 1.8f;
        float sideZ =  (float) Math.sin(rad) * 1.8f;
        this.x = carX + sideX;
        this.y = carY;
        this.z = carZ + sideZ;
        this.yaw = carYaw;
        this.cameraYaw = carYaw;
        this.cameraPitch = 15f;
        this.vy = 0f;
        this.isGrounded = true;
    }
}
