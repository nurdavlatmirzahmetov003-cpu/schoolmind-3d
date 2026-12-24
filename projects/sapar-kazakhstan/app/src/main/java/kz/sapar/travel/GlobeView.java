package kz.sapar.travel;

import android.content.Context;
import android.graphics.PixelFormat;
import android.opengl.*;
import android.os.SystemClock;
import java.nio.*;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** Actual 3D geometry with perspective projection, lighting and orbiting flight paths. */
public final class GlobeView extends GLSurfaceView {
  final Scene scene = new Scene();

  public GlobeView(Context c) {
    super(c);
    setEGLContextClientVersion(2);
    setEGLConfigChooser(8, 8, 8, 8, 16, 0);
    setZOrderOnTop(true);
    getHolder().setFormat(PixelFormat.TRANSLUCENT);
    setPreserveEGLContextOnPause(true);
    setRenderer(scene);
    setRenderMode(RENDERMODE_CONTINUOUSLY);
    setContentDescription("Айналатын 3D саяхат ғаламшары және ұшақ орбитасы");
  }

  static final class Scene implements Renderer {
    int program, position, normal, mvp, model, tint, mode;
    int sphereCount;
    FloatBuffer sphere, normals, ring, plane;
    final float[] projection = new float[16],
        view = new float[16],
        world = new float[16],
        vp = new float[16],
        matrix = new float[16];
    long start = SystemClock.uptimeMillis();
    volatile boolean animated = true, ready = false;
    volatile int frames = 0;

    static FloatBuffer buffer(float[] a) {
      FloatBuffer b =
          ByteBuffer.allocateDirect(a.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
      b.put(a).position(0);
      return b;
    }

    static final String V =
        "uniform mat4 uMvp; uniform mat4 uModel; attribute vec3 aPosition; attribute vec3 aNormal;"
            + " varying vec3 vN; varying vec3 vP; void"
            + " main(){gl_Position=uMvp*vec4(aPosition,1.0);vN=normalize(mat3(uModel)*aNormal);vP=aPosition;gl_PointSize=7.0;}";
    static final String F =
        "precision mediump float; uniform vec4 uTint; uniform float uMode; varying vec3 vN; varying"
            + " vec3 vP; void main(){if(uMode>0.5){gl_FragColor=uTint;return;}vec3"
            + " p=normalize(vP);float"
            + " land=sin(p.x*9.0+p.z*3.0)*cos(p.y*7.0)+sin(p.z*13.0+p.y*4.0)*0.4;vec3"
            + " ocean=vec3(0.22,0.29,0.69);vec3 terrain=vec3(0.31,0.77,0.81);vec3"
            + " base=mix(ocean,terrain,smoothstep(0.15,0.32,land));float"
            + " lat=abs(sin(asin(p.y)*12.0));float lon=abs(sin(atan(p.z,p.x)*12.0));float"
            + " grid=1.0-smoothstep(0.015,0.05,min(lat,lon));base=mix(base,vec3(0.72,0.8,1.0),grid*0.2);float"
            + " light=max(dot(normalize(vN),normalize(vec3(-0.4,0.7,1.5))),0.0);float"
            + " rim=pow(1.0-max(vN.z,0.0),3.0);gl_FragColor=vec4(base*(0.36+light*0.76)+vec3(0.41,0.23,0.74)*rim*0.75,1.0);}";

    int shader(int kind, String src) {
      int s = GLES20.glCreateShader(kind);
      GLES20.glShaderSource(s, src);
      GLES20.glCompileShader(s);
      int[] ok = {0};
      GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
      if (ok[0] == 0) throw new IllegalStateException(GLES20.glGetShaderInfoLog(s));
      return s;
    }

    public void onSurfaceCreated(GL10 gl, EGLConfig cfg) {
      GLES20.glClearColor(0, 0, 0, 0);
      GLES20.glEnable(GLES20.GL_DEPTH_TEST);
      GLES20.glEnable(GLES20.GL_BLEND);
      GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
      program = GLES20.glCreateProgram();
      GLES20.glAttachShader(program, shader(GLES20.GL_VERTEX_SHADER, V));
      GLES20.glAttachShader(program, shader(GLES20.GL_FRAGMENT_SHADER, F));
      GLES20.glLinkProgram(program);
      int[] linked = {0};
      GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, linked, 0);
      if (linked[0] == 0) throw new IllegalStateException(GLES20.glGetProgramInfoLog(program));
      position = GLES20.glGetAttribLocation(program, "aPosition");
      normal = GLES20.glGetAttribLocation(program, "aNormal");
      mvp = GLES20.glGetUniformLocation(program, "uMvp");
      model = GLES20.glGetUniformLocation(program, "uModel");
      tint = GLES20.glGetUniformLocation(program, "uTint");
      mode = GLES20.glGetUniformLocation(program, "uMode");
      int stacks = 40, slices = 64;
      float[] vertices = new float[stacks * slices * 18];
      int offset = 0;
      for (int i = 0; i < stacks; i++)
        for (int j = 0; j < slices; j++) {
          int[][] indices = {
            {i, j}, {i + 1, j}, {i + 1, j + 1}, {i, j}, {i + 1, j + 1}, {i, j + 1}
          };
          for (int[] ij : indices) {
            double lat = Math.PI * ij[0] / stacks - Math.PI / 2, lon = 2 * Math.PI * ij[1] / slices;
            vertices[offset++] = (float) (Math.cos(lat) * Math.cos(lon));
            vertices[offset++] = (float) Math.sin(lat);
            vertices[offset++] = (float) (Math.cos(lat) * Math.sin(lon));
          }
        }
      sphere = buffer(vertices);
      normals = buffer(vertices);
      sphereCount = vertices.length / 3;
      float[] orbit = new float[181 * 3];
      for (int i = 0; i <= 180; i++) {
        double a = 2 * Math.PI * i / 180;
        orbit[3 * i] = (float) Math.cos(a) * 1.42f;
        orbit[3 * i + 1] = (float) Math.sin(a) * 1.42f;
        orbit[3 * i + 2] = 0;
      }
      ring = buffer(orbit);
      plane =
          buffer(
              new float[] {
                0, .16f, 0, -.13f, -.09f, 0, 0, -.035f, .045f, 0, .16f, 0, 0, -.035f, .045f, .13f,
                -.09f, 0
              });
      Matrix.setLookAtM(view, 0, 0, 0, 4.5f, 0, 0, 0, 0, 1, 0);
      ready = true;
    }

    public void onSurfaceChanged(GL10 gl, int w, int h) {
      GLES20.glViewport(0, 0, w, h);
      float ratio = (float) w / Math.max(h, 1);
      Matrix.perspectiveM(projection, 0, 43, ratio, .1f, 30);
      Matrix.multiplyMM(vp, 0, projection, 0, view, 0);
    }

    void draw(
        FloatBuffer points,
        FloatBuffer ns,
        int primitive,
        int count,
        float r,
        float g,
        float b,
        float a,
        float flat) {
      Matrix.multiplyMM(matrix, 0, vp, 0, world, 0);
      GLES20.glUniformMatrix4fv(mvp, 1, false, matrix, 0);
      GLES20.glUniformMatrix4fv(model, 1, false, world, 0);
      GLES20.glUniform4f(tint, r, g, b, a);
      GLES20.glUniform1f(mode, flat);
      points.position(0);
      GLES20.glVertexAttribPointer(position, 3, GLES20.GL_FLOAT, false, 0, points);
      GLES20.glEnableVertexAttribArray(position);
      if (ns != null) {
        ns.position(0);
        GLES20.glVertexAttribPointer(normal, 3, GLES20.GL_FLOAT, false, 0, ns);
        GLES20.glEnableVertexAttribArray(normal);
      } else {
        GLES20.glDisableVertexAttribArray(normal);
        GLES20.glVertexAttrib3f(normal, 0, 0, 1);
      }
      GLES20.glDrawArrays(primitive, 0, count);
    }

    public void onDrawFrame(GL10 gl) {
      frames++;
      GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
      GLES20.glUseProgram(program);
      float t = animated ? (SystemClock.uptimeMillis() - start) / 1000f : 2;
      Matrix.setIdentityM(world, 0);
      Matrix.rotateM(world, 0, -14, 1, 0, 0);
      Matrix.rotateM(world, 0, 30 + t * 8, 0, 1, 0);
      draw(sphere, normals, GLES20.GL_TRIANGLES, sphereCount, 0, 0, 0, 1, 0);
      Matrix.setIdentityM(world, 0);
      Matrix.rotateM(world, 0, 65, 1, 0, 0);
      Matrix.rotateM(world, 0, -22, 0, 1, 0);
      GLES20.glLineWidth(2);
      draw(ring, null, GLES20.GL_LINE_STRIP, 181, .75f, .63f, 1, .7f, 1);
      float orbitAngle = t * 22;
      Matrix.rotateM(world, 0, orbitAngle, 0, 0, 1);
      Matrix.translateM(world, 0, 1.42f, 0, 0);
      Matrix.rotateM(world, 0, -90, 0, 0, 1);
      draw(plane, null, GLES20.GL_TRIANGLES, 6, 1, .79f, .45f, 1, 1);
      Matrix.setIdentityM(world, 0);
      Matrix.rotateM(world, 0, 32, 1, 0, 0);
      Matrix.rotateM(world, 0, 34, 0, 1, 0);
      Matrix.scaleM(world, 0, 1.09f, 1.09f, 1.09f);
      draw(ring, null, GLES20.GL_LINE_STRIP, 181, .34f, .82f, .9f, .4f, 1);
      // Cap rendering near 30fps so the welcome does not consume a full core.
      try {
        Thread.sleep(30);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      }
    }
  }
}
