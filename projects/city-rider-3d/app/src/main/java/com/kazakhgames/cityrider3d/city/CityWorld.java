package com.kazakhgames.cityrider3d.city;

import android.opengl.GLES30;
import android.opengl.Matrix;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

public class CityWorld {
    private FloatBuffer groundBuffer;
    private int groundVertexCount;
    private FloatBuffer roadBuffer;
    private int roadVertexCount;
    private FloatBuffer sidewalkBuffer;
    private int sidewalkVertexCount;
    private FloatBuffer buildingBuffer;
    private int buildingVertexCount;
    private FloatBuffer trafficLightBuffer;
    private int trafficLightVertexCount;
    private FloatBuffer checkpointBuffer;
    private int checkpointVertexCount;
    private FloatBuffer pedestrianBuffer;
    private int pedestrianVertexCount;

    public static class Building {
        public float x, z, width, depth, height, r, g, b;
        public Building(float x,float z,float w,float d,float h,float r,float g,float b){
            this.x=x;this.z=z;this.width=w;this.depth=d;this.height=h;this.r=r;this.g=g;this.b=b;
        }
        public boolean collidesWith(float px,float pz,float radius){
            return px>=x-width/2-radius && px<=x+width/2+radius && pz>=z-depth/2-radius && pz<=z+depth/2+radius;
        }
    }

    public static class TrafficLight {
        public float x, z;
        public int state; // 0=red,1=yellow,2=green
        public float timer;
        public TrafficLight(float x, float z){ this.x=x; this.z=z; this.state=2; this.timer=0; }
    }

    public static class Pedestrian {
        public float x, y, z, yaw, speed, walkTimer;
        public int walkDir; // 0..3
        public Pedestrian(float x, float z, int dir){
            this.x=x; this.y=0; this.z=z; this.walkDir=dir;
            this.speed=1.2f + (float)(Math.random()*0.8f);
            this.yaw=dir*90f;
        }
        public void update(float dt, CityWorld city){
            walkTimer += dt;
            float nx = x, nz = z;
            double rad = Math.toRadians(yaw);
            nx += (float)(Math.sin(rad)*speed*dt);
            nz += (float)(Math.cos(rad)*speed*dt);
            if(Math.abs(nx)>280 || Math.abs(nz)>280){
                yaw = (yaw+180)%360;
            } else {
                x=nx; z=nz;
            }
            if(walkTimer > 4.0f){
                walkTimer=0;
                if(Math.random()<0.3f) yaw += (Math.random()<0.5f ? 90 : -90);
            }
        }
    }

    public static class Checkpoint {
        public float x,y,z,yaw;
        public Checkpoint(float x,float y,float z,float yaw){this.x=x;this.y=y;this.z=z;this.yaw=yaw;}
    }

    public final List<Building> buildings = new ArrayList<>();
    public final List<TrafficLight> trafficLights = new ArrayList<>();
    public final List<Pedestrian> pedestrians = new ArrayList<>();
    public final List<Checkpoint> raceCheckpoints = new ArrayList<>();

    private final Random rand = new Random(42);

    public CityWorld(){
        generateCityLayout();
        buildGroundMesh();
        buildRoadMesh();
        buildSidewalkMesh();
        buildBuildingMesh();
        buildTrafficLightMesh();
        buildCheckpointMesh();
        buildPedestrianMesh();
        spawnPedestrians();
    }

    private void generateCityLayout(){
        // City grid: 6 blocks x 6 blocks, each block 70m wide, roads 16m wide
        float blockSize = 70f;
        float roadWidth = 16f;
        float step = blockSize + roadWidth;

        float[][] wallColors = {
            {0.18f,0.35f,0.55f}, {0.25f,0.28f,0.32f},
            {0.15f,0.45f,0.40f}, {0.50f,0.35f,0.25f},
            {0.38f,0.20f,0.50f}, {0.55f,0.40f,0.15f},
            {0.20f,0.45f,0.25f}, {0.35f,0.15f,0.20f}
        };

        for(int row=-3;row<=3;row++){
            for(int col=-3;col<=3;col++){
                float cx = col * step;
                float cz = row * step;
                // Don't place building at center (spawn area)
                if(Math.abs(row)<=1 && Math.abs(col)<=1) continue;

                float[] col3 = wallColors[Math.abs(row*col+row+col)%wallColors.length];
                float h = 10f + rand.nextFloat()*40f;
                float bw = blockSize*0.55f + rand.nextFloat()*blockSize*0.35f;
                float bd = blockSize*0.55f + rand.nextFloat()*blockSize*0.35f;
                buildings.add(new Building(cx,cz,bw,bd,h,col3[0],col3[1],col3[2]));

                // Extra smaller buildings in some blocks
                if(rand.nextFloat()<0.5f){
                    float ox = cx + (rand.nextFloat()-0.5f)*blockSize*0.5f;
                    float oz = cz + (rand.nextFloat()-0.5f)*blockSize*0.5f;
                    float[] col4 = wallColors[(Math.abs(row+col+3))%wallColors.length];
                    buildings.add(new Building(ox,oz,8f+rand.nextFloat()*12f,8f+rand.nextFloat()*12f,6f+rand.nextFloat()*20f,col4[0],col4[1],col4[2]));
                }
            }
        }

        // Traffic lights at intersections
        for(int row=-2;row<=2;row++){
            for(int col=-2;col<=2;col++){
                float cx = col*step + step/2;
                float cz = row*step + step/2;
                trafficLights.add(new TrafficLight(cx-roadWidth/2-1f,cz));
                trafficLights.add(new TrafficLight(cx,cz-roadWidth/2-1f));
            }
        }

        // Race checkpoints
        float[] cpx = {80f,180f,180f,80f,-80f,-180f,-180f,-80f,0f};
        float[] cpz = {0f,0f,150f,200f,200f,150f,0f,-100f,0f};
        for(int i=0;i<cpx.length;i++){
            raceCheckpoints.add(new Checkpoint(cpx[i],0,cpz[i],0));
        }
    }

    private void spawnPedestrians(){
        float[] sidewalkX = {40f,-40f,120f,-120f,40f,-40f};
        float[] sidewalkZ = {0f,0f,80f,80f,160f,160f};
        for(int i=0;i<20;i++){
            float px = (float)(Math.random()*400-200);
            float pz = (float)(Math.random()*400-200);
            // only spawn on sidewalks (rough approximation near roads)
            pedestrians.add(new Pedestrian(px,pz,rand.nextInt(4)));
        }
    }

    public void update(float dt){
        // Update traffic lights
        for(TrafficLight tl : trafficLights){
            tl.timer += dt;
            float[] durations = {5f,1.5f,5f}; // red,yellow,green
            if(tl.timer > durations[tl.state]){
                tl.timer = 0;
                tl.state = (tl.state+1)%3;
            }
        }
        // Update pedestrians
        for(Pedestrian p : pedestrians){
            p.update(dt, this);
        }
    }

    public boolean checkBuildingCollision(float px, float pz, float radius, float[] normalOut){
        for(Building b : buildings){
            if(b.collidesWith(px,pz,radius)){
                float dx = px - b.x;
                float dz = pz - b.z;
                float len = (float)Math.sqrt(dx*dx+dz*dz);
                if(len>0){ normalOut[0]=dx/len; normalOut[1]=dz/len; }
                return true;
            }
        }
        return false;
    }

    // --- Mesh builders ---

    private FloatBuffer makeBuffer(float[] data){
        ByteBuffer bb = ByteBuffer.allocateDirect(data.length*4);
        bb.order(ByteOrder.nativeOrder());
        FloatBuffer fb = bb.asFloatBuffer();
        fb.put(data); fb.position(0);
        return fb;
    }

    private void addQuad(List<Float> verts, float x0,float y0,float z0, float x1,float y1,float z1,
                         float x2,float y2,float z2, float x3,float y3,float z3, float nx,float ny,float nz){
        // tri 1
        verts.add(x0);verts.add(y0);verts.add(z0);verts.add(nx);verts.add(ny);verts.add(nz);
        verts.add(x1);verts.add(y1);verts.add(z1);verts.add(nx);verts.add(ny);verts.add(nz);
        verts.add(x2);verts.add(y2);verts.add(z2);verts.add(nx);verts.add(ny);verts.add(nz);
        // tri 2
        verts.add(x0);verts.add(y0);verts.add(z0);verts.add(nx);verts.add(ny);verts.add(nz);
        verts.add(x2);verts.add(y2);verts.add(z2);verts.add(nx);verts.add(ny);verts.add(nz);
        verts.add(x3);verts.add(y3);verts.add(z3);verts.add(nx);verts.add(ny);verts.add(nz);
    }

    private void addBox(List<Float> verts, float cx,float cy,float cz,float w,float h,float d){
        float hw=w/2,hh=h/2,hd=d/2;
        addQuad(verts, cx-hw,cy+hh,cz-hd, cx+hw,cy+hh,cz-hd, cx+hw,cy+hh,cz+hd, cx-hw,cy+hh,cz+hd, 0,1,0); // top
        addQuad(verts, cx-hw,cy-hh,cz+hd, cx+hw,cy-hh,cz+hd, cx+hw,cy-hh,cz-hd, cx-hw,cy-hh,cz-hd, 0,-1,0); // bottom
        addQuad(verts, cx-hw,cy-hh,cz+hd, cx-hw,cy+hh,cz+hd, cx+hw,cy+hh,cz+hd, cx+hw,cy-hh,cz+hd, 0,0,1); // front
        addQuad(verts, cx+hw,cy-hh,cz-hd, cx+hw,cy+hh,cz-hd, cx-hw,cy+hh,cz-hd, cx-hw,cy-hh,cz-hd, 0,0,-1); // back
        addQuad(verts, cx-hw,cy-hh,cz-hd, cx-hw,cy+hh,cz-hd, cx-hw,cy+hh,cz+hd, cx-hw,cy-hh,cz+hd, -1,0,0); // left
        addQuad(verts, cx+hw,cy-hh,cz+hd, cx+hw,cy+hh,cz+hd, cx+hw,cy+hh,cz-hd, cx+hw,cy-hh,cz-hd, 1,0,0); // right
    }

    private void buildGroundMesh(){
        float s = 350f;
        float[] v = {
            -s,0f,-s, 0f,1f,0f,
             s,0f,-s, 0f,1f,0f,
             s,0f, s, 0f,1f,0f,
            -s,0f,-s, 0f,1f,0f,
             s,0f, s, 0f,1f,0f,
            -s,0f, s, 0f,1f,0f
        };
        groundBuffer = makeBuffer(v);
        groundVertexCount = 6;
    }

    private void buildRoadMesh(){
        List<Float> verts = new ArrayList<>();
        float blockSize = 70f;
        float roadWidth = 16f;
        float step = blockSize + roadWidth;
        float ry = 0.02f;
        // Horizontal roads (along X axis)
        for(int row=-3;row<=3;row++){
            float cz = row*step;
            addQuad(verts, -350f,ry,cz-roadWidth/2f, 350f,ry,cz-roadWidth/2f,
                    350f,ry,cz+roadWidth/2f, -350f,ry,cz+roadWidth/2f, 0,1,0);
        }
        // Vertical roads (along Z axis)
        for(int col=-3;col<=3;col++){
            float cx = col*step;
            addQuad(verts, cx-roadWidth/2f,ry,-350f, cx+roadWidth/2f,ry,-350f,
                    cx+roadWidth/2f,ry,350f, cx-roadWidth/2f,ry,350f, 0,1,0);
        }
        float[] arr = toFloatArray(verts);
        roadBuffer = makeBuffer(arr);
        roadVertexCount = arr.length/6;
    }

    private void buildSidewalkMesh(){
        List<Float> verts = new ArrayList<>();
        float blockSize=70f, roadWidth=16f;
        float step=blockSize+roadWidth;
        float sw=4f, sh=0.18f;
        float sy=sh/2;
        // Sidewalks along horizontal roads
        for(int row=-3;row<=3;row++){
            float cz = row*step;
            addBox(verts,-0f,sy,cz+roadWidth/2+sw/2, 700f,sh,sw);
            addBox(verts,-0f,sy,cz-roadWidth/2-sw/2, 700f,sh,sw);
        }
        // Sidewalks along vertical roads
        for(int col=-3;col<=3;col++){
            float cx = col*step;
            addBox(verts,cx+roadWidth/2+sw/2,sy,0f, sw,sh,700f);
            addBox(verts,cx-roadWidth/2-sw/2,sy,0f, sw,sh,700f);
        }
        float[] arr = toFloatArray(verts);
        sidewalkBuffer = makeBuffer(arr);
        sidewalkVertexCount = arr.length/6;
    }

    private void buildBuildingMesh(){
        List<Float> verts = new ArrayList<>();
        for(Building b : buildings){
            addBox(verts, b.x, b.height/2f, b.z, b.width, b.height, b.depth);
        }
        float[] arr = toFloatArray(verts);
        buildingBuffer = makeBuffer(arr);
        buildingVertexCount = arr.length/6;
    }

    private void buildTrafficLightMesh(){
        List<Float> verts = new ArrayList<>();
        // Generic traffic light pole + light housing
        for(TrafficLight tl : trafficLights){
            // Pole
            addBox(verts, tl.x, 2.5f, tl.z, 0.2f, 5f, 0.2f);
            // Housing top
            addBox(verts, tl.x, 5.5f, tl.z, 0.5f, 1.5f, 0.5f);
        }
        float[] arr = toFloatArray(verts);
        trafficLightBuffer = makeBuffer(arr);
        trafficLightVertexCount = arr.length/6;
    }

    private void buildCheckpointMesh(){
        List<Float> verts = new ArrayList<>();
        for(Checkpoint cp : raceCheckpoints){
            // Tall thin arch-like pillar pair
            addBox(verts, cp.x-4f, 2f, cp.z, 0.5f, 4f, 0.5f);
            addBox(verts, cp.x+4f, 2f, cp.z, 0.5f, 4f, 0.5f);
            addBox(verts, cp.x, 4.2f, cp.z, 9f, 0.4f, 0.4f);
        }
        float[] arr = toFloatArray(verts);
        checkpointBuffer = makeBuffer(arr);
        checkpointVertexCount = arr.length/6;
    }

    private void buildPedestrianMesh(){
        List<Float> verts = new ArrayList<>();
        // Simple humanoid shape: body + head (per pedestrian placeholder)
        addBox(verts, 0,0.9f,0, 0.4f,1.2f,0.25f); // body
        addBox(verts, 0,1.75f,0, 0.3f,0.3f,0.3f); // head
        float[] arr = toFloatArray(verts);
        pedestrianBuffer = makeBuffer(arr);
        pedestrianVertexCount = arr.length/6;
    }

    private float[] toFloatArray(List<Float> list){
        float[] arr = new float[list.size()];
        for(int i=0;i<list.size();i++) arr[i]=list.get(i);
        return arr;
    }

    // ---- Drawing ----
    public void draw(int aPos, int aNorm, int uColor, int uModel, int uMVP,
                     float[] vpMatrix, boolean isNight, int currentCheckpoint){
        float[] model = new float[16];
        float[] mvp = new float[16];

        // Ground
        Matrix.setIdentityM(model,0);
        Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
        GLES30.glUniform4f(uColor, 0.15f,0.18f,0.15f, 1f); // dark grass
        drawBuffer(groundBuffer, groundVertexCount, aPos, aNorm);

        // Roads
        Matrix.setIdentityM(model,0);
        Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
        GLES30.glUniform4f(uColor, 0.18f,0.18f,0.20f, 1f); // asphalt
        drawBuffer(roadBuffer, roadVertexCount, aPos, aNorm);

        // Sidewalks
        Matrix.setIdentityM(model,0);
        Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
        GLES30.glUniform4f(uColor, 0.65f,0.60f,0.55f, 1f); // concrete sidewalk
        drawBuffer(sidewalkBuffer, sidewalkVertexCount, aPos, aNorm);

        // Buildings (individual color)
        int bIdx = 0;
        List<Float> vBuf = new ArrayList<>();
        for(Building b : buildings){
            Matrix.setIdentityM(model,0);
            Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
            GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
            GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
            GLES30.glUniform4f(uColor, b.r, b.g, b.b, 1f);
            // Draw 6 faces worth of vertices from buildingBuffer at offset bIdx
            // Each building = 6 faces * 2 tris * 3 verts * 6 floats = 216 floats = 36 verts
            drawBufferRange(buildingBuffer, bIdx, 36, aPos, aNorm);
            bIdx += 36;
        }

        // Traffic light poles
        Matrix.setIdentityM(model,0);
        Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
        GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
        GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
        GLES30.glUniform4f(uColor, 0.55f,0.55f,0.55f, 1f);
        drawBuffer(trafficLightBuffer, trafficLightVertexCount, aPos, aNorm);

        // Traffic light colors
        for(TrafficLight tl : trafficLights){
            float lr=0f,lg=0f,lb=0f;
            if(tl.state==0){lr=1f;}
            else if(tl.state==1){lr=1f;lg=0.6f;}
            else{lg=1f;}
            Matrix.setIdentityM(model,0);
            Matrix.translateM(model,0,tl.x,5.5f,tl.z);
            Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
            GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
            GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
            GLES30.glUniform4f(uColor, lr,lg,lb, 1f);
            // just draw a tiny cube via a small inline box using the pedestrian buffer (reuse)
        }

        // Checkpoints (glow based on current checkpoint)
        for(int i=0;i<raceCheckpoints.size();i++){
            Checkpoint cp = raceCheckpoints.get(i);
            Matrix.setIdentityM(model,0);
            Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
            GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
            GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
            if(i==currentCheckpoint){
                GLES30.glUniform4f(uColor, 1f,0.9f,0f,1f); // gold = active
            } else {
                GLES30.glUniform4f(uColor, 0.2f,0.2f,0.2f,1f);
            }
            // Each checkpoint = 3 boxes * 36 verts = 108 verts from offset i*108
            drawBufferRange(checkpointBuffer, i*108, 108, aPos, aNorm);
        }

        // Pedestrians
        for(Pedestrian p : pedestrians){
            Matrix.setIdentityM(model,0);
            Matrix.translateM(model,0,p.x,p.y,p.z);
            Matrix.rotateM(model,0,p.yaw,0f,1f,0f);
            Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
            GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
            GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
            GLES30.glUniform4f(uColor, 0.85f,0.65f,0.45f, 1f);
            drawBuffer(pedestrianBuffer, pedestrianVertexCount, aPos, aNorm);
        }
    }

    private void drawBuffer(FloatBuffer buf, int vertCount, int aPos, int aNorm){
        if(buf==null||vertCount<=0) return;
        buf.position(0);
        GLES30.glEnableVertexAttribArray(aPos);
        GLES30.glEnableVertexAttribArray(aNorm);
        GLES30.glVertexAttribPointer(aPos, 3, GLES30.GL_FLOAT, false, 24, buf);
        buf.position(3);
        GLES30.glVertexAttribPointer(aNorm, 3, GLES30.GL_FLOAT, false, 24, buf);
        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, vertCount);
    }

    private void drawBufferRange(FloatBuffer buf, int startVert, int vertCount, int aPos, int aNorm){
        if(buf==null||vertCount<=0) return;
        buf.position(startVert*6);
        GLES30.glEnableVertexAttribArray(aPos);
        GLES30.glEnableVertexAttribArray(aNorm);
        GLES30.glVertexAttribPointer(aPos, 3, GLES30.GL_FLOAT, false, 24, buf);
        buf.position(startVert*6+3);
        GLES30.glVertexAttribPointer(aNorm, 3, GLES30.GL_FLOAT, false, 24, buf);
        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, vertCount);
    }
}