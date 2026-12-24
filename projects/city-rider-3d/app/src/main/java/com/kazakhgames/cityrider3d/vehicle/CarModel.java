package com.kazakhgames.cityrider3d.vehicle;

import android.opengl.GLES30;
import android.opengl.Matrix;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;

/**
 * Multi-car model: supports NEXIA, COBALT, CAMRY, KIA, POLICE
 * Each car type has a distinct body silhouette built from quads.
 */
public class CarModel {
    public enum CarType { NEXIA, COBALT, CAMRY, KIA, POLICE }

    private FloatBuffer bodyBuffer;
    private int bodyVertexCount;
    private FloatBuffer wheelBuffer;
    private int wheelVertexCount;
    private FloatBuffer glassBuffer;
    private int glassVertexCount;
    private FloatBuffer lightBuffer;
    private int lightVertexCount;
    private FloatBuffer sirenBuffer;
    private int sirenVertexCount;
    // Steering wheel and gearbox (in-car HUD 3D overlay — not used in-scene, just data)

    private float[] carColor = {0.9f,0.15f,0.15f};
    private CarType carType = CarType.NEXIA;

    public CarModel(){ initMeshes(); }

    public void setCarColor(float r,float g,float b){ carColor=new float[]{r,g,b}; }
    public void setCarType(CarType t){ this.carType=t; initMeshes(); }
    public CarType getCarType(){ return carType; }

    private void initMeshes(){
        buildBody();
        buildWheels();
        buildGlass();
        buildLights();
        buildSiren();
    }

    // ---- helpers ----
    private FloatBuffer makeBuffer(float[] data){
        ByteBuffer bb = ByteBuffer.allocateDirect(data.length*4);
        bb.order(ByteOrder.nativeOrder());
        FloatBuffer fb = bb.asFloatBuffer();
        fb.put(data); fb.position(0);
        return fb;
    }

    private void addQuad(List<Float> v, float x0,float y0,float z0, float x1,float y1,float z1,
                         float x2,float y2,float z2, float x3,float y3,float z3, float nx,float ny,float nz){
        v.add(x0);v.add(y0);v.add(z0);v.add(nx);v.add(ny);v.add(nz);
        v.add(x1);v.add(y1);v.add(z1);v.add(nx);v.add(ny);v.add(nz);
        v.add(x2);v.add(y2);v.add(z2);v.add(nx);v.add(ny);v.add(nz);
        v.add(x0);v.add(y0);v.add(z0);v.add(nx);v.add(ny);v.add(nz);
        v.add(x2);v.add(y2);v.add(z2);v.add(nx);v.add(ny);v.add(nz);
        v.add(x3);v.add(y3);v.add(z3);v.add(nx);v.add(ny);v.add(nz);
    }

    private void addBox(List<Float> v, float cx,float cy,float cz,float w,float h,float d){
        float hw=w/2,hh=h/2,hd=d/2;
        addQuad(v, cx-hw,cy+hh,cz-hd, cx+hw,cy+hh,cz-hd, cx+hw,cy+hh,cz+hd, cx-hw,cy+hh,cz+hd, 0,1,0);
        addQuad(v, cx-hw,cy-hh,cz+hd, cx+hw,cy-hh,cz+hd, cx+hw,cy-hh,cz-hd, cx-hw,cy-hh,cz-hd, 0,-1,0);
        addQuad(v, cx-hw,cy-hh,cz+hd, cx-hw,cy+hh,cz+hd, cx+hw,cy+hh,cz+hd, cx+hw,cy-hh,cz+hd, 0,0,1);
        addQuad(v, cx+hw,cy-hh,cz-hd, cx+hw,cy+hh,cz-hd, cx-hw,cy+hh,cz-hd, cx-hw,cy-hh,cz-hd, 0,0,-1);
        addQuad(v, cx-hw,cy-hh,cz-hd, cx-hw,cy+hh,cz-hd, cx-hw,cy+hh,cz+hd, cx-hw,cy-hh,cz+hd, -1,0,0);
        addQuad(v, cx+hw,cy-hh,cz+hd, cx+hw,cy+hh,cz+hd, cx+hw,cy+hh,cz-hd, cx+hw,cy-hh,cz-hd, 1,0,0);
    }

    private float[] toArr(List<Float> list){
        float[] a=new float[list.size()];
        for(int i=0;i<a.length;i++) a[i]=list.get(i);
        return a;
    }

    private void buildBody(){
        List<Float> v = new ArrayList<>();
        switch(carType){
            case NEXIA:   buildNexiaBody(v); break;
            case COBALT:  buildCobaltBody(v); break;
            case CAMRY:   buildCamryBody(v); break;
            case KIA:     buildKiaBody(v); break;
            case POLICE:  buildPoliceBody(v); break;
            default:      buildNexiaBody(v); break;
        }
        bodyBuffer = makeBuffer(toArr(v));
        bodyVertexCount = v.size()/6;
    }

    /** Nexia Classic — compact sedan, sloped front, upright trunk */
    private void buildNexiaBody(List<Float> v){
        // Undercarriage
        addBox(v, 0f,0.18f,0f, 1.70f,0.22f,4.20f);
        // Main body lower
        addBox(v, 0f,0.58f,0f, 1.72f,0.60f,4.00f);
        // Sill strips
        addBox(v, -0.88f,0.42f,0f, 0.04f,0.12f,3.90f);
        addBox(v,  0.88f,0.42f,0f, 0.04f,0.12f,3.90f);
        // Hood
        addQuad(v, -0.82f,0.88f,0.60f,  0.82f,0.88f,0.60f,
                   0.72f,0.70f,2.05f, -0.72f,0.70f,2.05f, 0,0.96f,0.28f);
        // Front grille face
        addQuad(v, -0.70f,0.70f,2.10f, 0.70f,0.70f,2.10f,
                   0.65f,0.12f,2.20f, -0.65f,0.12f,2.20f, 0,0,1);
        // Roof
        addBox(v, 0f,1.18f,-0.15f, 1.48f,0.38f,1.80f);
        // Windshield pillars
        addBox(v, -0.70f,1.00f,0.58f, 0.08f,0.52f,0.08f);
        addBox(v,  0.70f,1.00f,0.58f, 0.08f,0.52f,0.08f);
        // Trunk
        addBox(v, 0f,0.82f,-1.75f, 1.70f,0.36f,0.90f);
        // Rear bumper
        addQuad(v, -0.82f,0.65f,-2.08f, 0.82f,0.65f,-2.08f,
                   0.76f,0.12f,-2.18f, -0.76f,0.12f,-2.18f, 0,0,-1);
        // Front bumper
        addBox(v, 0f,0.20f,2.15f, 1.62f,0.22f,0.12f);
        // Rear bumper strip
        addBox(v, 0f,0.20f,-2.15f, 1.62f,0.22f,0.12f);
        // Door handles (tiny boxes)
        addBox(v, -0.86f,0.72f,0.35f, 0.05f,0.06f,0.20f);
        addBox(v,  0.86f,0.72f,0.35f, 0.05f,0.06f,0.20f);
        addBox(v, -0.86f,0.72f,-0.55f, 0.05f,0.06f,0.20f);
        addBox(v,  0.86f,0.72f,-0.55f, 0.05f,0.06f,0.20f);
        // Side mirrors
        addBox(v, -0.90f,0.92f,0.88f, 0.14f,0.08f,0.22f);
        addBox(v,  0.90f,0.92f,0.88f, 0.14f,0.08f,0.22f);
        // Exhaust pipe
        addBox(v, -0.30f,0.10f,-2.22f, 0.10f,0.08f,0.08f);
    }

    /** Cobalt — sportier, lower, wider, muscle look */
    private void buildCobaltBody(List<Float> v){
        addBox(v, 0f,0.16f,0f, 1.78f,0.20f,4.30f); // floor
        addBox(v, 0f,0.52f,0f, 1.78f,0.54f,4.10f); // body
        addBox(v, -0.90f,0.38f,0f, 0.05f,0.10f,3.95f); // sill L
        addBox(v,  0.90f,0.38f,0f, 0.05f,0.10f,3.95f); // sill R
        // Sloping hood (lower, aggressive)
        addQuad(v, -0.85f,0.80f,0.55f,  0.85f,0.80f,0.55f,
                   0.80f,0.55f,2.15f, -0.80f,0.55f,2.15f, 0,0.92f,0.38f);
        addQuad(v, -0.78f,0.55f,2.18f, 0.78f,0.55f,2.18f,
                   0.72f,0.10f,2.30f, -0.72f,0.10f,2.30f, 0,0,1);
        // Low roof (fastback style)
        addQuad(v, -0.70f,1.05f,0.55f, 0.70f,1.05f,0.55f,
                   0.65f,1.02f,-1.60f, -0.65f,1.02f,-1.60f, 0,1,0);
        addBox(v, 0f,1.02f,-0.3f, 1.40f,0.32f,1.60f);
        // Trunk spoiler
        addBox(v, 0f,0.85f,-2.00f, 1.72f,0.30f,0.70f);
        addBox(v, 0f,1.15f,-1.98f, 1.50f,0.08f,0.40f); // spoiler wing
        // Front/rear bumpers
        addBox(v, 0f,0.18f,2.22f, 1.70f,0.20f,0.14f);
        addBox(v, 0f,0.18f,-2.22f, 1.70f,0.20f,0.14f);
        // Side mirrors
        addBox(v, -0.92f,0.85f,0.82f, 0.16f,0.08f,0.24f);
        addBox(v,  0.92f,0.85f,0.82f, 0.16f,0.08f,0.24f);
        // Exhaust (dual)
        addBox(v, -0.32f,0.10f,-2.28f, 0.10f,0.08f,0.10f);
        addBox(v,  0.32f,0.10f,-2.28f, 0.10f,0.08f,0.10f);
        // Hood scoop
        addBox(v, 0f,0.64f,1.20f, 0.40f,0.08f,0.70f);
    }

    /** Camry — large luxurious sedan, smooth lines */
    private void buildCamryBody(List<Float> v){
        addBox(v, 0f,0.20f,0f, 1.85f,0.24f,4.80f);
        addBox(v, 0f,0.62f,0f, 1.84f,0.64f,4.60f);
        addBox(v, -0.94f,0.45f,0f, 0.04f,0.14f,4.40f);
        addBox(v,  0.94f,0.45f,0f, 0.04f,0.14f,4.40f);
        // Wide smooth hood
        addQuad(v, -0.88f,0.96f,0.70f, 0.88f,0.96f,0.70f,
                   0.84f,0.76f,2.35f, -0.84f,0.76f,2.35f, 0,0.97f,0.24f);
        addQuad(v, -0.82f,0.76f,2.38f, 0.82f,0.76f,2.38f,
                   0.76f,0.14f,2.50f, -0.76f,0.14f,2.50f, 0,0,1);
        // Tall smooth roof
        addBox(v, 0f,1.28f,-0.10f, 1.60f,0.44f,2.00f);
        // Rear deck
        addBox(v, 0f,0.90f,-2.00f, 1.84f,0.38f,1.10f);
        addQuad(v, -0.84f,0.76f,-2.58f, 0.84f,0.76f,-2.58f,
                   0.80f,0.14f,-2.65f, -0.80f,0.14f,-2.65f, 0,0,-1);
        // Bumpers
        addBox(v, 0f,0.20f,2.46f, 1.78f,0.24f,0.14f);
        addBox(v, 0f,0.20f,-2.62f, 1.78f,0.24f,0.14f);
        // Mirrors
        addBox(v, -0.96f,0.98f,0.95f, 0.16f,0.09f,0.26f);
        addBox(v,  0.96f,0.98f,0.95f, 0.16f,0.09f,0.26f);
        // Door handles x4
        addBox(v, -0.92f,0.80f,0.50f, 0.05f,0.06f,0.22f);
        addBox(v,  0.92f,0.80f,0.50f, 0.05f,0.06f,0.22f);
        addBox(v, -0.92f,0.80f,-0.70f, 0.05f,0.06f,0.22f);
        addBox(v,  0.92f,0.80f,-0.70f, 0.05f,0.06f,0.22f);
    }

    /** Kia K5 — modern sporty sedan, sharp lines */
    private void buildKiaBody(List<Float> v){
        addBox(v, 0f,0.18f,0f, 1.82f,0.22f,4.60f);
        addBox(v, 0f,0.58f,0f, 1.80f,0.58f,4.40f);
        addBox(v, -0.92f,0.40f,0f, 0.04f,0.12f,4.20f);
        addBox(v,  0.92f,0.40f,0f, 0.04f,0.12f,4.20f);
        // Aggressive hood crease
        addQuad(v, -0.84f,0.90f,0.65f, 0.84f,0.90f,0.65f,
                   0.80f,0.62f,2.28f, -0.80f,0.62f,2.28f, 0,0.94f,0.34f);
        addBox(v, 0f,0.68f,1.40f, 0.15f,0.08f,0.85f); // center hood crease
        addQuad(v, -0.78f,0.62f,2.32f, 0.78f,0.62f,2.32f,
                   0.72f,0.10f,2.44f, -0.72f,0.10f,2.44f, 0,0,1);
        // Sharp sloped roof (fastback)
        addQuad(v, -0.72f,1.08f,0.62f, 0.72f,1.08f,0.62f,
                   0.68f,1.05f,-1.75f, -0.68f,1.05f,-1.75f, 0,1,0);
        addBox(v, 0f,1.06f,-0.25f, 1.42f,0.36f,1.75f);
        // Low trunk
        addBox(v, 0f,0.82f,-1.98f, 1.80f,0.32f,0.75f);
        addBox(v, 0f,1.12f,-2.00f, 1.58f,0.07f,0.45f); // rear wing
        // Bumpers
        addBox(v, 0f,0.18f,2.40f, 1.74f,0.22f,0.16f);
        addBox(v, 0f,0.18f,-2.42f, 1.74f,0.22f,0.16f);
        // Mirrors
        addBox(v, -0.94f,0.90f,0.88f, 0.15f,0.08f,0.24f);
        addBox(v,  0.94f,0.90f,0.88f, 0.15f,0.08f,0.24f);
        // Tiger-nose grille effect (protrusions)
        addBox(v, 0f,0.42f,2.44f, 1.10f,0.22f,0.08f);
        // Side skirt
        addBox(v, -0.90f,0.24f,0f, 0.06f,0.06f,3.80f);
        addBox(v,  0.90f,0.24f,0f, 0.06f,0.06f,3.80f);
    }

    /** Police UAZ-style boxy body */
    private void buildPoliceBody(List<Float> v){
        addBox(v, 0f,0.22f,0f, 2.00f,0.28f,4.20f);
        addBox(v, 0f,0.80f,0f, 1.98f,0.90f,4.00f);
        addBox(v, 0f,1.55f,0f, 1.90f,0.55f,3.40f); // tall roof
        // Flat hood
        addQuad(v, -0.98f,1.30f,0.75f, 0.98f,1.30f,0.75f,
                   0.90f,1.25f,2.05f, -0.90f,1.25f,2.05f, 0,1,0);
        addQuad(v, -0.88f,1.25f,2.08f, 0.88f,1.25f,2.08f,
                   0.82f,0.22f,2.18f, -0.82f,0.22f,2.18f, 0,0,1);
        // Police bumper guards
        addBox(v, 0f,0.30f,2.18f, 1.85f,0.20f,0.20f);
        addBox(v, 0f,0.30f,-2.18f, 1.85f,0.20f,0.20f);
        // Siren bar (will be colored separately in draw)
        // Mirrors (large)
        addBox(v, -1.08f,1.10f,0.60f, 0.20f,0.12f,0.30f);
        addBox(v,  1.08f,1.10f,0.60f, 0.20f,0.12f,0.30f);
    }

    private void buildWheels(){
        List<Float> v = new ArrayList<>();
        int segs = 14;
        float r = 0.34f, wh = 0.22f; // radius, half-width
        float[][] wheelPos = {{-0.88f,0.34f,1.50f},{0.88f,0.34f,1.50f},{-0.88f,0.34f,-1.50f},{0.88f,0.34f,-1.50f}};
        for(float[] wp : wheelPos){
            float cx=wp[0], cy=wp[1], cz=wp[2];
            // Cylinder sides
            for(int i=0;i<segs;i++){
                float a0=(float)(i*2*Math.PI/segs), a1=(float)((i+1)*2*Math.PI/segs);
                float x0=(float)Math.cos(a0)*r, y0=(float)Math.sin(a0)*r;
                float x1=(float)Math.cos(a1)*r, y1=(float)Math.sin(a1)*r;
                float nx0=(float)Math.cos(a0), ny0=(float)Math.sin(a0);
                // outer face
                v.add(cx+x0);v.add(cy+y0);v.add(cz+wh);v.add(nx0);v.add(ny0);v.add(0f);
                v.add(cx+x1);v.add(cy+y1);v.add(cz+wh);v.add(nx0);v.add(ny0);v.add(0f);
                v.add(cx+x1);v.add(cy+y1);v.add(cz-wh);v.add(nx0);v.add(ny0);v.add(0f);
                v.add(cx+x0);v.add(cy+y0);v.add(cz+wh);v.add(nx0);v.add(ny0);v.add(0f);
                v.add(cx+x1);v.add(cy+y1);v.add(cz-wh);v.add(nx0);v.add(ny0);v.add(0f);
                v.add(cx+x0);v.add(cy+y0);v.add(cz-wh);v.add(nx0);v.add(ny0);v.add(0f);
                // front face
                v.add(cx);v.add(cy);v.add(cz+wh);v.add(0);v.add(0);v.add(1f);
                v.add(cx+x0);v.add(cy+y0);v.add(cz+wh);v.add(0);v.add(0);v.add(1f);
                v.add(cx+x1);v.add(cy+y1);v.add(cz+wh);v.add(0);v.add(0);v.add(1f);
                // back face
                v.add(cx);v.add(cy);v.add(cz-wh);v.add(0);v.add(0);v.add(-1f);
                v.add(cx+x1);v.add(cy+y1);v.add(cz-wh);v.add(0);v.add(0);v.add(-1f);
                v.add(cx+x0);v.add(cy+y0);v.add(cz-wh);v.add(0);v.add(0);v.add(-1f);
            }
        }
        wheelBuffer = makeBuffer(toArr(v));
        wheelVertexCount = v.size()/6;
    }

    private void buildGlass(){
        List<Float> v = new ArrayList<>();
        switch(carType){
            case NEXIA:
                addQuad(v, -0.70f,0.88f,0.55f, 0.70f,0.88f,0.55f,
                        0.66f,1.22f,0.20f, -0.66f,1.22f,0.20f, 0,0.6f,0.8f); // windshield
                addQuad(v, -0.66f,1.22f,-1.02f, 0.66f,1.22f,-1.02f,
                        0.70f,0.90f,-1.42f, -0.70f,0.90f,-1.42f, 0,0.5f,-0.87f); // rear
                break;
            case COBALT:
                addQuad(v, -0.68f,0.82f,0.50f, 0.68f,0.82f,0.50f,
                        0.63f,1.10f,0.12f, -0.63f,1.10f,0.12f, 0,0.55f,0.83f);
                addQuad(v, -0.63f,1.10f,-1.52f, 0.63f,1.10f,-1.52f,
                        0.68f,0.80f,-1.90f, -0.68f,0.80f,-1.90f, 0,0.45f,-0.89f);
                break;
            case CAMRY:
                addQuad(v, -0.84f,0.98f,0.68f, 0.84f,0.98f,0.68f,
                        0.80f,1.32f,0.25f, -0.80f,1.32f,0.25f, 0,0.58f,0.81f);
                addQuad(v, -0.80f,1.32f,-1.12f, 0.80f,1.32f,-1.12f,
                        0.84f,0.98f,-1.55f, -0.84f,0.98f,-1.55f, 0,0.5f,-0.87f);
                break;
            default:
                addQuad(v, -0.70f,0.88f,0.58f, 0.70f,0.88f,0.58f,
                        0.66f,1.18f,0.22f, -0.66f,1.18f,0.22f, 0,0.6f,0.8f);
                break;
        }
        glassBuffer = makeBuffer(toArr(v));
        glassVertexCount = v.size()/6;
    }

    private void buildLights(){
        List<Float> v = new ArrayList<>();
        // Headlights L/R
        addBox(v, -0.60f,0.38f,2.18f, 0.25f,0.12f,0.06f);
        addBox(v,  0.60f,0.38f,2.18f, 0.25f,0.12f,0.06f);
        // DRL strips
        addBox(v, -0.55f,0.28f,2.20f, 0.20f,0.04f,0.04f);
        addBox(v,  0.55f,0.28f,2.20f, 0.20f,0.04f,0.04f);
        // Taillights
        addBox(v, -0.60f,0.55f,-2.18f, 0.25f,0.12f,0.06f);
        addBox(v,  0.60f,0.55f,-2.18f, 0.25f,0.12f,0.06f);
        // Brake light strip
        addBox(v, 0f,0.68f,-2.18f, 1.50f,0.05f,0.04f);
        lightBuffer = makeBuffer(toArr(v));
        lightVertexCount = v.size()/6;
    }

    private void buildSiren(){
        List<Float> v = new ArrayList<>();
        // Siren light bar on roof
        addBox(v, 0f,1.70f,0.10f, 1.10f,0.15f,0.50f);
        sirenBuffer = makeBuffer(toArr(v));
        sirenVertexCount = v.size()/6;
    }

    // ---- DRAW ----
    public void draw(int aPos, int aNorm, int uColor, int uModel, int uMVP,
                     float[] vpMatrix, float[] modelMatrix, CarController car, boolean headlightsOn){
        float[] mvp = new float[16];

        // Body
        Matrix.multiplyMM(mvp,0,vpMatrix,0,modelMatrix,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,modelMatrix,0);
        GLES30.glUniform4f(uColor, carColor[0],carColor[1],carColor[2], 1f);
        drawBuf(bodyBuffer, bodyVertexCount, aPos, aNorm);

        // Wheels (apply wheel rotation)
        float[] wheelMat = new float[16];
        Matrix.setIdentityM(wheelMat,0);
        Matrix.translateM(wheelMat,0,car.x,car.y,car.z);
        Matrix.rotateM(wheelMat,0,car.yaw,0f,1f,0f);
        // Wheels rotate around local Z
        float[] wRot = new float[16];
        Matrix.setIdentityM(wRot,0);
        Matrix.rotateM(wRot,0,car.wheelRotation,0f,0f,1f);
        float[] combined = new float[16];
        Matrix.multiplyMM(combined,0,wheelMat,0,wRot,0);
        Matrix.multiplyMM(mvp,0,vpMatrix,0,combined,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,combined,0);
        GLES30.glUniform4f(uColor, 0.08f,0.08f,0.08f, 1f);
        drawBuf(wheelBuffer, wheelVertexCount, aPos, aNorm);

        // Glass
        Matrix.multiplyMM(mvp,0,vpMatrix,0,modelMatrix,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,modelMatrix,0);
        GLES30.glUniform4f(uColor, 0.50f,0.75f,0.90f, 0.85f);
        drawBuf(glassBuffer, glassVertexCount, aPos, aNorm);

        // Lights
        float lr = headlightsOn ? 1.0f : 0.85f;
        float lg = headlightsOn ? 0.98f : 0.82f;
        float lb = headlightsOn ? 0.82f : 0.70f;
        GLES30.glUniform4f(uColor, lr,lg,lb, 1f);
        drawBuf(lightBuffer, lightVertexCount, aPos, aNorm);

        // Police siren (only for police car)
        if(carType == CarType.POLICE){
            GLES30.glUniform4f(uColor, 0.1f,0.1f,0.9f, 1f);
            drawBuf(sirenBuffer, sirenVertexCount, aPos, aNorm);
        }
    }

    private void drawBuf(FloatBuffer buf, int count, int aPos, int aNorm){
        if(buf==null||count<=0) return;
        buf.position(0);
        GLES30.glEnableVertexAttribArray(aPos);
        GLES30.glEnableVertexAttribArray(aNorm);
        GLES30.glVertexAttribPointer(aPos, 3, GLES30.GL_FLOAT, false, 24, buf);
        buf.position(3);
        GLES30.glVertexAttribPointer(aNorm, 3, GLES30.GL_FLOAT, false, 24, buf);
        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, count);
    }
}