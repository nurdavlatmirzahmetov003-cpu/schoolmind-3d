package com.kazakhgames.cityrider3d.engine;

import android.content.Context;
import android.opengl.GLES30;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;
import com.kazakhgames.cityrider3d.character.CharacterController;
import com.kazakhgames.cityrider3d.character.CharacterModel;
import com.kazakhgames.cityrider3d.city.CityWorld;
import com.kazakhgames.cityrider3d.modes.GameMode;
import com.kazakhgames.cityrider3d.modes.GameModeManager;
import com.kazakhgames.cityrider3d.vehicle.CarController;
import com.kazakhgames.cityrider3d.vehicle.CarModel;
import com.kazakhgames.cityrider3d.weapon.WeaponSystem;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

public class GameRenderer implements GLSurfaceView.Renderer {
    private final Context context;
    private final FpsTracker fpsTracker = new FpsTracker();

    // Shader handles
    private int programId;
    private int uMVPMatrixHandle, uModelMatrixHandle;
    private int uColorHandle, uLightDirHandle;
    private int uHeadlightPosHandle, uHeadlightDirHandle;
    private int uHeadlightsActiveHandle, uIsNightHandle, uCameraPosHandle;
    private int aPositionHandle, aNormalHandle;

    // Matrices
    private final float[] projectionMatrix = new float[16];
    private final float[] viewMatrix       = new float[16];
    private final float[] vpMatrix         = new float[16];
    private final float[] modelMatrix      = new float[16];

    // Subsystems
    public final CarController car = new CarController();
    public final CarModel carModel = new CarModel();
    public final CharacterController character = new CharacterController();
    public final CharacterModel characterModel = new CharacterModel();
    public final CityWorld city = new CityWorld();
    public final WeaponSystem weapon = new WeaponSystem();
    public GameModeManager modeManager;
    public SoundManager soundManager;

    // Police cars (clones of CarModel for rendering)
    private final CarModel policeCarModel = new CarModel();

    // State
    public boolean isPlayerInCar = true;
    public boolean isNightMode = false;
    public boolean isHeadlightsOn = true;
    public int cameraMode = 0; // 0=Chase,1=Hood,2=TopDown

    // Camera smoothing
    private float camX=0f, camY=3.5f, camZ=-7f;
    private float tCamX=0f, tCamY=3.5f, tCamZ=-7f;

    public interface GameStateListener {
        void onStateUpdated(CarController car, CharacterController character, boolean inCar, WeaponSystem weapon, GameModeManager mm);
    }
    private GameStateListener stateListener;

    public GameRenderer(Context ctx){
        this.context = ctx;
        this.soundManager = new SoundManager(ctx);
        this.modeManager = new GameModeManager(ctx, GameMode.FREE_ROAM);
        policeCarModel.setCarType(CarModel.CarType.POLICE);
        policeCarModel.setCarColor(0.12f,0.14f,0.55f);
    }

    public void setStateListener(GameStateListener l){ stateListener = l; }
    public FpsTracker getFpsTracker(){ return fpsTracker; }

    public void setGameMode(GameMode mode){
        this.modeManager = new GameModeManager(context, mode);
    }

    public void setCarColor(float r,float g,float b){ carModel.setCarColor(r,g,b); }
    public void setCarType(CarModel.CarType t){ carModel.setCarType(t); }

    public void togglePlayerCarState(){
        if(isPlayerInCar){
            isPlayerInCar = false;
            character.spawnNearCar(car.x, car.y, car.z, car.yaw);
            soundManager.playDoorOpen();
        } else {
            if(character.isNearCar(car.x, car.z)){
                isPlayerInCar = true;
                soundManager.playDoorClose();
            }
        }
    }

    @Override
    public void onSurfaceCreated(GL10 gl, EGLConfig config){
        GLES30.glEnable(GLES30.GL_DEPTH_TEST);
        GLES30.glDepthFunc(GLES30.GL_LEQUAL);
        GLES30.glEnable(GLES30.GL_CULL_FACE);
        GLES30.glCullFace(GLES30.GL_BACK);
        initShaders();
    }

    @Override
    public void onSurfaceChanged(GL10 gl, int width, int height){
        GLES30.glViewport(0,0,width,height);
        float aspect = (float)width / Math.max(1,height);
        Matrix.perspectiveM(projectionMatrix,0, 65f, aspect, 0.3f, 600f);
    }

    @Override
    public void onDrawFrame(GL10 gl){
        float dt = fpsTracker.update();
        if(dt > 0.05f) dt = 0.05f; // cap delta

        // Physics update
        if(isPlayerInCar){
            car.update(dt);
            float[] n = new float[2];
            if(city.checkBuildingCollision(car.x,car.z,1.4f,n)){
                car.bounceOff(n[0],n[1],0.40f);
                soundManager.playCrash();
            }
            soundManager.updateEngineRpm(car.engineRpm);
        } else {
            character.update(dt);
            soundManager.updateEngineRpm(900f);
            weapon.update(dt);
        }

        city.update(dt);
        modeManager.update(dt, car, city);

        if(stateListener != null)
            stateListener.onStateUpdated(car, character, isPlayerInCar, weapon, modeManager);

        // Sky color
        if(isNightMode){
            GLES30.glClearColor(0.02f,0.04f,0.10f,1f);
        } else {
            GLES30.glClearColor(0.45f,0.72f,0.95f,1f);
        }
        GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT | GLES30.GL_DEPTH_BUFFER_BIT);

        updateCamera(dt);
        Matrix.multiplyMM(vpMatrix,0,projectionMatrix,0,viewMatrix,0);

        GLES30.glUseProgram(programId);

        // Lighting
        if(isNightMode){
            GLES30.glUniform3f(uLightDirHandle, 0.2f,0.8f,0.3f);
            GLES30.glUniform1f(uIsNightHandle,1f);
        } else {
            GLES30.glUniform3f(uLightDirHandle, 0.7f,1.4f,0.9f);
            GLES30.glUniform1f(uIsNightHandle,0f);
        }
        double cRad = Math.toRadians(car.yaw);
        float hx = car.x + (float)Math.sin(cRad)*2.2f;
        float hz = car.z + (float)Math.cos(cRad)*2.2f;
        GLES30.glUniform3f(uHeadlightPosHandle, hx, 0.6f, hz);
        GLES30.glUniform3f(uHeadlightDirHandle, (float)Math.sin(cRad),-0.1f,(float)Math.cos(cRad));
        GLES30.glUniform1f(uHeadlightsActiveHandle, (isNightMode||isHeadlightsOn)?1f:0f);
        GLES30.glUniform3f(uCameraPosHandle, camX,camY,camZ);

        // 1. City
        city.draw(aPositionHandle,aNormalHandle,uColorHandle,uModelMatrixHandle,
                uMVPMatrixHandle,vpMatrix,isNightMode,modeManager.currentCheckpointIdx);

        // 2. Player car
        Matrix.setIdentityM(modelMatrix,0);
        Matrix.translateM(modelMatrix,0,car.x,car.y,car.z);
        Matrix.rotateM(modelMatrix,0,car.yaw,0f,1f,0f);
        Matrix.rotateM(modelMatrix,0,car.pitch,1f,0f,0f);
        Matrix.rotateM(modelMatrix,0,car.roll,0f,0f,1f);
        carModel.draw(aPositionHandle,aNormalHandle,uColorHandle,uModelMatrixHandle,
                uMVPMatrixHandle,vpMatrix,modelMatrix,car,isHeadlightsOn||isNightMode);

        // 3. Character (on foot)
        if(!isPlayerInCar){
            float[] cm=new float[16];
            Matrix.setIdentityM(cm,0);
            Matrix.translateM(cm,0,character.x,character.y,character.z);
            Matrix.rotateM(cm,0,character.yaw,0f,1f,0f);
            characterModel.draw(aPositionHandle,aNormalHandle,uColorHandle,uModelMatrixHandle,
                    uMVPMatrixHandle,vpMatrix,cm,character);
            weapon.draw(aPositionHandle,aNormalHandle,uColorHandle,uModelMatrixHandle,uMVPMatrixHandle,vpMatrix);
        }

        // 4. Police cars
        if(modeManager.getMode()==GameMode.POLICE_CHASE || modeManager.wantedLevel>0){
            for(GameModeManager.PoliceCar p : modeManager.policeCars){
                float[] pm=new float[16];
                Matrix.setIdentityM(pm,0);
                Matrix.translateM(pm,0,p.x,0f,p.z);
                Matrix.rotateM(pm,0,p.yaw,0f,1f,0f);
                // Siren flash
                float sr = p.sirenRed ? 1f:0.1f;
                float sb = p.sirenRed ? 0.1f:1f;
                policeCarModel.setCarColor(sr,0.1f,sb);
                policeCarModel.draw(aPositionHandle,aNormalHandle,uColorHandle,uModelMatrixHandle,
                        uMVPMatrixHandle,vpMatrix,pm,car,true);
            }
        }
    }

    private void updateCamera(float dt){
        if(isPlayerInCar){
            double rad = Math.toRadians(car.yaw);
            float fx=(float)Math.sin(rad), fz=(float)Math.cos(rad);
            if(cameraMode==0){
                float dist = 7.5f + (car.speedKmh/250f)*2.5f;
                tCamX = car.x - fx*dist;
                tCamY = car.y + 3.5f;
                tCamZ = car.z - fz*dist;
                float ls = Math.min(1f,dt*12f);
                camX += (tCamX-camX)*ls; camY += (tCamY-camY)*ls; camZ += (tCamZ-camZ)*ls;
                Matrix.setLookAtM(viewMatrix,0, camX,camY,camZ, car.x,car.y+1.3f,car.z, 0,1,0);
            } else if(cameraMode==1){
                // Hood cam
                camX = car.x+fx*0.5f; camY = car.y+1.15f; camZ = car.z+fz*0.5f;
                Matrix.setLookAtM(viewMatrix,0, camX,camY,camZ, car.x+fx*30f,car.y+1f,car.z+fz*30f, 0,1,0);
            } else {
                // Top-down
                camX=car.x; camY=car.y+38f; camZ=car.z;
                Matrix.setLookAtM(viewMatrix,0, camX,camY,camZ, car.x,car.y,car.z, 0,0,-1);
            }
        } else {
            double yr=Math.toRadians(character.cameraYaw), pr=Math.toRadians(character.cameraPitch);
            float cp=(float)Math.cos(pr), sp=(float)Math.sin(pr);
            tCamX = character.x-(float)(Math.sin(yr)*cp*character.cameraDist);
            tCamY = character.y+(float)(sp*character.cameraDist)+1.7f;
            tCamZ = character.z-(float)(Math.cos(yr)*cp*character.cameraDist);
            float ls=Math.min(1f,dt*16f);
            camX+=(tCamX-camX)*ls; camY+=(tCamY-camY)*ls; camZ+=(tCamZ-camZ)*ls;
            Matrix.setLookAtM(viewMatrix,0, camX,camY,camZ, character.x,character.y+1.4f,character.z, 0,1,0);
        }
    }

    private void initShaders(){
        String vert =
            "#version 300 es\n"+
            "layout(location=0) in vec3 aPosition;\n"+
            "layout(location=1) in vec3 aNormal;\n"+
            "uniform mat4 uMVPMatrix;\n"+
            "uniform mat4 uModelMatrix;\n"+
            "out vec3 vPosition;\n"+
            "out vec3 vNormal;\n"+
            "void main(){\n"+
            "  vPosition=vec3(uModelMatrix*vec4(aPosition,1.0));\n"+
            "  vNormal=normalize(mat3(uModelMatrix)*aNormal);\n"+
            "  gl_Position=uMVPMatrix*vec4(aPosition,1.0);\n"+
            "}\n";

        String frag =
            "#version 300 es\n"+
            "precision mediump float;\n"+
            "in vec3 vPosition;\n"+
            "in vec3 vNormal;\n"+
            "uniform vec4 uColor;\n"+
            "uniform vec3 uLightDir;\n"+
            "uniform vec3 uHeadlightPos;\n"+
            "uniform vec3 uHeadlightDir;\n"+
            "uniform float uHeadlightsActive;\n"+
            "uniform float uIsNight;\n"+
            "uniform vec3 uCameraPos;\n"+
            "out vec4 fragColor;\n"+
            "void main(){\n"+
            "  vec3 norm=normalize(vNormal);\n"+
            "  float diff=max(dot(norm,normalize(uLightDir)),0.0);\n"+
            "  float ambient=uIsNight>0.5?0.20:0.50;\n"+
            "  float hdl=0.0;\n"+
            "  if(uHeadlightsActive>0.5){\n"+
            "    vec3 ltp=vPosition-uHeadlightPos;\n"+
            "    float dist=length(ltp);\n"+
            "    if(dist<80.0){\n"+
            "      vec3 d=normalize(ltp);\n"+
            "      float sp=dot(d,normalize(uHeadlightDir));\n"+
            "      if(sp>0.72){\n"+
            "        float at=1.0-(dist/80.0);\n"+
            "        hdl=pow(sp,5.0)*at*1.8;\n"+
            "      }\n"+
            "    }\n"+
            "  }\n"+
            "  vec3 light=vec3(ambient+diff*(uIsNight>0.5?0.35:0.65)+hdl);\n"+
            "  float distCam=length(vPosition-uCameraPos);\n"+
            "  float fog=clamp((distCam-200.0)/250.0,0.0,1.0);\n"+
            "  vec3 fogClr=uIsNight>0.5?vec3(0.02,0.04,0.10):vec3(0.45,0.72,0.95);\n"+
            // Specular highlight
            "  vec3 viewDir=normalize(uCameraPos-vPosition);\n"+
            "  vec3 reflDir=reflect(-normalize(uLightDir),norm);\n"+
            "  float spec=pow(max(dot(viewDir,reflDir),0.0),32.0)*0.25;\n"+
            "  vec3 finalRgb=mix(uColor.rgb*(light)+vec3(spec),fogClr,fog);\n"+
            "  fragColor=vec4(finalRgb,uColor.a);\n"+
            "}\n";

        programId = ShaderHelper.createAndLinkProgram(vert,frag);
        uMVPMatrixHandle       = GLES30.glGetUniformLocation(programId,"uMVPMatrix");
        uModelMatrixHandle     = GLES30.glGetUniformLocation(programId,"uModelMatrix");
        uColorHandle           = GLES30.glGetUniformLocation(programId,"uColor");
        uLightDirHandle        = GLES30.glGetUniformLocation(programId,"uLightDir");
        uHeadlightPosHandle    = GLES30.glGetUniformLocation(programId,"uHeadlightPos");
        uHeadlightDirHandle    = GLES30.glGetUniformLocation(programId,"uHeadlightDir");
        uHeadlightsActiveHandle= GLES30.glGetUniformLocation(programId,"uHeadlightsActive");
        uIsNightHandle         = GLES30.glGetUniformLocation(programId,"uIsNight");
        uCameraPosHandle       = GLES30.glGetUniformLocation(programId,"uCameraPos");
        aPositionHandle        = GLES30.glGetAttribLocation(programId,"aPosition");
        aNormalHandle          = GLES30.glGetAttribLocation(programId,"aNormal");
    }
}