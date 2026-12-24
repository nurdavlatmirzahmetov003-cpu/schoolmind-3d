package com.nurik.cityracer90;

import android.app.Instrumentation;
import android.os.Bundle;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;

/** Runs the actual simulation on Android without mocking its coordinate system. */
public final class DrivingRegressionRunner extends Instrumentation {
    @Override public void onCreate(Bundle arguments) { super.onCreate(arguments); start(); }
    @Override public void onStart() {
        Bundle result=new Bundle();
        try {
            int checks=0;
            for(float yaw:new float[]{0f,(float)Math.PI/2,(float)Math.PI, -(float)Math.PI/2}) {
                for(float steer:new float[]{-1,1}) for(float speed:new float[]{8,-8}) {
                    Object sim=simulation(); Object car=field(sim,"player").get(sim);
                    field(car,"x").setFloat(car,0);field(car,"z").setFloat(car,0);
                    field(car,"yaw").setFloat(car,yaw);field(car,"speed").setFloat(car,speed);
                    GameGLSurfaceView.Controls c=new GameGLSurfaceView.Controls();c.steer=steer;
                    Method update=sim.getClass().getDeclaredMethod("updateDriving",GameGLSurfaceView.Controls.class,float.class,float.class);
                    update.setAccessible(true);
                    for(int i=0;i<45;i++)update.invoke(sim,c,1f/120f,1f);
                    float delta=field(car,"yaw").getFloat(car)-yaw;
                    check(delta*steer*Math.signum(speed)<0,"Steering inversion at heading "+yaw);
                    float screenRight=-field(car,"x").getFloat(car)*(float)Math.cos(yaw)+field(car,"z").getFloat(car)*(float)Math.sin(yaw);
                    check(screenRight*steer>0,"Projected car movement disagrees with wheel");checks++;
                }
            }
            Object sim=simulation();Object car=field(sim,"player").get(sim);
            Method update=sim.getClass().getDeclaredMethod("updateDriving",GameGLSurfaceView.Controls.class,float.class,float.class);update.setAccessible(true);
            GameGLSurfaceView.Controls c=new GameGLSurfaceView.Controls();c.steer=1;
            for(int i=0;i<120;i++)update.invoke(sim,c,1f/120f,1f);
            check(Math.abs(field(car,"yaw").getFloat(car))<.0001f,"Stationary car rotates");checks++;
            field(car,"speed").setFloat(car,5f);c.brake=true;c.steer=0;
            for(int i=0;i<180;i++) {update.invoke(sim,c,1f/120f,1f);check(field(car,"speed").getFloat(car)>=0,"Brake engages reverse");}
            check(field(car,"speed").getFloat(car)==0f,"Brake does not stop");checks++;
            c.reset();c.gearRequest=1;c.throttle=true;
            for(int i=0;i<30;i++)update.invoke(sim,c,1f/120f,1f);
            check(field(car,"speed").getFloat(car)<0,"R does not reverse");checks++;
            c.gearRequest=3;update.invoke(sim,c,1f/120f,1f);
            check(field(sim,"gear").getInt(sim)==1,"Gear changes while moving");checks++;
            result.putString("stream","PASS: "+checks+" steering, projection, braking and gearbox checks\n");finish(-1,result);
        } catch(Throwable e) {result.putString("stream","FAIL: "+e+"\n");finish(0,result);}
    }
    private Object simulation() throws Exception {
        Class<?> type=Class.forName("com.nurik.cityracer90.GameGLSurfaceView$Simulation");
        Constructor<?> ctor=type.getDeclaredConstructor();ctor.setAccessible(true);Object sim=ctor.newInstance();
        Method reset=type.getDeclaredMethod("reset");reset.setAccessible(true);reset.invoke(sim);return sim;
    }
    private static Field field(Object obj,String name) throws Exception {
        Class<?> type=obj.getClass();
        while(type!=null) {try {Field f=type.getDeclaredField(name);f.setAccessible(true);return f;}catch(NoSuchFieldException e){type=type.getSuperclass();}}
        throw new NoSuchFieldException(name);
    }
    private static void check(boolean value,String message) {if(!value)throw new AssertionError(message);}
}
