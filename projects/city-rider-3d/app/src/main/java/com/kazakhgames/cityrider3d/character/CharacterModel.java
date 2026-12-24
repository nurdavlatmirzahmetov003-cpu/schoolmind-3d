package com.kazakhgames.cityrider3d.character;

import android.opengl.GLES30;
import android.opengl.Matrix;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

public class CharacterModel {
    private FloatBuffer boxBuffer;
    private int boxVertexCount;

    public CharacterModel() {
        initBoxMesh();
    }

    private void initBoxMesh() {
        float[] v = new float[]{
                // Front
                -0.5f, -0.5f,  0.5f,  0f, 0f, 1f,
                 0.5f, -0.5f,  0.5f,  0f, 0f, 1f,
                 0.5f,  0.5f,  0.5f,  0f, 0f, 1f,
                -0.5f, -0.5f,  0.5f,  0f, 0f, 1f,
                 0.5f,  0.5f,  0.5f,  0f, 0f, 1f,
                -0.5f,  0.5f,  0.5f,  0f, 0f, 1f,

                // Back
                -0.5f, -0.5f, -0.5f,  0f, 0f, -1f,
                 0.5f, -0.5f, -0.5f,  0f, 0f, -1f,
                 0.5f,  0.5f, -0.5f,  0f, 0f, -1f,
                -0.5f, -0.5f, -0.5f,  0f, 0f, -1f,
                 0.5f,  0.5f, -0.5f,  0f, 0f, -1f,
                -0.5f,  0.5f, -0.5f,  0f, 0f, -1f,

                // Top
                -0.5f,  0.5f, -0.5f,  0f, 1f, 0f,
                 0.5f,  0.5f, -0.5f,  0f, 1f, 0f,
                 0.5f,  0.5f,  0.5f,  0f, 1f, 0f,
                -0.5f,  0.5f, -0.5f,  0f, 1f, 0f,
                 0.5f,  0.5f,  0.5f,  0f, 1f, 0f,
                -0.5f,  0.5f,  0.5f,  0f, 1f, 0f,

                // Bottom
                -0.5f, -0.5f, -0.5f,  0f, -1f, 0f,
                 0.5f, -0.5f, -0.5f,  0f, -1f, 0f,
                 0.5f, -0.5f,  0.5f,  0f, -1f, 0f,
                -0.5f, -0.5f, -0.5f,  0f, -1f, 0f,
                 0.5f, -0.5f,  0.5f,  0f, -1f, 0f,
                -0.5f,  0.5f,  0.5f,  0f, -1f, 0f,

                // Left
                -0.5f, -0.5f, -0.5f, -1f, 0f, 0f,
                -0.5f,  0.5f, -0.5f, -1f, 0f, 0f,
                -0.5f,  0.5f,  0.5f, -1f, 0f, 0f,
                -0.5f, -0.5f, -0.5f, -1f, 0f, 0f,
                -0.5f,  0.5f,  0.5f, -1f, 0f, 0f,
                -0.5f, -0.5f,  0.5f, -1f, 0f, 0f,

                // Right
                 0.5f, -0.5f, -0.5f,  1f, 0f, 0f,
                 0.5f,  0.5f, -0.5f,  1f, 0f, 0f,
                 0.5f,  0.5f,  0.5f,  1f, 0f, 0f,
                 0.5f, -0.5f, -0.5f,  1f, 0f, 0f,
                 0.5f,  0.5f,  0.5f,  1f, 0f, 0f,
                 0.5f, -0.5f,  0.5f,  1f, 0f, 0f
        };
        boxVertexCount = v.length / 6;

        ByteBuffer bb = ByteBuffer.allocateDirect(v.length * 4);
        bb.order(ByteOrder.nativeOrder());
        boxBuffer = bb.asFloatBuffer();
        boxBuffer.put(v);
        boxBuffer.position(0);
    }

    public void draw(int posHandle, int normHandle, int colorHandle, int modelMatrixHandle,
                     int mvpMatrixHandle, float[] vpMatrix, float[] rootMatrix, CharacterController character) {
        boxBuffer.position(0);
        GLES30.glVertexAttribPointer(posHandle, 3, GLES30.GL_FLOAT, false, 24, boxBuffer);
        GLES30.glEnableVertexAttribArray(posHandle);

        boxBuffer.position(3);
        GLES30.glVertexAttribPointer(normHandle, 3, GLES30.GL_FLOAT, false, 24, boxBuffer);
        GLES30.glEnableVertexAttribArray(normHandle);

        float swing = (float) Math.sin(character.animPhase) * 28.0f;

        // 1. Torso
        GLES30.glUniform4f(colorHandle, 0.15f, 0.45f, 0.85f, 1.0f);
        drawPart(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, 0f, 1.15f, 0f, 0.46f, 0.60f, 0.28f, 0f);

        // 2. Head
        GLES30.glUniform4f(colorHandle, 0.95f, 0.78f, 0.65f, 1.0f);
        drawPart(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, 0f, 1.62f, 0f, 0.28f, 0.28f, 0.28f, 0f);
        // Cap
        GLES30.glUniform4f(colorHandle, 0.1f, 0.1f, 0.1f, 1.0f);
        drawPart(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, 0f, 1.74f, 0.12f, 0.30f, 0.08f, 0.32f, 0f);

        // 3. Left Arm
        GLES30.glUniform4f(colorHandle, 0.15f, 0.45f, 0.85f, 1.0f);
        drawLimb(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, -0.32f, 1.35f, 0f, 0.14f, 0.55f, 0.14f, -swing);

        // 4. Right Arm
        drawLimb(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, 0.32f, 1.35f, 0f, 0.14f, 0.55f, 0.14f, swing);

        // 5. Left Leg
        GLES30.glUniform4f(colorHandle, 0.12f, 0.12f, 0.15f, 1.0f);
        drawLimb(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, -0.14f, 0.80f, 0f, 0.16f, 0.75f, 0.16f, swing);

        // 6. Right Leg
        drawLimb(modelMatrixHandle, mvpMatrixHandle, vpMatrix, rootMatrix, 0.14f, 0.80f, 0f, 0.16f, 0.75f, 0.16f, -swing);
    }

    private void drawPart(int modelMatrixHandle, int mvpMatrixHandle, float[] vpMatrix, float[] baseMatrix,
                          float x, float y, float z, float sx, float sy, float sz, float rotX) {
        float[] m = new float[16];
        Matrix.translateM(m, 0, baseMatrix, 0, x, y, z);
        if (Math.abs(rotX) > 0.01f) {
            Matrix.rotateM(m, 0, rotX, 1f, 0f, 0f);
        }
        Matrix.scaleM(m, 0, sx, sy, sz);

        float[] mvp = new float[16];
        Matrix.multiplyMM(mvp, 0, vpMatrix, 0, m, 0);

        GLES30.glUniformMatrix4fv(modelMatrixHandle, 1, false, m, 0);
        GLES30.glUniformMatrix4fv(mvpMatrixHandle, 1, false, mvp, 0);
        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, boxVertexCount);
    }

    private void drawLimb(int modelMatrixHandle, int mvpMatrixHandle, float[] vpMatrix, float[] baseMatrix,
                          float px, float py, float pz, float sx, float sy, float sz, float rotPitch) {
        float[] m = new float[16];
        Matrix.translateM(m, 0, baseMatrix, 0, px, py, pz);
        Matrix.rotateM(m, 0, rotPitch, 1f, 0f, 0f);
        Matrix.translateM(m, 0, 0f, -sy / 2f, 0f);
        Matrix.scaleM(m, 0, sx, sy, sz);

        float[] mvp = new float[16];
        Matrix.multiplyMM(mvp, 0, vpMatrix, 0, m, 0);

        GLES30.glUniformMatrix4fv(modelMatrixHandle, 1, false, m, 0);
        GLES30.glUniformMatrix4fv(mvpMatrixHandle, 1, false, mvp, 0);
        GLES30.glDrawArrays(GLES30.GL_TRIANGLES, 0, boxVertexCount);
    }
}