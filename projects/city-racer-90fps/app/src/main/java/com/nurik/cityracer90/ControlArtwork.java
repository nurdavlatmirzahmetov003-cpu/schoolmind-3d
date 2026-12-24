package com.nurik.cityracer90;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;

final class ControlArtwork {
    private ControlArtwork() {}

    static Bitmap steeringWheel() {
        Bitmap bitmap = Bitmap.createBitmap(512,512,Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bitmap);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(57);
        p.setColor(0x60000000);
        c.drawCircle(256,265,211,p);
        p.setShader(new LinearGradient(0,20,440,495,new int[]{0xff656969,0xff202424,0xff080a0b,0xff444849},null,Shader.TileMode.CLAMP));
        c.drawCircle(256,256,211,p);
        p.setShader(null);
        p.setStrokeWidth(2);
        p.setColor(0xff90938c);
        for(int i=0;i<120;i++) {
            double a=i*Math.PI/60;
            float x=256+(float)Math.cos(a)*190, y=256+(float)Math.sin(a)*190;
            c.drawLine(x,y,x+(float)Math.cos(a+.25)*5,y+(float)Math.sin(a+.25)*5,p);
        }
        p.setStyle(Paint.Style.FILL);
        for(int rotation:new int[]{-90,90,180}) {
            c.save(); c.rotate(rotation,256,256);
            Path spoke=new Path();
            spoke.moveTo(222,235); spoke.lineTo(216,74); spoke.lineTo(250,48);
            spoke.lineTo(278,225); spoke.close();
            p.setShader(new LinearGradient(210,0,280,0,new int[]{0xff373d3e,0xffbbc3c3,0xff666f70,0xffd5dad8},null,Shader.TileMode.CLAMP));
            c.drawPath(spoke,p); p.setShader(null); c.restore();
        }
        p.setShader(new LinearGradient(180,180,340,345,0xff484d4d,0xff121516,Shader.TileMode.CLAMP));
        c.drawRoundRect(173,180,339,331,46,46,p);
        p.setShader(null);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2); p.setColor(0xff636a6a);
        c.drawRoundRect(173,180,339,331,46,46,p);
        p.setColor(0xffbac4be); p.setStrokeWidth(5);
        c.drawLine(241,247,256,268,p); c.drawLine(256,268,276,237,p);
        return bitmap;
    }

    static Bitmap pedal(boolean gas) {
        Bitmap b=Bitmap.createBitmap(192,288,Bitmap.Config.ARGB_8888);
        Canvas c=new Canvas(b); Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        float left=gas?48:13, right=gas?153:179, top=gas?16:93;
        p.setColor(0xff292e2e); c.drawRoundRect(81,0,113,160,8,8,p);
        p.setColor(0x88000000); c.drawRoundRect(left-4,top+6,right+5,284,15,15,p);
        p.setShader(new LinearGradient(left,0,right,200,new int[]{0xff737b7d,0xffe0e4e2,0xff9ba6a7,0xff555f61},null,Shader.TileMode.CLAMP));
        c.drawRoundRect(left,top,right,276,12,12,p); p.setShader(null);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(2); p.setColor(0xfff0f3ef);
        c.drawRoundRect(left+3,top+3,right-3,273,10,10,p); p.setStyle(Paint.Style.FILL);
        for(float y=top+30;y<255;y+=27) {
            p.setColor(0xff2a3031); c.drawRoundRect(left+14,y,right-14,y+12,5,5,p);
            p.setColor(0xff717979); c.drawRoundRect(left+15,y+10,right-15,y+13,2,2,p);
        }
        p.setColor(Color.GRAY);
        for(float x:new float[]{left+12,right-12}) for(float y:new float[]{top+12,264}) c.drawCircle(x,y,3,p);
        return b;
    }
}
