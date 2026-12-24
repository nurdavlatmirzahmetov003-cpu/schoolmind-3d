package com.nurik.cityracer90;

import android.content.Context;
import android.graphics.Color;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import android.os.Build;
import android.view.Surface;
import android.view.SurfaceHolder;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.microedition.khronos.egl.EGL10;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.egl.EGLDisplay;

public final class GameGLSurfaceView extends GLSurfaceView {
    private final CityRenderer renderer;

    public GameGLSurfaceView(Context context) {
        super(context);
        setEGLContextClientVersion(2);
        setEGLConfigChooser(new MultisampleConfigChooser());
        setPreserveEGLContextOnPause(true);
        renderer = new CityRenderer();
        setRenderer(renderer);
        setRenderMode(RENDERMODE_CONTINUOUSLY);
    }

    @Override
    public void surfaceCreated(SurfaceHolder holder) {
        super.surfaceCreated(holder);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                Surface surface = holder.getSurface();
                if (surface != null && surface.isValid()) {
                    surface.setFrameRate(90f, Surface.FRAME_RATE_COMPATIBILITY_FIXED_SOURCE);
                }
            } catch (RuntimeException ignored) {
                // The game still runs; some emulators reject explicit frame-rate requests.
            }
        }
    }

    public void startNewRun() {
        renderer.requestReset();
    }

    public void setMenuPaused(boolean paused) {
        renderer.setMenuPaused(paused);
    }

    public void setControls(Controls controls) {
        renderer.setControls(controls);
    }

    public void setSteeringSensitivity(float value) {
        renderer.setSteeringSensitivity(value);
    }

    public void setQualityMode(boolean qualityMode) {
        renderer.setQualityMode(qualityMode);
    }

    public Snapshot getSnapshot() {
        return renderer.getSnapshot();
    }

    private static final class MultisampleConfigChooser implements EGLConfigChooser {
        private static final int EGL_OPENGL_ES2_BIT = 4;
        private static final int EGL_COVERAGE_BUFFERS_NV = 0x30E0;
        private static final int EGL_COVERAGE_SAMPLES_NV = 0x30E1;

        @Override
        public EGLConfig chooseConfig(EGL10 egl, EGLDisplay display) {
            EGLConfig config = choose(egl, display, new int[]{
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_STENCIL_SIZE, 8,
                    EGL10.EGL_SAMPLE_BUFFERS, 1,
                    EGL10.EGL_SAMPLES, 4,
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_NONE
            });
            if (config != null) {
                return config;
            }

            config = choose(egl, display, new int[]{
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_STENCIL_SIZE, 8,
                    EGL_COVERAGE_BUFFERS_NV, 1,
                    EGL_COVERAGE_SAMPLES_NV, 4,
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_NONE
            });
            if (config != null) {
                return config;
            }

            config = choose(egl, display, new int[]{
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_STENCIL_SIZE, 8,
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_NONE
            });
            if (config != null) {
                return config;
            }
            throw new IllegalStateException("No compatible OpenGL ES 2.0 config");
        }

        private EGLConfig choose(EGL10 egl, EGLDisplay display, int[] attributes) {
            int[] count = new int[1];
            if (!egl.eglChooseConfig(display, attributes, null, 0, count) || count[0] <= 0) {
                return null;
            }
            EGLConfig[] configs = new EGLConfig[count[0]];
            if (!egl.eglChooseConfig(display, attributes, configs, configs.length, count)) {
                return null;
            }
            return configs[0];
        }
    }

    public static final class Controls {
        public boolean throttle;
        public boolean brake;
        public boolean drift;
        public boolean nitro;
        public boolean door;
        public boolean mode;
        public boolean weapon;
        public boolean swapWeapon;
        public float steer;
        public float walkX;
        public float walkZ;
        public int gearRequest = -1;

        public void reset() {
            throttle = false;
            brake = false;
            drift = false;
            nitro = false;
            door = false;
            mode = false;
            weapon = false;
            swapWeapon = false;
            steer = 0f;
            walkX = 0f;
            walkZ = 0f;
            gearRequest = -1;
        }

        public void copyFrom(Controls other) {
            throttle = other.throttle;
            brake = other.brake;
            drift = other.drift;
            nitro = other.nitro;
            door = other.door;
            mode = other.mode;
            weapon = other.weapon;
            swapWeapon = other.swapWeapon;
            steer = other.steer;
            walkX = other.walkX;
            walkZ = other.walkZ;
            gearRequest = other.gearRequest;
        }
    }

    public static final class Snapshot {
        public static final Snapshot EMPTY = new Snapshot("Лобби", "Бастауға дайын", 0, 0, 1f, 1f, false,
                true, "COBALT-STYLE", "Электро импульс", 6, 0, 3);

        public final String modeName;
        public final String missionText;
        public final int speedKmh;
        public final int fps;
        public final float nitro;
        public final float health;
        public final boolean policeMode;
        public final boolean driving;
        public final String carName;
        public final String weaponName;
        public final int ammo;
        public final int wanted;
        public final int gear;

        Snapshot(String modeName, String missionText, int speedKmh, int fps, float nitro, float health,
                 boolean policeMode, boolean driving, String carName, String weaponName, int ammo, int wanted, int gear) {
            this.modeName = modeName;
            this.missionText = missionText;
            this.speedKmh = speedKmh;
            this.fps = fps;
            this.nitro = nitro;
            this.health = health;
            this.policeMode = policeMode;
            this.driving = driving;
            this.carName = carName;
            this.weaponName = weaponName;
            this.ammo = ammo;
            this.wanted = wanted;
            this.gear = gear;
        }
    }

    private static final class CityRenderer implements Renderer {
        private static final int MODE_FREE = 0;
        private static final int MODE_RACE = 1;
        private static final int MODE_DRIFT = 2;
        private static final int MODE_POLICE = 3;
        private static final int MODE_TAXI = 4;

        private final float[] projection = new float[16];
        private final float[] view = new float[16];
        private final float[] viewProjection = new float[16];
        private final float[] model = new float[16];
        private final float[] mvp = new float[16];
        private final Controls controls = new Controls();
        private final Controls frameControls = new Controls();
        private final Object controlsLock = new Object();
        private final Simulation simulation = new Simulation();
        private final ArrayList<Building> buildings = new ArrayList<>();
        private Mesh cube;
        private Mesh wheelMesh;
        private Mesh sphereMesh;
        private Mesh bodyMesh;
        private Mesh cabinMesh;
        private final float[] shadowMatrix = new float[16];
        private final float[] shadowModel = new float[16];
        private int uNormalScale;
        private int uCamera;
        private int uMaterial;
        private int material;
        private boolean shadowPass;
        private boolean collecting;
        private final LinkedHashMap<Long, ArrayList<Float>> collected = new LinkedHashMap<>();
        private final ArrayList<StaticBatch> cityBatches = new ArrayList<>();
        private int batchX = Integer.MIN_VALUE;
        private int batchZ = Integer.MIN_VALUE;
        private boolean batchQuality;
        private int program;
        private int aPosition;
        private int aNormal;
        private int uMvp;
        private int uModel;
        private int uColor;
        private int displayedFps = 90;
        private int frames;
        private int width = 1;
        private int height = 1;
        private long lastNanos;
        private long fpsStartNanos;
        private float menuOrbit;
        private float sceneTime;
        private float physicsAccumulator;
        private float steeringSensitivity = 1.1f;
        private volatile boolean menuPaused = true;
        private volatile boolean requestReset = true;
        private volatile boolean qualityMode = true;
        private volatile Snapshot snapshot = Snapshot.EMPTY;

        @Override
        public void onSurfaceCreated(javax.microedition.khronos.opengles.GL10 gl, javax.microedition.khronos.egl.EGLConfig config) {
            GLES20.glClearColor(0.67f, 0.77f, 0.84f, 1f);
            GLES20.glEnable(GLES20.GL_DEPTH_TEST);
            GLES20.glEnable(GLES20.GL_DITHER);
            GLES20.glEnable(GLES20.GL_BLEND);
            GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
            GLES20.glDisable(GLES20.GL_CULL_FACE);
            program = createProgram(VERTEX_SHADER, FRAGMENT_SHADER);
            aPosition = GLES20.glGetAttribLocation(program, "aPosition");
            aNormal = GLES20.glGetAttribLocation(program, "aNormal");
            uMvp = GLES20.glGetUniformLocation(program, "uMvp");
            uModel = GLES20.glGetUniformLocation(program, "uModel");
            uColor = GLES20.glGetUniformLocation(program, "uColor");
            uNormalScale = GLES20.glGetUniformLocation(program, "uNormalScale");
            uCamera = GLES20.glGetUniformLocation(program, "uCamera");
            uMaterial = GLES20.glGetUniformLocation(program, "uMaterial");
            cube = Mesh.createCube();
            wheelMesh = Mesh.createCylinder(28);
            sphereMesh = Mesh.createSphere(14, 10);
            bodyMesh = Mesh.createLoft(new float[][]{
                    {-.5f,.36f,-.29f,.19f}, {-.46f,.46f,-.43f,.34f},
                    {-.32f,.5f,-.5f,.47f}, {-.12f,.5f,-.5f,.5f},
                    {.20f,.5f,-.5f,.48f}, {.38f,.48f,-.45f,.39f},
                    {.47f,.44f,-.34f,.26f}, {.5f,.35f,-.22f,.14f}});
            cabinMesh = Mesh.createLoft(new float[][]{
                    {-.5f,.43f,-.5f,-.42f}, {-.26f,.37f,-.5f,.42f},
                    {-.12f,.36f,-.5f,.5f}, {.22f,.36f,-.5f,.47f},
                    {.48f,.45f,-.5f,-.37f}, {.5f,.45f,-.5f,-.43f}});
            Matrix.setIdentityM(shadowMatrix, 0);
            shadowMatrix[4] = .40f;
            shadowMatrix[5] = 0f;
            shadowMatrix[6] = -.48f;
            shadowMatrix[13] = .155f;
            buildCity();
            cityBatches.clear();
            simulation.reset();
            lastNanos = System.nanoTime();
            fpsStartNanos = lastNanos;
        }

        @Override
        public void onSurfaceChanged(javax.microedition.khronos.opengles.GL10 gl, int width, int height) {
            this.width = Math.max(1, width);
            this.height = Math.max(1, height);
            GLES20.glViewport(0, 0, this.width, this.height);
            float ratio = this.width / (float) this.height;
            Matrix.perspectiveM(projection, 0, 58f, ratio, 0.1f, 650f);
        }

        @Override
        public void onDrawFrame(javax.microedition.khronos.opengles.GL10 gl) {
            long now = System.nanoTime();
            float dt = Math.min(0.1f, (now - lastNanos) / 1_000_000_000f);
            lastNanos = now;
            sceneTime += dt;
            updateFps(now);

            if (requestReset) {
                simulation.reset();
                requestReset = false;
            }

            synchronized (controlsLock) {
                frameControls.copyFrom(controls);
            }

            if (!menuPaused) {
                physicsAccumulator += dt;
                while(physicsAccumulator >= 1f/120f) {
                    simulation.update(frameControls, 1f/120f, steeringSensitivity);
                    physicsAccumulator -= 1f/120f;
                }
            } else {
                physicsAccumulator = 0f;
                menuOrbit += dt * 0.23f;
                frameControls.reset();
            }

            snapshot = simulation.snapshot(displayedFps);
            drawScene();
        }

        public void requestReset() {
            requestReset = true;
        }

        public void setMenuPaused(boolean menuPaused) {
            this.menuPaused = menuPaused;
        }

        public void setControls(Controls input) {
            synchronized (controlsLock) {
                controls.copyFrom(input);
            }
        }

        public void setSteeringSensitivity(float value) {
            steeringSensitivity = clamp(value, 0.65f, 1.55f);
        }

        public void setQualityMode(boolean qualityMode) {
            this.qualityMode = qualityMode;
        }

        public Snapshot getSnapshot() {
            return snapshot;
        }

        private void updateFps(long now) {
            frames++;
            long elapsed = now - fpsStartNanos;
            if (elapsed >= 1_000_000_000L) {
                displayedFps = (int) ((frames * 1_000_000_000L) / Math.max(1L, elapsed));
                frames = 0;
                fpsStartNanos = now;
            }
        }

        private void drawScene() {
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
            GLES20.glUseProgram(program);

            if (menuPaused) {
                float camX = (float) Math.sin(menuOrbit) * 90f;
                float camZ = (float) Math.cos(menuOrbit) * 90f;
                Matrix.setLookAtM(view, 0, camX, 42f, camZ, 0f, 2.4f, 0f, 0f, 1f, 0f);
                GLES20.glUniform3f(uCamera, camX, 42f, camZ);
            } else {
                setupFollowCamera();
            }
            Matrix.multiplyMM(viewProjection, 0, projection, 0, view, 0);

            drawStaticCity();
            drawTrafficLights();
            drawModeMarkers();
            drawTraffic();
            drawPedestrians();
            drawProjectiles();
            if (simulation.mode == MODE_POLICE) {
                drawCar(simulation.police, Color.rgb(32, 78, 255), false);
                for (Car unit : simulation.policeUnits) {
                    drawCar(unit, Color.rgb(32, 78, 255), false);
                }
            }
            drawCar(simulation.player, Color.rgb(28, 215, 255), true);
            if (!simulation.driving) {
                drawCharacter(simulation.characterX, simulation.characterZ);
            }
        }

        private void drawStaticCity() {
            float fx=simulation.driving?simulation.player.x:simulation.characterX;
            float fz=simulation.driving?simulation.player.z:simulation.characterZ;
            int gx=Math.round(fx/34f), gz=Math.round(fz/34f);
            if(cityBatches.isEmpty() || gx!=batchX || gz!=batchZ || batchQuality!=qualityMode) {
                collected.clear(); collecting=true;
                drawSkyAndWorld(); drawRoadSystem(); drawGroundShadows(); drawBuildings();
                collecting=false;
                for(StaticBatch batch:cityBatches)batch.mesh.release();
                cityBatches.clear();
                for(Map.Entry<Long,ArrayList<Float>> e:collected.entrySet()) {
                    float[] data=new float[e.getValue().size()];
                    for(int i=0;i<data.length;i++)data[i]=e.getValue().get(i);
                    cityBatches.add(new StaticBatch(new Mesh(data),(int)(e.getKey()>>32),(int)(long)e.getKey()));
                }
                collected.clear();batchX=gx;batchZ=gz;batchQuality=qualityMode;
            }
            Matrix.setIdentityM(model,0);
            GLES20.glUniformMatrix4fv(uModel,1,false,model,0);
            GLES20.glUniformMatrix4fv(uMvp,1,false,viewProjection,0);
            GLES20.glUniform3f(uNormalScale,1,1,1);
            for(StaticBatch batch:cityBatches) {
                GLES20.glUniform1i(uMaterial,batch.material);
                int color=batch.color;
                GLES20.glUniform4f(uColor,Color.red(color)/255f,Color.green(color)/255f,Color.blue(color)/255f,Color.alpha(color)/255f);
                batch.mesh.draw(aPosition,aNormal);
            }
            shadowPass=true;
            GLES20.glDepthMask(false);
            Car c=simulation.player;
            drawMesh(bodyMesh,c.x,.8f,c.z,2.25f,.8f,4.8f,(float)Math.toDegrees(c.yaw),0,0,Color.BLACK);
            GLES20.glDepthMask(true);shadowPass=false;material=0;
        }

        private static final class StaticBatch {
            final Mesh mesh;final int material,color;
            StaticBatch(Mesh mesh,int material,int color) {this.mesh=mesh;this.material=material;this.color=color;}
        }

        private void setupFollowCamera() {
            float focusX = simulation.driving ? simulation.player.x : simulation.characterX;
            float focusZ = simulation.driving ? simulation.player.z : simulation.characterZ;
            float yaw = simulation.driving ? simulation.player.yaw : simulation.walkYaw;
            float distance = simulation.driving ? 9.5f : 5.2f;
            float backX = (float) Math.sin(yaw) * -distance;
            float backZ = (float) Math.cos(yaw) * -distance;
            float speedLift = clamp(Math.abs(simulation.player.speed) * 0.013f, 0f, .7f);
            float camX = focusX + backX;
            float camY = simulation.driving ? 3.7f + speedLift : 2.6f;
            float camZ = focusZ + backZ;
            float lookX = focusX + (float) Math.sin(yaw) * 7f;
            float lookY = simulation.driving ? 1.8f : 1.4f;
            float lookZ = focusZ + (float) Math.cos(yaw) * 7f;
            Matrix.setLookAtM(view, 0, camX, camY, camZ, lookX, lookY, lookZ, 0f, 1f, 0f);
            GLES20.glUniform3f(uCamera, camX, camY, camZ);
        }

        private void drawSkyAndWorld() {
            material = 1;
            drawBox(0f, -0.08f, 0f, Simulation.WORLD_LIMIT * 2.1f, 0.08f, Simulation.WORLD_LIMIT * 2.1f, 0f, Color.rgb(119, 126, 121));
            drawBox(-72f, -0.03f, 72f, 42f, 0.09f, 42f, 0f, Color.rgb(36, 125, 70));
            drawBox(118f, -0.03f, -82f, 34f, 0.09f, 34f, 0f, Color.rgb(38, 135, 76));
            material = 0;
        }

        private void drawRoadSystem() {
            int roadColor = Color.rgb(43, 48, 53);
            int intersection = Color.rgb(34, 38, 43);
            int laneYellow = Color.rgb(235, 218, 112);
            int curb = Color.rgb(150, 168, 174);
            float span = Simulation.WORLD_LIMIT * 2f;

            for (int i = -7; i <= 7; i++) {
                float p = i * Simulation.ROAD_SPACING;
                material = 1;
                drawBox(p, 0.015f, 0f, Simulation.ROAD_WIDTH, 0.05f, span, 0f, roadColor);
                drawBox(0f, 0.016f, p, span, 0.05f, Simulation.ROAD_WIDTH, 0f, roadColor);
                material = 0;
                drawBox(p, 0.055f, 0f, 0.18f, 0.035f, span, 0f, laneYellow);
                drawBox(0f, 0.056f, p, span, 0.035f, 0.18f, 0f, laneYellow);
                drawBox(p - Simulation.ROAD_WIDTH * 0.55f, 0.07f, 0f, 0.35f, 0.07f, span, 0f, curb);
                drawBox(p + Simulation.ROAD_WIDTH * 0.55f, 0.07f, 0f, 0.35f, 0.07f, span, 0f, curb);
                drawBox(0f, 0.071f, p - Simulation.ROAD_WIDTH * 0.55f, span, 0.07f, 0.35f, 0f, curb);
                drawBox(0f, 0.072f, p + Simulation.ROAD_WIDTH * 0.55f, span, 0.07f, 0.35f, 0f, curb);
            }

            for (int x = -7; x <= 7; x++) {
                for (int z = -7; z <= 7; z++) {
                    material = 1;
                    drawBox(x * Simulation.ROAD_SPACING, 0.08f, z * Simulation.ROAD_SPACING,
                            Simulation.ROAD_WIDTH, 0.06f, Simulation.ROAD_WIDTH, 0f, intersection);
                }
            }
            material = 0;

            if (qualityMode) {
                float focusX = simulation.driving ? simulation.player.x : simulation.characterX;
                float focusZ = simulation.driving ? simulation.player.z : simulation.characterZ;
                for (int x = -7; x <= 7; x++) {
                    for (int z = -7; z <= 7; z++) {
                        float ix = x * Simulation.ROAD_SPACING;
                        float iz = z * Simulation.ROAD_SPACING;
                        if (distanceSq(focusX, focusZ, ix, iz) > 125f * 125f) {
                            continue;
                        }
                        drawCrosswalk(ix, iz);
                        if (((x + z) & 1) == 0) {
                            drawStreetLight(ix + Simulation.ROAD_WIDTH * 0.78f, iz + Simulation.ROAD_WIDTH * 0.78f);
                            drawStreetLight(ix - Simulation.ROAD_WIDTH * 0.78f, iz - Simulation.ROAD_WIDTH * 0.78f);
                        }
                    }
                }
            }
        }

        private void drawCrosswalk(float x, float z) {
            int stripe = Color.rgb(214, 223, 226);
            for (int i = -3; i <= 3; i++) {
                float offset = i * 0.82f;
                drawBox(x + offset, 0.105f, z + Simulation.ROAD_WIDTH * 0.64f, 0.42f, 0.035f, 2.6f, 0f, stripe);
                drawBox(x + offset, 0.106f, z - Simulation.ROAD_WIDTH * 0.64f, 0.42f, 0.035f, 2.6f, 0f, stripe);
                drawBox(x + Simulation.ROAD_WIDTH * 0.64f, 0.107f, z + offset, 2.6f, 0.035f, 0.42f, 0f, stripe);
                drawBox(x - Simulation.ROAD_WIDTH * 0.64f, 0.108f, z + offset, 2.6f, 0.035f, 0.42f, 0f, stripe);
            }
        }

        private void drawStreetLight(float x, float z) {
            drawBox(x, 2.0f, z, 0.18f, 4.0f, 0.18f, 0f, Color.rgb(56, 61, 66));
            drawBox(x, 4.08f, z + 0.42f, 0.22f, 0.16f, 0.9f, 0f, Color.rgb(64, 69, 74));
            drawMesh(sphereMesh, x, 3.98f, z + 0.92f, 0.52f, 0.32f, 0.52f, 0f, 0f, 0f, Color.rgb(255, 234, 160));
        }

        private void drawTrafficLights() {
            float focusX = simulation.driving ? simulation.player.x : simulation.characterX;
            float focusZ = simulation.driving ? simulation.player.z : simulation.characterZ;
            int centerX = Math.round(focusX / Simulation.ROAD_SPACING);
            int centerZ = Math.round(focusZ / Simulation.ROAD_SPACING);
            for (int ix = centerX - 3; ix <= centerX + 3; ix++) {
                for (int iz = centerZ - 3; iz <= centerZ + 3; iz++) {
                    float x = ix * Simulation.ROAD_SPACING;
                    float z = iz * Simulation.ROAD_SPACING;
                    if (distanceSq(focusX, focusZ, x, z) > 118f * 118f) {
                        continue;
                    }
                    drawTrafficLight(x + Simulation.ROAD_WIDTH * 0.78f, z + Simulation.ROAD_WIDTH * 0.78f,
                            simulation.isHorizontalGreen());
                }
            }
        }

        private void drawTrafficLight(float x, float z, boolean horizontalGreen) {
            drawBox(x, 2.15f, z, 0.16f, 4.3f, 0.16f, 0f, Color.rgb(43, 48, 52));
            drawBox(x, 4.2f, z, 0.48f, 1.2f, 0.26f, 0f, Color.rgb(22, 27, 31));
            boolean green = horizontalGreen;
            drawMesh(sphereMesh, x, 4.55f, z - 0.14f, 0.18f, 0.18f, 0.18f, 0f, 0f, 0f,
                    green ? Color.rgb(34, 126, 58) : Color.rgb(255, 55, 42));
            drawMesh(sphereMesh, x, 4.2f, z - 0.14f, 0.18f, 0.18f, 0.18f, 0f, 0f, 0f,
                    green ? Color.rgb(225, 155, 35) : Color.rgb(155, 110, 32));
            drawMesh(sphereMesh, x, 3.85f, z - 0.14f, 0.18f, 0.18f, 0.18f, 0f, 0f, 0f,
                    green ? Color.rgb(24, 210, 86) : Color.rgb(82, 37, 34));
        }

        private void drawBuildings() {
            float focusX = simulation.driving ? simulation.player.x : simulation.characterX;
            float focusZ = simulation.driving ? simulation.player.z : simulation.characterZ;
            float drawRadius = qualityMode ? 190f : 135f;
            float windowRadius = qualityMode ? 92f : 0f;

            for (Building building : buildings) {
                float dx = building.x - focusX;
                float dz = building.z - focusZ;
                if (dx * dx + dz * dz > drawRadius * drawRadius) {
                    continue;
                }
                material = building.windowWarm ? 2 : 6;
                drawBox(building.x, building.height * 0.5f, building.z,
                        building.w, building.height, building.d, 0f, building.color);
                material = 0;
                drawBox(building.x, building.height + 0.2f, building.z,
                        building.w * 1.03f, 0.4f, building.d * 1.03f, 0f, Color.rgb(42, 50, 58));

                if (qualityMode && dx * dx + dz * dz < windowRadius * windowRadius) {
                    drawBox(building.x, 1.4f, building.z, building.w * 1.02f, 2.8f, building.d * 1.02f, 0f, Color.rgb(73, 76, 75));
                    material = 4;
                    drawBox(building.x, 1.4f, building.z - building.d * .512f, building.w * .7f, 2.2f, .08f, 0f, Color.rgb(74, 95, 103));
                    material = 0;
                    drawBox(building.x, 3f, building.z - building.d * .53f, building.w * .76f, .24f, .9f, 0f, building.windowWarm ? Color.rgb(87, 117, 111) : Color.rgb(140, 65, 51));
                    drawBox(building.x + building.w * .2f, building.height + .8f, building.z, 3f, 1.2f, 3f, 0f, Color.rgb(119, 124, 122));
                }
            }
        }

        private void drawGroundShadows() {
            shadowPass = true;
            GLES20.glDepthMask(false);
            float fx = simulation.driving ? simulation.player.x : simulation.characterX;
            float fz = simulation.driving ? simulation.player.z : simulation.characterZ;
            for (Building b : buildings) {
                if (distanceSq(fx, fz, b.x, b.z) < 140f * 140f) {
                    drawBox(b.x, b.height * .5f, b.z, b.w, b.height, b.d, 0f, Color.BLACK);
                }
            }
            shadowPass = false;
            GLES20.glDepthMask(true);
        }

        private void drawWindows(Building b) {
            int warm = b.windowWarm ? Color.rgb(255, 218, 116) : Color.rgb(130, 225, 255);
            for (float y = 3f; y < b.height - 1.5f; y += 4.3f) {
                drawBox(b.x - b.w * 0.5f - 0.04f, y, b.z, 0.08f, 0.75f, b.d * 0.58f, 0f, warm);
                drawBox(b.x + b.w * 0.5f + 0.04f, y, b.z, 0.08f, 0.75f, b.d * 0.58f, 0f, warm);
                drawBox(b.x, y, b.z - b.d * 0.5f - 0.04f, b.w * 0.58f, 0.75f, 0.08f, 0f, warm);
                drawBox(b.x, y, b.z + b.d * 0.5f + 0.04f, b.w * 0.58f, 0.75f, 0.08f, 0f, warm);
            }
        }

        private void drawModeMarkers() {
            if (simulation.mode == MODE_RACE) {
                for (int i = 0; i < simulation.checkpoints.length; i++) {
                    Point checkpoint = simulation.checkpoints[i];
                    int color = i == simulation.checkpointIndex ? Color.rgb(60, 232, 255) : Color.rgb(30, 115, 135);
                    float height = i == simulation.checkpointIndex ? 9f : 4f;
                    drawBox(checkpoint.x, height * 0.5f, checkpoint.z, 6.5f, height, 6.5f, 45f, color);
                }
            } else if (simulation.mode == MODE_DRIFT) {
                drawBox(0f, 0.24f, -68f, 58f, 0.28f, 58f, 0f, Color.rgb(118, 100, 24));
                drawBox(0f, 4.5f, -68f, 5f, 9f, 5f, 45f, Color.rgb(255, 216, 58));
            } else if (simulation.mode == MODE_TAXI) {
                Point target = simulation.taxiPassenger ? simulation.taxiDrop : simulation.taxiPickup;
                int color = simulation.taxiPassenger ? Color.rgb(74, 255, 130) : Color.rgb(255, 218, 66);
                drawBox(target.x, 5f, target.z, 6f, 10f, 6f, 45f, color);
            } else if (simulation.mode == Simulation.MODE_MISSION) {
                Point target = simulation.missionRoute[simulation.missionStep];
                drawBox(target.x, 5f, target.z, 6f, 10f, 6f, 45f, Color.rgb(255, 122, 62));
            }
        }

        private void drawTraffic() {
            for (TrafficCar car : simulation.traffic) {
                if (!car.occupied) {
                    drawCar(car, car.color, false);
                }
            }
        }

        private void drawPedestrians() {
            float focusX = simulation.driving ? simulation.player.x : simulation.characterX;
            float focusZ = simulation.driving ? simulation.player.z : simulation.characterZ;
            for (Pedestrian pedestrian : simulation.pedestrians) {
                if (distanceSq(focusX, focusZ, pedestrian.x, pedestrian.z) < 105f * 105f) {
                    drawPedestrian(pedestrian);
                }
            }
        }

        private void drawPedestrian(Pedestrian pedestrian) {
            float yawDeg = (float) Math.toDegrees(pedestrian.yaw);
            float swing = (float) Math.sin(pedestrian.walkCycle) * 0.45f;
            int jacket = pedestrian.color;
            int skin = Color.rgb(224, 166, 116);
            drawHumanBox(pedestrian.x, pedestrian.z, yawDeg, 0f, 0.78f, 0f, 0.42f, 0.82f, 0.25f, 0f, 0f, 0f, jacket);
            drawHumanMesh(sphereMesh, pedestrian.x, pedestrian.z, yawDeg, 0f, 1.36f, 0.02f,
                    0.29f, 0.29f, 0.27f, 0f, 0f, 0f, skin);
            drawHumanBox(pedestrian.x, pedestrian.z, yawDeg, -0.25f, 0.7f, 0f, 0.1f, 0.6f, 0.1f, 0f, swing * 16f, 0f, skin);
            drawHumanBox(pedestrian.x, pedestrian.z, yawDeg, 0.25f, 0.7f, 0f, 0.1f, 0.6f, 0.1f, 0f, -swing * 16f, 0f, skin);
            drawHumanBox(pedestrian.x, pedestrian.z, yawDeg, -0.13f, 0.25f, 0f, 0.13f, 0.58f, 0.13f, 0f, -swing * 22f, 0f, Color.rgb(28, 35, 48));
            drawHumanBox(pedestrian.x, pedestrian.z, yawDeg, 0.13f, 0.25f, 0f, 0.13f, 0.58f, 0.13f, 0f, swing * 22f, 0f, Color.rgb(28, 35, 48));
        }

        private void drawProjectiles() {
            for (Projectile projectile : simulation.projectiles) {
                drawMesh(sphereMesh, projectile.x, 1.2f, projectile.z, 0.24f, 0.24f, 0.24f,
                        0f, 0f, 0f, Color.rgb(78, 238, 255));
            }
        }

        private void drawCar(Car car, int color, boolean playerCar) {
            float fx = simulation.driving ? simulation.player.x : simulation.characterX;
            float fz = simulation.driving ? simulation.player.z : simulation.characterZ;
            if (!playerCar && !menuPaused && distanceSq(fx, fz, car.x, car.z) > 130f * 130f) return;
            float yaw = (float)Math.toDegrees(car.yaw);
            float roll = clamp(-car.steerVisual * 1.8f - car.slip * .3f, -3f, 3f);
            float pitch = clamp(-car.accel * .035f, -2f, 2f);
            float y = .86f + car.suspension;
            int paint = playerCar ? car.paintColor : color;
            float w = car.kind == Car.KIND_NEXIA ? 1.96f : 2.14f;
            float length = car.kind == Car.KIND_CAMRY ? 5.05f : car.kind == Car.KIND_NEXIA ? 4.35f : 4.72f;
            float cabinHeight = car.kind == Car.KIND_SPORT ? .62f : .76f;

            material = 3;
            drawMesh(bodyMesh, car.x, y, car.z, w, .82f, length, yaw, pitch, roll, paint);
            material = 4;
            drawLocalMesh(car, cabinMesh, 0f, y + .60f, -.16f, w * .97f, cabinHeight, 2.75f, 0f, pitch, roll, Color.rgb(35, 48, 56));
            material = 3;
            drawLocalMesh(car, bodyMesh, 0f, y + .60f + cabinHeight * .46f, -.18f,
                    w * .73f, .09f, 1.38f, 0f, pitch, roll, paint);
            material = 0;
            for (int side : new int[]{-1, 1}) {
                drawLocalBox(car, side*w*.46f, y+.57f, -.1f, .055f, cabinHeight*.8f, .14f, 0f, pitch, side*13f, Color.rgb(22,25,27));
                drawLocalMesh(car, bodyMesh, side*w*.56f, y+.47f, .77f, .27f,.16f,.3f, 0f,pitch,roll,paint);
                drawLocalBox(car, side*w*.49f, y+.13f, -.34f, .04f,.055f,.23f, 0f,0f,0f,Color.rgb(181,185,187));
                drawLocalBox(car, side*w*.475f, y-.27f, -.05f, .045f,.11f,2.6f, 0f,0f,0f,Color.rgb(29,32,35));
            }
            float axleZ = length * .30f;
            drawWheel(car, -w*.475f, .54f, axleZ, car.steerVisual*25f);
            drawWheel(car, w*.475f, .54f, axleZ, car.steerVisual*25f);
            drawWheel(car, -w*.475f, .54f, -axleZ, 0f);
            drawWheel(car, w*.475f, .54f, -axleZ, 0f);

            material = 3;
            drawLocalBox(car, 0f,y-.08f,length*.496f,w*.48f,.23f,.05f,0f,0f,0f,Color.rgb(28,31,34));
            for (int j=0;j<4;j++)
                drawLocalBox(car, 0f,y-.16f+j*.055f,length*.504f,w*.48f,.015f,.02f,0f,0f,0f,Color.rgb(142,148,151));
            material = 0;
            for (int side:new int[]{-1,1}) {
                drawLocalBox(car,side*w*.32f,y+.07f,length*.485f,w*.23f,.13f,.07f,side*-12f,0f,0f,Color.rgb(227,239,246));
                drawLocalBox(car,side*w*.33f,y+.04f,-length*.487f,w*.24f,.13f,.07f,side*10f,0f,0f,Color.rgb(car.brakeGlow>.05f?255:169,26,32));
                drawLocalBox(car,side*w*.33f,y+.09f,-length*.494f,w*.21f,.035f,.02f,0f,0f,0f,Color.rgb(249,79,69));
            }
            drawLocalBox(car,0f,y-.15f,-length*.494f,.54f,.16f,.025f,Color.rgb(229,233,229));
            drawLocalBox(car,0f,y-.15f,-length*.50f,.29f,.035f,.01f,Color.rgb(33,39,42));
            drawLocalBox(car,0f,y-.33f,-length*.465f,w*.76f,.13f,.12f,Color.rgb(24,27,29));
            material = 3;
            drawLocalMesh(car,wheelMesh,-.68f,y-.39f,-length*.48f,.16f,.16f,.22f,90f,0f,0f,Color.rgb(153,157,161));
            material = 0;
            if(car.police) {
                drawLocalBox(car,0f,y+1.07f,-.2f,1.08f,.08f,.22f,Color.rgb(27,30,34));
                drawLocalBox(car,-.3f,y+1.15f,-.2f,.42f,.14f,.22f,Color.rgb(230,35,40));
                drawLocalBox(car,.3f,y+1.15f,-.2f,.42f,.14f,.22f,Color.rgb(35,94,244));
            }
            if (playerCar && simulation.doorOpen > .03f) {
                drawLocalDoor(car, -w*.58f, y+.28f, .2f, yaw-65f*simulation.doorOpen, paint);
            }
        }

        private void drawLocalBox(Car car, float lx, float y, float lz, float sx, float sy, float sz, int color) {
            drawLocalBox(car, lx, y, lz, sx, sy, sz, 0f, 0f, 0f, color);
        }

        private void drawLocalBox(Car car, float lx, float y, float lz, float sx, float sy, float sz,
                                  float yawOffsetDeg, float pitchDeg, float rollDeg, int color) {
            float sin = (float) Math.sin(car.yaw);
            float cos = (float) Math.cos(car.yaw);
            float wx = car.x + lx * cos + lz * sin;
            float wz = car.z - lx * sin + lz * cos;
            drawBoxAdvanced(wx, y, wz, sx, sy, sz, (float) Math.toDegrees(car.yaw) + yawOffsetDeg, pitchDeg, rollDeg, color);
        }

        private void drawWheel(Car car, float lx, float y, float lz, float steerDeg) {
            drawLocalMesh(car, wheelMesh, lx, y, lz, .27f, .86f, .86f, steerDeg, 0f, 0f, Color.rgb(17, 18, 20));
            material = 3;
            drawLocalMesh(car, wheelMesh, lx, y, lz, .29f, .63f, .63f, steerDeg, 0f, 0f, Color.rgb(137, 143, 146));
            drawLocalMesh(car, wheelMesh, lx, y, lz, .305f, .51f, .51f, steerDeg, 0f, 0f, Color.rgb(34, 38, 40));
            for(int i=0;i<5;i++) {
                float a=car.wheelSpin+i*(float)Math.PI*2f/5;
                drawLocalBox(car,lx,y+(float)Math.sin(a)*.16f,lz+(float)Math.cos(a)*.16f,
                        .32f,.07f,.30f,steerDeg,(float)-Math.toDegrees(a),0f,Color.rgb(192,198,201));
            }
            material = 0;
        }

        private void drawLocalMesh(Car car, Mesh mesh, float lx, float y, float lz, float sx, float sy, float sz,
                                   float yawOffsetDeg, float pitchDeg, float rollDeg, int color) {
            float sin = (float) Math.sin(car.yaw);
            float cos = (float) Math.cos(car.yaw);
            float wx = car.x + lx * cos + lz * sin;
            float wz = car.z - lx * sin + lz * cos;
            drawMesh(mesh, wx, y, wz, sx, sy, sz, (float) Math.toDegrees(car.yaw) + yawOffsetDeg, pitchDeg, rollDeg, color);
        }

        private void drawLocalDoor(Car car, float lx, float y, float lz, float yawDeg, int color) {
            float sin = (float) Math.sin(car.yaw);
            float cos = (float) Math.cos(car.yaw);
            float wx = car.x + lx * cos + lz * sin;
            float wz = car.z - lx * sin + lz * cos;
            drawBox(wx, y, wz, 0.16f, 0.78f, 1.58f, yawDeg, adjust(color, 1.15f));
        }

        private void drawCharacter(float x, float z) {
            float yawDeg = (float) Math.toDegrees(simulation.walkYaw);
            float swing = (float) Math.sin(simulation.walkCycle) * simulation.walkBlend;
            float counter = (float) Math.cos(simulation.walkCycle) * simulation.walkBlend;
            float bob = Math.abs(counter) * 0.08f;
            int jacket = Color.rgb(42, 185, 225);
            int denim = Color.rgb(34, 42, 56);
            int skin = Color.rgb(235, 184, 132);

            drawBox(x, 0.04f, z, 0.85f, 0.06f, 0.55f, yawDeg, Color.argb(100, 0, 0, 0));
            drawHumanMesh(bodyMesh, x, z, yawDeg, 0f, .94f + bob, 0f, .48f, .66f, .28f, 0f, 0f, swing * 4f, jacket);
            drawHumanMesh(sphereMesh, x, z, yawDeg, 0f, 1.27f + bob, .01f, .14f, .18f, .14f, 0f, 0f, 0f, skin);
            drawHumanMesh(sphereMesh, x, z, yawDeg, 0f, 1.39f + bob, 0.03f, 0.34f, 0.34f, 0.32f, 0f, 0f, 0f, skin);
            drawHumanBox(x, z, yawDeg, 0f, 1.6f + bob, -0.04f, 0.36f, 0.12f, 0.28f, 0f, 0f, 0f, Color.rgb(38, 27, 22));
            drawHumanBox(x, z, yawDeg, -.06f, 1.42f + bob, .171f, .046f, .034f, .027f, 0f, 0f, 0f, Color.WHITE);
            drawHumanBox(x, z, yawDeg, .06f, 1.42f + bob, .171f, .046f, .034f, .027f, 0f, 0f, 0f, Color.WHITE);
            drawHumanBox(x, z, yawDeg, -.06f, 1.42f + bob, .185f, .02f, .024f, .01f, 0f, 0f, 0f, Color.rgb(20, 38, 42));
            drawHumanBox(x, z, yawDeg, .06f, 1.42f + bob, .185f, .02f, .024f, .01f, 0f, 0f, 0f, Color.rgb(20, 38, 42));
            for(int side:new int[]{-1,1}) {
                drawHumanBox(x,z,yawDeg,side*.255f,1.04f+bob,0f,.16f,.44f,.17f,0f,side*swing*22f,side*5f,jacket);
                drawHumanBox(x,z,yawDeg,side*.28f,.75f+bob,side*swing*.10f,.12f,.33f,.13f,0f,side*swing*22f,0f,skin);
                drawHumanBox(x,z,yawDeg,side*.28f,.57f+bob,side*swing*.10f,.12f,.15f,.1f,0f,0f,0f,skin);
            }
            drawHumanBox(x, z, yawDeg, -0.15f, 0.31f, 0.03f, 0.16f, 0.72f, 0.14f, 0f, -swing * 26f, 0f, denim);
            drawHumanBox(x, z, yawDeg, 0.15f, 0.31f, 0.03f, 0.16f, 0.72f, 0.14f, 0f, swing * 26f, 0f, denim);
            drawHumanBox(x, z, yawDeg, -0.15f, .08f, 0.10f, 0.20f, 0.12f, 0.30f, 0f, 0f, 0f, Color.rgb(18, 18, 20));
            drawHumanBox(x, z, yawDeg, 0.15f, .08f, 0.10f, 0.20f, 0.12f, 0.30f, 0f, 0f, 0f, Color.rgb(18, 18, 20));
            int gadgetColor = simulation.weaponSlot == 1 ? Color.rgb(255, 206, 76) :
                    (simulation.weaponSlot == 2 ? Color.rgb(164, 185, 198) : Color.rgb(78, 238, 255));
            drawHumanBox(x, z, yawDeg, .28f, .60f + bob, .15f, .10f, .10f, .30f, 0f, -swing * 10f, 0f, gadgetColor);
        }

        private void drawHumanBox(float x, float z, float yawDeg, float lx, float y, float lz,
                                  float sx, float sy, float sz, float yawOffsetDeg, float pitchDeg, float rollDeg, int color) {
            drawHumanMesh(sphereMesh, x, z, yawDeg, lx, y, lz, sx, sy, sz, yawOffsetDeg, pitchDeg, rollDeg, color);
        }

        private void drawHumanMesh(Mesh mesh, float x, float z, float yawDeg, float lx, float y, float lz,
                                   float sx, float sy, float sz, float yawOffsetDeg, float pitchDeg, float rollDeg, int color) {
            float yaw = (float) Math.toRadians(yawDeg);
            float sin = (float) Math.sin(yaw);
            float cos = (float) Math.cos(yaw);
            float wx = x + lx * cos + lz * sin;
            float wz = z - lx * sin + lz * cos;
            drawMesh(mesh, wx, y, wz, sx, sy, sz, yawDeg + yawOffsetDeg, pitchDeg, rollDeg, color);
        }

        private void drawBox(float x, float y, float z, float sx, float sy, float sz, float yawDeg, int color) {
            drawBoxAdvanced(x, y, z, sx, sy, sz, yawDeg, 0f, 0f, color);
        }

        private void drawBoxAdvanced(float x, float y, float z, float sx, float sy, float sz,
                                     float yawDeg, float pitchDeg, float rollDeg, int color) {
            drawMesh(cube, x, y, z, sx, sy, sz, yawDeg, pitchDeg, rollDeg, color);
        }

        private void drawMesh(Mesh mesh, float x, float y, float z, float sx, float sy, float sz,
                              float yawDeg, float pitchDeg, float rollDeg, int color) {
            Matrix.setIdentityM(model, 0);
            Matrix.translateM(model, 0, x, y, z);
            if (yawDeg != 0f) {
                Matrix.rotateM(model, 0, yawDeg, 0f, 1f, 0f);
            }
            if (pitchDeg != 0f) {
                Matrix.rotateM(model, 0, pitchDeg, 1f, 0f, 0f);
            }
            if (rollDeg != 0f) {
                Matrix.rotateM(model, 0, rollDeg, 0f, 0f, 1f);
            }
            Matrix.scaleM(model, 0, sx, sy, sz);
            if (shadowPass) {
                Matrix.multiplyMM(shadowModel, 0, shadowMatrix, 0, model, 0);
                System.arraycopy(shadowModel, 0, model, 0, 16);
            }
            if(collecting) {
                int mat=shadowPass?5:material;
                long key=((long)mat<<32)|(color&0xffffffffL);
                ArrayList<Float> out=collected.get(key);
                if(out==null){out=new ArrayList<>();collected.put(key,out);}
                float[] data=mesh.vertices;
                for(int i=0;i<data.length;i+=6) {
                    float px=data[i],py=data[i+1],pz=data[i+2];
                    out.add(model[0]*px+model[4]*py+model[8]*pz+model[12]);
                    out.add(model[1]*px+model[5]*py+model[9]*pz+model[13]);
                    out.add(model[2]*px+model[6]*py+model[10]*pz+model[14]);
                    float nx=data[i+3]/(sx*sx),ny=data[i+4]/(sy*sy),nz=data[i+5]/(sz*sz);
                    float xN=model[0]*nx+model[4]*ny+model[8]*nz;
                    float yN=model[1]*nx+model[5]*ny+model[9]*nz;
                    float zN=model[2]*nx+model[6]*ny+model[10]*nz;
                    float len=(float)Math.sqrt(xN*xN+yN*yN+zN*zN);
                    out.add(len>.00001f?xN/len:0f);out.add(len>.00001f?yN/len:1f);out.add(len>.00001f?zN/len:0f);
                }
                return;
            }
            Matrix.multiplyMM(mvp, 0, viewProjection, 0, model, 0);

            GLES20.glUniform3f(uNormalScale, 1f/(sx*sx), 1f/(sy*sy), 1f/(sz*sz));
            GLES20.glUniform1i(uMaterial, shadowPass ? 5 : material);
            GLES20.glUniformMatrix4fv(uMvp, 1, false, mvp, 0);
            GLES20.glUniformMatrix4fv(uModel, 1, false, model, 0);
            GLES20.glUniform4f(
                    uColor,
                    Color.red(color) / 255f,
                    Color.green(color) / 255f,
                    Color.blue(color) / 255f,
                    Color.alpha(color) / 255f
            );
            mesh.draw(aPosition, aNormal);
        }

        private void buildCity() {
            buildings.clear();
            for (int gx = -7; gx < 7; gx++) {
                for (int gz = -7; gz < 7; gz++) {
                    float minX = gx * Simulation.ROAD_SPACING + Simulation.ROAD_WIDTH * 0.5f + 3.2f;
                    float maxX = (gx + 1) * Simulation.ROAD_SPACING - Simulation.ROAD_WIDTH * 0.5f - 3.2f;
                    float minZ = gz * Simulation.ROAD_SPACING + Simulation.ROAD_WIDTH * 0.5f + 3.2f;
                    float maxZ = (gz + 1) * Simulation.ROAD_SPACING - Simulation.ROAD_WIDTH * 0.5f - 3.2f;
                    float cx = (minX + maxX) * 0.5f;
                    float cz = (minZ + maxZ) * 0.5f;
                    if (Math.abs(cx) < 32f && Math.abs(cz) < 32f) {
                        continue;
                    }
                    if (Simulation.isPark(cx, cz)) {
                        continue;
                    }
                    int h = hash(gx, gz);
                    float insetX = 0.5f + h % 4;
                    float insetZ = 0.5f + (h / 7) % 4;
                    Building b = new Building();
                    b.x = cx;
                    b.z = cz;
                    b.w = Math.max(8f, maxX - minX - insetX);
                    b.d = Math.max(8f, maxZ - minZ - insetZ);
                    b.height = 7f + (h % 28);
                    int[] facadeColors = {Color.rgb(159, 166, 164), Color.rgb(180, 175, 158),
                            Color.rgb(147, 91, 76), Color.rgb(126, 148, 153), Color.rgb(180, 185, 183)};
                    b.color = facadeColors[h % facadeColors.length];
                    b.windowWarm = (h & 2) == 0;
                    buildings.add(b);
                }
            }
        }

        private int createProgram(String vertex, String fragment) {
            int vertexShader = compileShader(GLES20.GL_VERTEX_SHADER, vertex);
            int fragmentShader = compileShader(GLES20.GL_FRAGMENT_SHADER, fragment);
            int program = GLES20.glCreateProgram();
            GLES20.glAttachShader(program, vertexShader);
            GLES20.glAttachShader(program, fragmentShader);
            GLES20.glLinkProgram(program);
            int[] linkStatus = new int[1];
            GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, linkStatus, 0);
            if (linkStatus[0] == 0) {
                String error = GLES20.glGetProgramInfoLog(program);
                GLES20.glDeleteProgram(program);
                throw new IllegalStateException(error);
            }
            return program;
        }

        private int compileShader(int type, String source) {
            int shader = GLES20.glCreateShader(type);
            GLES20.glShaderSource(shader, source);
            GLES20.glCompileShader(shader);
            int[] compiled = new int[1];
            GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, compiled, 0);
            if (compiled[0] == 0) {
                String error = GLES20.glGetShaderInfoLog(shader);
                GLES20.glDeleteShader(shader);
                throw new IllegalStateException(error);
            }
            return shader;
        }
    }

        private static final class Simulation {
            static final float WORLD_LIMIT = 240f;
            static final float ROAD_SPACING = 34f;
            static final float ROAD_WIDTH = 9.2f;
        static final int MODE_MISSION = 5;
        final Car player = new Car();
        final Car police = new Car();
        final ArrayList<Car> policeUnits = new ArrayList<>();
        final ArrayList<TrafficCar> traffic = new ArrayList<>();
        final ArrayList<Pedestrian> pedestrians = new ArrayList<>();
        final ArrayList<Projectile> projectiles = new ArrayList<>();
        final Point[] checkpoints = new Point[]{
                new Point(0f, 0f),
                new Point(68f, 0f),
                new Point(102f, 68f),
                new Point(-34f, 102f),
                new Point(-68f, -68f),
                new Point(136f, -102f),
                new Point(136f, 34f),
                new Point(0f, 68f)
        };
        final Point taxiPickup = new Point(68f, -68f);
        final Point taxiDrop = new Point(-102f, 102f);
        final Point[] missionRoute = new Point[]{
                new Point(34f, 0f), new Point(102f, 34f), new Point(102f, 102f), new Point(-34f, 102f)
        };
        float characterX;
        float characterZ;
        float walkYaw;
        float walkCycle;
        float walkBlend;
        float doorOpen;
        float nitro;
        float health;
        float driftScore;
        float totalScore;
        float raceTimer;
        float taxiTimer;
        float survivalTimer;
        int mode;
        int checkpointIndex;
        int lap;
        int missionStep;
        int weaponSlot;
        int weaponAmmo;
        int wanted;
        int gear = 3;
        float trafficClock;
        float weaponCooldown;
        boolean driving;
        boolean lastDoor;
        boolean lastMode;
        boolean lastWeapon;
        boolean lastSwapWeapon;
        boolean taxiPassenger;
        String message = "Еркін қала. РЕЖИМ арқылы тапсырма таңда.";
        float messageTimer;

        void reset() {
            player.x = 0f;
            player.z = -8f;
            player.kind = Car.KIND_COBALT;
            player.paintColor = Color.rgb(160, 176, 184);
            player.police = false;
            player.yaw = 0f;
            player.speed = 0f;
            player.slip = 0f;
            player.wheelSpin = 0f;
            player.steerVisual = 0f;
            player.accel = 0f;
            player.suspension = 0f;
            player.brakeGlow = 0f;
            police.x = -95f;
            police.z = -95f;
            police.kind = Car.KIND_SPORT;
            police.paintColor = Color.rgb(32, 78, 255);
            police.police = true;
            police.yaw = 0f;
            police.speed = 0f;
            police.wheelSpin = 0f;
            policeUnits.clear();
            for (int i = 0; i < 2; i++) {
                Car unit = new Car();
                unit.kind = Car.KIND_SPORT;
                unit.paintColor = Color.rgb(32, 78, 255);
                unit.police = true;
                unit.x = player.x + (i == 0 ? 92f : -92f);
                unit.z = player.z + (i == 0 ? 68f : -68f);
                unit.yaw = i == 0 ? (float) Math.PI : 0f;
                unit.speed = 0f;
                policeUnits.add(unit);
            }
            characterX = player.x - 2.6f;
            characterZ = player.z - 1.5f;
            walkYaw = 0f;
            walkCycle = 0f;
            walkBlend = 0f;
            driving = true;
            doorOpen = 0f;
            nitro = 1f;
            health = 1f;
            driftScore = 0f;
            totalScore = 0f;
            raceTimer = 0f;
            taxiTimer = 80f;
            survivalTimer = 0f;
            mode = 0;
            checkpointIndex = 0;
            lap = 0;
            missionStep = 0;
            weaponSlot = 0;
            weaponAmmo = 6;
            wanted = 0;
            gear = 3;
            trafficClock = 0f;
            weaponCooldown = 0f;
            taxiPassenger = false;
            lastDoor = false;
            lastMode = false;
            lastWeapon = false;
            lastSwapWeapon = false;
            message = "Еркін қала: жарыс, дрифт немесе жаяу режим.";
            messageTimer = 4f;
            makeTraffic();
            makePedestrians();
            pickTaxiTargets(7);
        }

        void update(Controls c, float dt, float sensitivity) {
            if (c.door && !lastDoor) {
                toggleDoor();
            }
            if (c.mode && !lastMode) {
                mode = (mode + 1) % 6;
                resetMode();
            }
            if (c.swapWeapon && !lastSwapWeapon && !driving) {
                weaponSlot = (weaponSlot + 1) % 3;
                show("Құрал ауысты: " + weaponName());
            }
            if (c.weapon && !lastWeapon && !driving) {
                fireWeapon();
            }
            lastDoor = c.door;
            lastMode = c.mode;
            lastWeapon = c.weapon;
            lastSwapWeapon = c.swapWeapon;
            doorOpen = approach(doorOpen, driving ? 0f : 1f, dt * 3.4f);
            weaponCooldown = Math.max(0f, weaponCooldown - dt);

            if (driving) {
                updateDriving(c, dt, sensitivity);
            } else {
                updateWalking(c, dt);
            }
            updateTraffic(dt);
            updatePedestrians(dt);
            updateProjectiles(dt);
            updateMode(dt, c);
            if (messageTimer > 0f) {
                messageTimer -= dt;
            }
        }

        private void updateDriving(Controls c, float dt, float sensitivity) {
            if(c.gearRequest >= 0 && c.gearRequest <= 3 && c.gearRequest != gear) {
                if(Math.abs(player.speed) < .5f) {gear = c.gearRequest; player.speed = 0f;}
                else show("Берілісті ауыстыру үшін тоқта.");
            }
            boolean road = isRoad(player.x, player.z);
            float oldSpeed = player.speed;
            float engine = 0f;
            float grip = road ? 1f : 0.58f;
            if (c.drift) {
                grip *= 0.56f;
            }
            if (c.throttle && (gear == 3 || gear == 1) && !c.brake) {
                engine += (road ? 6.8f : 3.6f) * (gear == 1 ? -.65f : 1f);
            }
            boolean boosting = gear == 3 && c.nitro && c.throttle && !c.brake && nitro > 0.02f;
            if (boosting) {
                engine += 9f;
                nitro = Math.max(0f, nitro - dt * 0.38f);
            } else {
                nitro = Math.min(1f, nitro + dt * (road ? 0.12f : 0.07f));
            }
            player.speed += engine * dt;
            player.speed -= player.speed * Math.abs(player.speed) * (road ? 0.0022f : 0.012f) * dt;
            if(c.brake || gear == 0) player.speed = approach(player.speed, 0f, dt * 12f);
            if (!c.throttle && !c.brake) {
                player.speed = approach(player.speed, 0f, dt * (road ? .6f : 2.4f));
            }
            float topSpeed = boosting ? 74f : (road ? 54f : 26f);
            player.speed = clamp(player.speed, -10f, topSpeed);
            // The chase camera faces +Z: its screen-right vector is local -X.
            float turn = -c.steer * sensitivity;
            player.steerVisual = approach(player.steerVisual, turn, dt * 6.5f);
            float steeringAngle = player.steerVisual * .48f / (1f + Math.abs(player.speed) * .045f);
            player.yaw += player.speed / 2.85f * (float)Math.tan(steeringAngle) * dt * (c.drift ? 1.2f : 1f);
            if (c.drift && road && Math.abs(player.speed) > 11f) {
                player.slip += player.steerVisual * Math.abs(player.speed) * dt * 0.92f;
                driftScore += Math.abs(turn) * Math.abs(player.speed) * dt * 7f;
            }
            player.slip = approach(player.slip, 0f, dt * (5.5f + grip * 7.5f));

            float forwardX = (float) Math.sin(player.yaw);
            float forwardZ = (float) Math.cos(player.yaw);
            float rightX = (float) Math.cos(player.yaw);
            float rightZ = -(float) Math.sin(player.yaw);
            float nextX = player.x + (forwardX * player.speed + rightX * player.slip) * dt;
            float nextZ = player.z + (forwardZ * player.speed + rightZ * player.slip) * dt;
            nextX = clamp(nextX, -WORLD_LIMIT, WORLD_LIMIT);
            nextZ = clamp(nextZ, -WORLD_LIMIT, WORLD_LIMIT);
            if (isDriveable(nextX, nextZ)) {
                player.x = nextX;
                player.z = nextZ;
            } else {
                player.speed *= -0.22f;
                player.slip *= -0.4f;
                player.suspension = 0.12f;
            }

            for (TrafficCar car : traffic) {
                if (distanceSq(player.x, player.z, car.x, car.z) < 3.4f * 3.4f) {
                    player.speed *= -0.3f;
                    player.suspension = 0.1f;
                }
            }

            player.accel = (player.speed - oldSpeed) / Math.max(0.001f, dt);
            player.wheelSpin += player.speed * dt * 4.6f;
            player.brakeGlow = approach(player.brakeGlow, c.brake ? 1f : 0f, dt * 5.5f);
            float targetSuspension = (float) Math.sin(player.wheelSpin * 0.28f) * clamp(Math.abs(player.speed) / 70f, 0f, 1f) * 0.035f;
            if (!road) {
                targetSuspension += (float) Math.sin(player.wheelSpin * 0.73f) * 0.055f;
            }
            player.suspension = approach(player.suspension, targetSuspension, dt * 1.2f);
        }

        private void updateWalking(Controls c, float dt) {
            float dx = c.walkX;
            float dz = c.walkZ;
            float length = (float) Math.sqrt(dx * dx + dz * dz);
            if (length > 1f) {
                dx /= length;
                dz /= length;
            }
            if (length > 0.08f) {
                walkYaw = (float) Math.atan2(dx, dz);
                walkCycle += dt * 9.5f * clamp(length, 0.2f, 1f);
            }
            walkBlend = approach(walkBlend, Math.min(1f, length), dt * 7f);
            float nextX = clamp(characterX + dx * 6.2f * dt, -WORLD_LIMIT, WORLD_LIMIT);
            float nextZ = clamp(characterZ + dz * 6.2f * dt, -WORLD_LIMIT, WORLD_LIMIT);
            if (isWalkable(nextX, nextZ)) {
                characterX = nextX;
                characterZ = nextZ;
            }
        }

        private void updateMode(float dt, Controls c) {
            if (mode == 1) {
                raceTimer += dt;
                Point checkpoint = checkpoints[checkpointIndex];
                if (distanceSq(player.x, player.z, checkpoint.x, checkpoint.z) < 7.8f * 7.8f) {
                    checkpointIndex++;
                    totalScore += 90f;
                    if (checkpointIndex >= checkpoints.length) {
                        checkpointIndex = 0;
                        lap++;
                        totalScore += Math.max(100f, 600f - raceTimer * 10f);
                        raceTimer = 0f;
                        show("Айналым аяқталды. Қарқынды сақта.");
                    } else {
                        show("Бақылау нүктесі " + checkpointIndex + "/" + checkpoints.length);
                    }
                }
            } else if (mode == 2) {
                if (distanceSq(player.x, player.z, 0f, -68f) < 34f * 34f && c.drift && Math.abs(player.speed) > 11f) {
                    totalScore += dt * 24f;
                    driftScore += dt * Math.abs(player.speed) * 9f;
                }
            } else if (mode == 3) {
                survivalTimer += dt;
                updatePolice(dt);
                for (Car unit : policeUnits) {
                    updatePoliceUnit(unit, dt);
                }
            } else if (mode == 4) {
                taxiTimer -= dt;
                if (taxiTimer <= 0f) {
                    totalScore = Math.max(0f, totalScore - 120f);
                    taxiPassenger = false;
                    taxiTimer = 80f;
                    pickTaxiTargets((int) totalScore + lap + 13);
                    show("Уақыт бітті. Жаңа тапсырыс берілді.");
                }
                if (!taxiPassenger && distanceSq(player.x, player.z, taxiPickup.x, taxiPickup.z) < 8f * 8f) {
                    taxiPassenger = true;
                    taxiTimer += 22f;
                    show("Жолаушы отырды. Жеткізу нүктесіне бар.");
                } else if (taxiPassenger && distanceSq(player.x, player.z, taxiDrop.x, taxiDrop.z) < 8f * 8f) {
                    float reward = 220f + taxiTimer * 5f;
                    totalScore += reward;
                    taxiPassenger = false;
                    taxiTimer = 80f;
                    pickTaxiTargets((int) reward + lap + 31);
                    show("Drop-off complete. +" + Math.round(reward));
                }
            } else if (mode == MODE_MISSION) {
                Point target = missionRoute[missionStep];
                if (driving && distanceSq(player.x, player.z, target.x, target.z) < 8.5f * 8.5f) {
                    missionStep++;
                    totalScore += 180f;
                    if (missionStep >= missionRoute.length) {
                        missionStep = 0;
                        lap++;
                        show("Қалалық жеткізу аяқталды. Сыйлық +180");
                    } else {
                        show("Келесі нүкте: " + (missionStep + 1) + "/" + missionRoute.length);
                    }
                }
            }
        }

        private void updatePolice(float dt) {
            updatePoliceUnit(police, dt);
        }

        private void updatePoliceUnit(Car unit, float dt) {
            float targetX = driving ? player.x : characterX;
            float targetZ = driving ? player.z : characterZ;
            float dx = targetX - unit.x;
            float dz = targetZ - unit.z;
            float distance = Math.max(0.1f, (float) Math.sqrt(dx * dx + dz * dz));
            unit.yaw = (float) Math.atan2(dx, dz);
            unit.speed = Math.min(38f, unit.speed + dt * 7f);
            unit.x += dx / distance * unit.speed * dt;
            unit.z += dz / distance * unit.speed * dt;
            unit.wheelSpin += unit.speed * dt * 4.1f;
            unit.steerVisual = approach(unit.steerVisual, 0f, dt * 4f);
            unit.brakeGlow = approach(unit.brakeGlow, 0f, dt * 3f);
            if (distance < 4.5f) {
                health = Math.max(0f, health - dt * 0.2f);
                wanted = Math.min(5, wanted + 1);
                player.speed *= 0.985f;
                if (health <= 0f) {
                    totalScore = Math.max(0f, totalScore - 250f);
                    health = 1f;
                    survivalTimer = 0f;
                    unit.x = player.x - 80f;
                    unit.z = player.z - 80f;
                    show("Ұсталдың. Қайта қашып көр.");
                    wanted = 0;
                }
            } else {
                totalScore += dt * 4f;
            }
        }

        private void resetMode() {
            checkpointIndex = 0;
            raceTimer = 0f;
            driftScore = 0f;
            survivalTimer = 0f;
            health = 1f;
            taxiTimer = 80f;
            taxiPassenger = false;
            police.x = player.x - 85f;
            police.z = player.z - 85f;
            police.speed = 0f;
            missionStep = 0;
            pickTaxiTargets(mode * 11 + lap + 3);
            if (mode == 0) {
                show("Еркін қала: көлік айда, жаяу жүр, қала зертте.");
            } else if (mode == 1) {
                show("Көшелік жарыс: көк бақылау нүктелерін жина.");
            } else if (mode == 2) {
                show("Дрифт аймағы: сары алаңда DRIFT басып ұпай жина.");
            } else if (mode == 3) {
                show("Полиция қууы: із кесушілерден ұзақ қаш.");
            } else if (mode == 4) {
                show("Такси асығысы: жолаушыны ал да жеткіз.");
            } else {
                show("Қала миссиясы: маршруттағы барлық нүктеге бар.");
            }
        }

        private void toggleDoor() {
            if (driving) {
                if (Math.abs(player.speed) > 4f) {
                    show("Есікті ашу үшін баяула.");
                    return;
                }
                float sideYaw = player.yaw - (float) Math.PI * 0.5f;
                characterX = player.x + (float) Math.sin(sideYaw) * 2.5f;
                characterZ = player.z + (float) Math.cos(sideYaw) * 2.5f;
                driving = false;
                player.speed = 0f;
                show("Есік ашылды. Жаяу басқару қосылды.");
            } else {
                if (distanceSq(characterX, characterZ, player.x, player.z) > 4.2f * 4.2f) {
                    TrafficCar nearby = nearestParkedCar();
                    if (nearby == null) {
                        show("Көлікке жақында.");
                        return;
                    }
                    player.x = nearby.x;
                    player.z = nearby.z;
                    player.yaw = nearby.yaw;
                    player.kind = nearby.kind;
                    player.paintColor = nearby.color;
                    nearby.occupied = true;
                    characterX = player.x - 2.6f;
                    characterZ = player.z - 1.5f;
                }
                driving = true;
                player.speed = 0f;
                show("Көлікке отырдың: " + carName(player.kind) + ". AUTO D");
            }
        }

        private void updateTraffic(float dt) {
            trafficClock += dt;
            for (TrafficCar car : traffic) {
                if (car.parked) {
                    continue;
                }
                float targetSpeed = car.speed;
                if (isRedForCar(car)) {
                    targetSpeed = 0f;
                }
                float actualSpeed = approach(car.currentSpeed, targetSpeed, dt * 5f);
                car.currentSpeed = actualSpeed;
                car.x += (float) Math.sin(car.yaw) * actualSpeed * dt;
                car.z += (float) Math.cos(car.yaw) * actualSpeed * dt;
                car.wheelSpin += actualSpeed * dt * 4.4f;
                car.steerVisual = approach(car.steerVisual, 0f, dt * 3.5f);
                if (car.x > WORLD_LIMIT + 15f) car.x = -WORLD_LIMIT - 15f;
                if (car.x < -WORLD_LIMIT - 15f) car.x = WORLD_LIMIT + 15f;
                if (car.z > WORLD_LIMIT + 15f) car.z = -WORLD_LIMIT - 15f;
                if (car.z < -WORLD_LIMIT - 15f) car.z = WORLD_LIMIT + 15f;
            }
        }

        private boolean isRedForCar(TrafficCar car) {
            boolean vertical = Math.abs(Math.sin(car.yaw)) < 0.5f;
            float along = vertical ? car.z : car.x;
            float distance = Math.abs(along - Math.round(along / ROAD_SPACING) * ROAD_SPACING);
            if (distance > 5.2f) {
                return false;
            }
            boolean horizontalGreen = isHorizontalGreen();
            return vertical ? horizontalGreen : !horizontalGreen;
        }

        boolean isHorizontalGreen() {
            float cycle = trafficClock % 18f;
            return cycle < 8.5f || cycle >= 15.2f;
        }

        private void makeTraffic() {
            traffic.clear();
            int[] colors = {
                    Color.rgb(235, 72, 82),
                    Color.rgb(255, 190, 72),
                    Color.rgb(104, 220, 132),
                    Color.rgb(205, 218, 232),
                    Color.rgb(255, 116, 188)
            };
            for (int i = 0; i < 24; i++) {
                TrafficCar car = new TrafficCar();
                boolean vertical = (i & 1) == 0;
                int road = -7 + (i * 5) % 15;
                float lane = (i % 4 < 2) ? -2.4f : 2.4f;
                if (vertical) {
                    car.x = road * ROAD_SPACING + lane;
                    car.z = -WORLD_LIMIT + (i * 27f) % (WORLD_LIMIT * 2f);
                    car.yaw = (i % 3 == 0) ? 0f : (float) Math.PI;
                } else {
                    car.x = -WORLD_LIMIT + (i * 31f) % (WORLD_LIMIT * 2f);
                    car.z = road * ROAD_SPACING + lane;
                    car.yaw = (i % 3 == 0) ? (float) Math.PI * 0.5f : -(float) Math.PI * 0.5f;
                }
                car.speed = 7f + (i % 6) * 1.2f;
                car.currentSpeed = car.speed;
                car.kind = i % 5;
                car.color = colors[i % colors.length];
                car.wheelSpin = i * 0.7f;
                traffic.add(car);
            }
            for (int i = 0; i < 6; i++) {
                TrafficCar car = new TrafficCar();
                car.parked = true;
                car.kind = (i + 1) % 5;
                car.color = colors[(i + 2) % colors.length];
                car.x = -102f + (i % 3) * 34f;
                car.z = (i / 3 == 0 ? 18f : -18f);
                car.yaw = i % 2 == 0 ? 0f : (float) Math.PI;
                traffic.add(car);
            }
        }

        private void pickTaxiTargets(int seed) {
            int a = Math.abs(hash(seed, seed * 3 + 1)) % 11 - 5;
            int b = Math.abs(hash(seed + 4, seed * 5 + 2)) % 11 - 5;
            int c = Math.abs(hash(seed + 8, seed * 7 + 3)) % 11 - 5;
            int d = Math.abs(hash(seed + 12, seed * 9 + 4)) % 11 - 5;
            taxiPickup.x = a * ROAD_SPACING;
            taxiPickup.z = b * ROAD_SPACING;
            taxiDrop.x = c * ROAD_SPACING;
            taxiDrop.z = d * ROAD_SPACING;
        }

        private TrafficCar nearestParkedCar() {
            TrafficCar result = null;
            float best = 5.5f * 5.5f;
            for (TrafficCar car : traffic) {
                if (!car.parked || car.occupied) {
                    continue;
                }
                float distance = distanceSq(characterX, characterZ, car.x, car.z);
                if (distance < best) {
                    best = distance;
                    result = car;
                }
            }
            return result;
        }

        private void makePedestrians() {
            pedestrians.clear();
            int[] colors = {
                    Color.rgb(220, 86, 86), Color.rgb(80, 153, 218), Color.rgb(218, 174, 67),
                    Color.rgb(92, 188, 126), Color.rgb(184, 102, 210)
            };
            for (int i = 0; i < 18; i++) {
                Pedestrian pedestrian = new Pedestrian();
                pedestrian.x = -112f + (i * 29f) % 220f;
                pedestrian.z = ((i % 6) - 3) * ROAD_SPACING + (i % 2 == 0 ? 3.8f : -3.8f);
                pedestrian.yaw = i % 2 == 0 ? 0f : (float) Math.PI;
                pedestrian.speed = 0.55f + (i % 4) * 0.16f;
                pedestrian.color = colors[i % colors.length];
                pedestrian.walkCycle = i * 0.7f;
                pedestrians.add(pedestrian);
            }
        }

        private void updatePedestrians(float dt) {
            for (Pedestrian pedestrian : pedestrians) {
                pedestrian.x += (float) Math.sin(pedestrian.yaw) * pedestrian.speed * dt;
                pedestrian.z += (float) Math.cos(pedestrian.yaw) * pedestrian.speed * dt;
                pedestrian.walkCycle += dt * 5.5f;
                if (pedestrian.x > WORLD_LIMIT) pedestrian.x = -WORLD_LIMIT;
                if (pedestrian.x < -WORLD_LIMIT) pedestrian.x = WORLD_LIMIT;
                if (pedestrian.z > WORLD_LIMIT) pedestrian.z = -WORLD_LIMIT;
                if (pedestrian.z < -WORLD_LIMIT) pedestrian.z = WORLD_LIMIT;
            }
        }

        private void fireWeapon() {
            if (weaponAmmo <= 0) {
                show("Оқ-дәрі бітіп қалды. Құрал ауыстыр.");
                return;
            }
            if (weaponCooldown > 0f) {
                return;
            }
            Projectile projectile = new Projectile();
            projectile.x = characterX + (float) Math.sin(walkYaw) * 0.8f;
            projectile.z = characterZ + (float) Math.cos(walkYaw) * 0.8f;
            projectile.yaw = walkYaw;
            projectile.speed = weaponSlot == 1 ? 19f : (weaponSlot == 2 ? 13f : 24f);
            projectile.life = weaponSlot == 2 ? 1.5f : 1.25f;
            projectiles.add(projectile);
            weaponAmmo--;
            wanted = Math.min(5, wanted + 1);
            weaponCooldown = weaponSlot == 1 ? 0.42f : 0.24f;
            show(weaponName() + " іске қосылды.");
        }

        private void updateProjectiles(float dt) {
            for (int i = projectiles.size() - 1; i >= 0; i--) {
                Projectile projectile = projectiles.get(i);
                projectile.x += (float) Math.sin(projectile.yaw) * projectile.speed * dt;
                projectile.z += (float) Math.cos(projectile.yaw) * projectile.speed * dt;
                projectile.life -= dt;
                if (projectile.life <= 0f || !isWalkable(projectile.x, projectile.z)) {
                    projectiles.remove(i);
                }
            }
        }

        Snapshot snapshot(int fps) {
            String modeName = modeName();
            String mission = missionText();
            int speed = Math.round(Math.abs(player.speed) * 3.6f);
            return new Snapshot(modeName, mission, speed, fps, nitro, health, mode == 3,
                    driving, carName(player.kind), weaponName(), weaponAmmo, wanted, gear);
        }

        private String modeName() {
            if (mode == 1) return "Көшелік жарыс";
            if (mode == 2) return "Дрифт аймағы";
            if (mode == 3) return "Полиция қууы";
            if (mode == 4) return "Такси асығысы";
            if (mode == MODE_MISSION) return "Қала миссиясы";
            return "Еркін қала";
        }

        private String missionText() {
            if (messageTimer > 0f) {
                return message;
            }
            if (mode == 1) {
                return String.format(Locale.US, "БН %d/%d  Айналым %d  Уақыт %d с", checkpointIndex + 1, checkpoints.length, lap, Math.round(raceTimer));
            }
            if (mode == 2) {
                return "Дрифт " + Math.round(driftScore) + "  Ұпай " + Math.round(totalScore);
            }
            if (mode == 3) {
                return "Қашу " + Math.round(survivalTimer) + " с  Іздеу " + wanted + "/5";
            }
            if (mode == 4) {
                return (taxiPassenger ? "Жеткізу" : "Алу") + "  Уақыт " + Math.round(taxiTimer) + "  Ұпай " + Math.round(totalScore);
            }
            if (mode == MODE_MISSION) {
                return "Нүкте " + (missionStep + 1) + "/" + missionRoute.length + "  Ұпай " + Math.round(totalScore);
            }
            return driving ? "Газ / N2O / Дрифт / Есік" : "Жаяу режим: КІР арқылы көлікке отыр";
        }

        private String carName(int kind) {
            if (kind == Car.KIND_NEXIA) return "NEXIA-STYLE";
            if (kind == Car.KIND_CAMRY) return "CAMRY-STYLE";
            if (kind == Car.KIND_KIA) return "KIA-STYLE";
            if (kind == Car.KIND_SPORT) return "SPORT GT";
            return "COBALT-STYLE";
        }

        private String weaponName() {
            if (weaponSlot == 1) return "Шокер";
            if (weaponSlot == 2) return "Түтін гаджеті";
            return "Электро импульс";
        }

        private void show(String value) {
            message = value;
            messageTimer = 3.2f;
        }

        private static boolean isDriveable(float x, float z) {
            return isRoad(x, z) || isPlaza(x, z) || isPark(x, z);
        }

        private static boolean isWalkable(float x, float z) {
            return distanceToRoad(x) < ROAD_WIDTH * 0.5f + 3.3f
                    || distanceToRoad(z) < ROAD_WIDTH * 0.5f + 3.3f
                    || isPlaza(x, z) || isPark(x, z);
        }

        private static boolean isRoad(float x, float z) {
            return distanceToRoad(x) <= ROAD_WIDTH * 0.5f || distanceToRoad(z) <= ROAD_WIDTH * 0.5f;
        }

        private static boolean isPlaza(float x, float z) {
            return Math.abs(x) < 20f && Math.abs(z) < 20f;
        }

        static boolean isPark(float x, float z) {
            return distanceSq(x, z, -72f, 72f) < 24f * 24f || distanceSq(x, z, 118f, -82f) < 20f * 20f;
        }

        private static float distanceToRoad(float value) {
            float nearest = Math.round(value / ROAD_SPACING) * ROAD_SPACING;
            return Math.abs(value - nearest);
        }
    }

    private static final class Mesh {
        private static final int FLOATS_PER_VERTEX = 6;
        private static final int STRIDE = FLOATS_PER_VERTEX * 4;
        private final FloatBuffer buffer;
        private final int count;
        private final float[] vertices;
        private int vertexBuffer;

        private Mesh(float[] vertices) {
            this.vertices=vertices;
            buffer = ByteBuffer.allocateDirect(vertices.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
            buffer.put(vertices).position(0);
            count = vertices.length / FLOATS_PER_VERTEX;
        }

        void draw(int positionHandle, int normalHandle) {
            if(vertexBuffer==0) {
                int[] ids=new int[1];GLES20.glGenBuffers(1,ids,0);vertexBuffer=ids[0];
                GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,vertexBuffer);
                buffer.position(0);
                GLES20.glBufferData(GLES20.GL_ARRAY_BUFFER,vertices.length*4,buffer,GLES20.GL_STATIC_DRAW);
            } else GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,vertexBuffer);
            GLES20.glVertexAttribPointer(positionHandle, 3, GLES20.GL_FLOAT, false, STRIDE, 0);
            GLES20.glEnableVertexAttribArray(positionHandle);
            GLES20.glVertexAttribPointer(normalHandle, 3, GLES20.GL_FLOAT, false, STRIDE, 12);
            GLES20.glEnableVertexAttribArray(normalHandle);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, count);
            GLES20.glDisableVertexAttribArray(positionHandle);
            GLES20.glDisableVertexAttribArray(normalHandle);
            GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER,0);
        }

        void release() {
            if(vertexBuffer!=0)GLES20.glDeleteBuffers(1,new int[]{vertexBuffer},0);
            vertexBuffer=0;
        }

        static Mesh createCube() {
            ArrayList<Float> out = new ArrayList<>();
            face(out, new float[]{0f, 0f, 1f}, new float[][]{{-0.5f, -0.5f, 0.5f}, {0.5f, -0.5f, 0.5f}, {0.5f, 0.5f, 0.5f}, {-0.5f, 0.5f, 0.5f}});
            face(out, new float[]{0f, 0f, -1f}, new float[][]{{0.5f, -0.5f, -0.5f}, {-0.5f, -0.5f, -0.5f}, {-0.5f, 0.5f, -0.5f}, {0.5f, 0.5f, -0.5f}});
            face(out, new float[]{1f, 0f, 0f}, new float[][]{{0.5f, -0.5f, 0.5f}, {0.5f, -0.5f, -0.5f}, {0.5f, 0.5f, -0.5f}, {0.5f, 0.5f, 0.5f}});
            face(out, new float[]{-1f, 0f, 0f}, new float[][]{{-0.5f, -0.5f, -0.5f}, {-0.5f, -0.5f, 0.5f}, {-0.5f, 0.5f, 0.5f}, {-0.5f, 0.5f, -0.5f}});
            face(out, new float[]{0f, 1f, 0f}, new float[][]{{-0.5f, 0.5f, 0.5f}, {0.5f, 0.5f, 0.5f}, {0.5f, 0.5f, -0.5f}, {-0.5f, 0.5f, -0.5f}});
            face(out, new float[]{0f, -1f, 0f}, new float[][]{{-0.5f, -0.5f, -0.5f}, {0.5f, -0.5f, -0.5f}, {0.5f, -0.5f, 0.5f}, {-0.5f, -0.5f, 0.5f}});
            float[] data = new float[out.size()];
            for (int i = 0; i < out.size(); i++) {
                data[i] = out.get(i);
            }
            return new Mesh(data);
        }

        // Rounded rectangular cross-sections with averaged triangle normals.
        static Mesh createLoft(float[][] sections) {
            int sides = 24;
            float[][] points = new float[sections.length * sides][3];
            float[][] normals = new float[points.length][3];
            ArrayList<int[]> triangles = new ArrayList<>();
            for (int r = 0; r < sections.length; r++) {
                float[] s = sections[r];
                for (int j = 0; j < sides; j++) {
                    double angle = Math.PI * 2 * j / sides;
                    double c = Math.cos(angle), t = Math.sin(angle);
                    points[r*sides+j] = new float[]{
                            (float)(Math.copySign(Math.pow(Math.abs(c), .35), c) * s[1]),
                            (s[2]+s[3])*.5f + (float)(Math.copySign(Math.pow(Math.abs(t), .35), t) * (s[3]-s[2])*.5), s[0]};
                }
            }
            for (int r = 0; r < sections.length-1; r++) {
                for (int j = 0; j < sides; j++) {
                    int a=r*sides+j, b=r*sides+(j+1)%sides, c=a+sides, d=b+sides;
                    triangles.add(new int[]{a,b,c});
                    triangles.add(new int[]{b,d,c});
                }
            }
            for (int j=1; j<sides-1; j++) {
                triangles.add(new int[]{0,j+1,j});
                int end=(sections.length-1)*sides;
                triangles.add(new int[]{end,end+j,end+j+1});
            }
            for (int[] tri:triangles) {
                float[] a=points[tri[0]], b=points[tri[1]], c=points[tri[2]];
                float ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
                float vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
                for (int index:tri) {
                    normals[index][0]+=uy*vz-uz*vy;
                    normals[index][1]+=uz*vx-ux*vz;
                    normals[index][2]+=ux*vy-uy*vx;
                }
            }
            ArrayList<Float> out=new ArrayList<>();
            for (int[] tri:triangles) for (int index:tri) vertex(out,points[index],normalFromPoint(normals[index]));
            float[] data=new float[out.size()];
            for (int i=0;i<data.length;i++) data[i]=out.get(i);
            return new Mesh(data);
        }

        static Mesh createCylinder(int segments) {
            ArrayList<Float> out = new ArrayList<>();
            for (int i = 0; i < segments; i++) {
                float a0 = (float) (Math.PI * 2.0 * i / segments);
                float a1 = (float) (Math.PI * 2.0 * (i + 1) / segments);
                float y0 = (float) Math.cos(a0) * 0.5f;
                float z0 = (float) Math.sin(a0) * 0.5f;
                float y1 = (float) Math.cos(a1) * 0.5f;
                float z1 = (float) Math.sin(a1) * 0.5f;
                float[] n0 = new float[]{0f, y0 * 2f, z0 * 2f};
                float[] n1 = new float[]{0f, y1 * 2f, z1 * 2f};

                vertex(out, new float[]{-0.5f, y0, z0}, n0);
                vertex(out, new float[]{0.5f, y0, z0}, n0);
                vertex(out, new float[]{0.5f, y1, z1}, n1);
                vertex(out, new float[]{-0.5f, y0, z0}, n0);
                vertex(out, new float[]{0.5f, y1, z1}, n1);
                vertex(out, new float[]{-0.5f, y1, z1}, n1);

                vertex(out, new float[]{-0.5f, 0f, 0f}, new float[]{-1f, 0f, 0f});
                vertex(out, new float[]{-0.5f, y1, z1}, new float[]{-1f, 0f, 0f});
                vertex(out, new float[]{-0.5f, y0, z0}, new float[]{-1f, 0f, 0f});
                vertex(out, new float[]{0.5f, 0f, 0f}, new float[]{1f, 0f, 0f});
                vertex(out, new float[]{0.5f, y0, z0}, new float[]{1f, 0f, 0f});
                vertex(out, new float[]{0.5f, y1, z1}, new float[]{1f, 0f, 0f});
            }
            float[] data = new float[out.size()];
            for (int i = 0; i < out.size(); i++) {
                data[i] = out.get(i);
            }
            return new Mesh(data);
        }

        static Mesh createSphere(int columns, int rows) {
            ArrayList<Float> out = new ArrayList<>();
            for (int row = 0; row < rows; row++) {
                float v0 = row / (float) rows;
                float v1 = (row + 1) / (float) rows;
                float phi0 = (float) (-Math.PI * 0.5 + Math.PI * v0);
                float phi1 = (float) (-Math.PI * 0.5 + Math.PI * v1);
                for (int col = 0; col < columns; col++) {
                    float u0 = col / (float) columns;
                    float u1 = (col + 1) / (float) columns;
                    float theta0 = (float) (Math.PI * 2.0 * u0);
                    float theta1 = (float) (Math.PI * 2.0 * u1);

                    float[] p00 = spherePoint(theta0, phi0);
                    float[] p10 = spherePoint(theta1, phi0);
                    float[] p11 = spherePoint(theta1, phi1);
                    float[] p01 = spherePoint(theta0, phi1);
                    vertex(out, p00, normalFromPoint(p00));
                    vertex(out, p10, normalFromPoint(p10));
                    vertex(out, p11, normalFromPoint(p11));
                    vertex(out, p00, normalFromPoint(p00));
                    vertex(out, p11, normalFromPoint(p11));
                    vertex(out, p01, normalFromPoint(p01));
                }
            }
            float[] data = new float[out.size()];
            for (int i = 0; i < out.size(); i++) {
                data[i] = out.get(i);
            }
            return new Mesh(data);
        }

        private static float[] spherePoint(float theta, float phi) {
            float cp = (float) Math.cos(phi);
            return new float[]{
                    (float) Math.sin(theta) * cp * 0.5f,
                    (float) Math.sin(phi) * 0.5f,
                    (float) Math.cos(theta) * cp * 0.5f
            };
        }

        private static float[] normalFromPoint(float[] p) {
            float len = Math.max(0.0001f, (float) Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]));
            return new float[]{p[0] / len, p[1] / len, p[2] / len};
        }

        private static void face(List<Float> out, float[] normal, float[][] corners) {
            vertex(out, corners[0], normal);
            vertex(out, corners[1], normal);
            vertex(out, corners[2], normal);
            vertex(out, corners[0], normal);
            vertex(out, corners[2], normal);
            vertex(out, corners[3], normal);
        }

        private static void vertex(List<Float> out, float[] position, float[] normal) {
            out.add(position[0]);
            out.add(position[1]);
            out.add(position[2]);
            out.add(normal[0]);
            out.add(normal[1]);
            out.add(normal[2]);
        }
    }

    private static class Car {
        static final int KIND_COBALT = 0;
        static final int KIND_NEXIA = 1;
        static final int KIND_CAMRY = 2;
        static final int KIND_KIA = 3;
        static final int KIND_SPORT = 4;
        float x;
        float z;
        float yaw;
        float speed;
        float slip;
        float wheelSpin;
        float steerVisual;
        float accel;
        float suspension;
        float brakeGlow;
        float currentSpeed;
        int kind = KIND_COBALT;
        int paintColor = Color.rgb(28, 215, 255);
        boolean police;
        boolean parked;
        boolean occupied;
    }

    private static final class TrafficCar extends Car {
        int color;
    }

    private static final class Pedestrian {
        float x;
        float z;
        float yaw;
        float speed;
        float walkCycle;
        int color;
    }

    private static final class Projectile {
        float x;
        float z;
        float yaw;
        float speed;
        float life;
    }

    private static final class Building {
        float x;
        float z;
        float w;
        float d;
        float height;
        int color;
        boolean windowWarm;
    }

    private static final class Point {
        float x;
        float z;

        Point(float x, float z) {
            this.x = x;
            this.z = z;
        }
    }

    private static final String VERTEX_SHADER =
            "uniform mat4 uMvp,uModel; uniform vec3 uNormalScale;\n" +
            "attribute vec4 aPosition; attribute vec3 aNormal;\n" +
            "varying vec3 vWorld,vNormal;\n" +
            "void main(){vWorld=(uModel*aPosition).xyz; vNormal=(uModel*vec4(aNormal*uNormalScale,0.0)).xyz; gl_Position=uMvp*aPosition;}";

    private static final String FRAGMENT_SHADER =
            "precision highp float; uniform vec4 uColor; uniform vec3 uCamera; uniform int uMaterial;\n" +
            "varying vec3 vWorld,vNormal;\n" +
            "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n" +
            "void main(){\n" +
            "vec3 n=normalize(vNormal+vec3(0.000001)); vec3 v=normalize(uCamera-vWorld);\n" +
            "vec3 l=normalize(vec3(-.4,1.0,.48)); vec3 base=uColor.rgb; float gloss=.04; float power=24.0;\n" +
            "float dist=length(uCamera-vWorld);\n" +
            "if(uMaterial==1){float grit=hash(floor(vWorld.xz*36.0)); base*=mix(1.0,.84+grit*.32,1.0-smoothstep(12.0,70.0,dist));}\n" +
            "if((uMaterial==2||uMaterial==6)&&abs(n.y)<.5){\n" +
            "vec2 uv=vec2(abs(n.x)>.5?vWorld.z:vWorld.x,vWorld.y); vec2 cell=fract(uv/vec2(2.45,3.1));\n" +
            "float frame=step(.18,cell.x)*step(cell.x,.82)*step(.22,cell.y)*step(cell.y,.81);\n" +
            "float lit=step(.80,hash(floor(uv/vec2(2.45,3.1))));\n" +
            "vec3 glass=mix(vec3(.18,.27,.31),vec3(.66,.71,.72),pow(1.0-max(dot(n,v),0.0),2.0));\n" +
            "glass=mix(glass,vec3(.69,.56,.35),lit*.55);\n" +
            "if(uMaterial==6){base*=.77; frame=step(.055,cell.x)*step(cell.x,.945)*step(.035,cell.y)*step(cell.y,.96);}\n" +
            "base=mix(base,glass,frame); gloss=mix(.03,.4,frame);\n" +
            "base*=.80+.20*smoothstep(0.0,4.0,vWorld.y);}\n" +
            "if(uMaterial==3){gloss=.8;power=90.0;}\n" +
            "if(uMaterial==4){base=mix(base,vec3(.66,.77,.83),.25+.65*pow(1.0-max(dot(n,v),0.0),3.0));gloss=1.0;power=130.0;}\n" +
            "float diffuse=max(dot(n,l),0.0); vec3 ambient=mix(vec3(.30,.32,.33),vec3(.57,.63,.69),n.y*.5+.5);\n" +
            "vec3 rgb=base*(ambient+vec3(.70,.66,.57)*diffuse);\n" +
            "rgb+=vec3(1.0,.94,.81)*pow(max(dot(n,normalize(l+v)),0.0),power)*gloss;\n" +
            "if(uMaterial==5)rgb=vec3(.145,.17,.18);\n" +
            "float fog=1.0-exp(-dist*dist*.000022); rgb=mix(rgb,vec3(.67,.77,.84),clamp(fog,0.0,.96));\n" +
            "gl_FragColor=vec4(rgb,uMaterial==5?1.0:uColor.a);}";

    private static float approach(float value, float target, float amount) {
        if (value < target) {
            return Math.min(target, value + amount);
        }
        return Math.max(target, value - amount);
    }

    private static float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }

    private static float distanceSq(float ax, float az, float bx, float bz) {
        float dx = ax - bx;
        float dz = az - bz;
        return dx * dx + dz * dz;
    }

    private static int hash(int a, int b) {
        int x = a * 73428767 ^ b * 912931;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        return x & 0x7fffffff;
    }

    private static int adjust(int color, float amount) {
        return Color.rgb(
                (int) clamp(Color.red(color) * amount, 0f, 255f),
                (int) clamp(Color.green(color) * amount, 0f, 255f),
                (int) clamp(Color.blue(color) * amount, 0f, 255f)
        );
    }
}
