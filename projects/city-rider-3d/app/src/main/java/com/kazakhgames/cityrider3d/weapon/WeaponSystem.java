package com.kazakhgames.cityrider3d.weapon;

import android.opengl.GLES30;
import android.opengl.Matrix;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.ArrayList;
import java.util.List;

public class WeaponSystem {
    public enum WeaponType { PISTOL, SHOTGUN, AK74 }

    public WeaponType currentWeapon = WeaponType.PISTOL;
    public int[] ammo = {60, 30, 90};
    public float shootCooldown = 0f;

    public static class Bullet {
        public float x, y, z, dx, dy, dz, life;
        public Bullet(float x,float y,float z,float dx,float dy,float dz){
            this.x=x;this.y=y;this.z=z;this.dx=dx;this.dy=dy;this.dz=dz;this.life=1.5f;
        }
    }
    public final List<Bullet> bullets = new ArrayList<>();
    private FloatBuffer bulletBuf;
    private int bulletVertCount;

    public WeaponSystem(){ buildBulletMesh(); }

    private void buildBulletMesh(){
        float s = 0.10f;
        float[] v = {
            0,s,0, 0,1,0,  s,0,0, 1,0,0,  0,0,s, 0,0,1,
            0,s,0, 0,1,0,  0,0,s, 0,0,1,  -s,0,0,-1,0,0,
            0,s,0, 0,1,0,  -s,0,0,-1,0,0, 0,0,-s,0,0,-1,
            0,s,0, 0,1,0,  0,0,-s,0,0,-1, s,0,0, 1,0,0,
            0,-s,0,0,-1,0, s,0,0, 1,0,0,  0,0,-s,0,0,-1,
            0,-s,0,0,-1,0, 0,0,-s,0,0,-1, -s,0,0,-1,0,0,
            0,-s,0,0,-1,0, -s,0,0,-1,0,0, 0,0,s, 0,0,1,
            0,-s,0,0,-1,0, 0,0,s, 0,0,1,  s,0,0, 1,0,0
        };
        ByteBuffer bb = ByteBuffer.allocateDirect(v.length*4);
        bb.order(ByteOrder.nativeOrder());
        bulletBuf = bb.asFloatBuffer();
        bulletBuf.put(v); bulletBuf.position(0);
        bulletVertCount = v.length/6;
    }

    public void switchWeapon(){
        int next = (currentWeapon.ordinal()+1) % WeaponType.values().length;
        currentWeapon = WeaponType.values()[next];
    }

    public boolean shoot(float fromX, float fromY, float fromZ, float yawDeg){
        if(shootCooldown > 0) return false;
        int wi = currentWeapon.ordinal();
        if(ammo[wi] <= 0) return false;
        ammo[wi]--;
        double rad = Math.toRadians(yawDeg);
        float bdx = (float)Math.sin(rad);
        float bdz = (float)Math.cos(rad);
        float sp = 48f;
        switch(currentWeapon){
            case PISTOL:
                bullets.add(new Bullet(fromX,fromY,fromZ, bdx*sp,0,bdz*sp));
                shootCooldown = 0.28f; break;
            case SHOTGUN:
                for(int i=-2;i<=2;i++){
                    double sr = Math.toRadians(yawDeg+i*9);
                    bullets.add(new Bullet(fromX,fromY,fromZ, (float)Math.sin(sr)*sp*0.7f,0,(float)Math.cos(sr)*sp*0.7f));
                }
                shootCooldown = 0.85f; break;
            case AK74:
                float spr = (float)(Math.random()*0.09-0.045);
                bullets.add(new Bullet(fromX,fromY,fromZ,(bdx+spr)*sp,0,(bdz+spr)*sp));
                shootCooldown = 0.09f; break;
        }
        return true;
    }

    public void update(float dt){
        if(shootCooldown>0) shootCooldown-=dt;
        for(int i=bullets.size()-1;i>=0;i--){
            Bullet b=bullets.get(i);
            b.x+=b.dx*dt; b.y+=b.dy*dt; b.z+=b.dz*dt;
            b.life-=dt;
            if(b.life<=0) bullets.remove(i);
        }
    }

    public void draw(int aPos, int aNorm, int uColor, int uModel, int uMVP, float[] vpMatrix){
        float[] model=new float[16], mvp=new float[16];
        for(Bullet b : bullets){
            Matrix.setIdentityM(model,0);
            Matrix.translateM(model,0,b.x,b.y+0.8f,b.z);
            Matrix.multiplyMM(mvp,0,vpMatrix,0,model,0);
            GLES30.glUniformMatrix4fv(uMVP,1,false,mvp,0);
            GLES30.glUniformMatrix4fv(uModel,1,false,model,0);
            GLES30.glUniform4f(uColor,1f,0.9f,0.2f,1f);
            bulletBuf.position(0);
            GLES30.glEnableVertexAttribArray(aPos);
            GLES30.glEnableVertexAttribArray(aNorm);
            GLES30.glVertexAttribPointer(aPos,3,GLES30.GL_FLOAT,false,24,bulletBuf);
            bulletBuf.position(3);
            GLES30.glVertexAttribPointer(aNorm,3,GLES30.GL_FLOAT,false,24,bulletBuf);
            GLES30.glDrawArrays(GLES30.GL_TRIANGLES,0,bulletVertCount);
        }
    }

    public String getWeaponName(){
        switch(currentWeapon){
            case PISTOL: return "Пистолет";
            case SHOTGUN: return "Мылтык";
            case AK74: return "AK-74";
        }
        return "?";
    }

    public int getCurrentAmmo(){ return ammo[currentWeapon.ordinal()]; }
}