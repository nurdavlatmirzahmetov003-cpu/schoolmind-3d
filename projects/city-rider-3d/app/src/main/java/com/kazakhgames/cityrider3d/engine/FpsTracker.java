package com.kazakhgames.cityrider3d.engine;

public class FpsTracker {
    private long lastTimeNs = 0;
    private int frameCount = 0;
    private double fps = 90.0;
    private double frameTimeMs = 11.1;
    private long timerNs = 0;

    public interface FpsListener {
        void onFpsUpdated(double currentFps, double frameTimeMs);
    }

    private FpsListener listener;

    public void setListener(FpsListener listener) {
        this.listener = listener;
    }

    public float update() {
        long nowNs = System.nanoTime();
        if (lastTimeNs == 0) {
            lastTimeNs = nowNs;
            timerNs = nowNs;
            return 1.0f / 90.0f;
        }

        long elapsedNs = nowNs - lastTimeNs;
        lastTimeNs = nowNs;
        float dt = (float) (elapsedNs / 1_000_000_000.0);
        // Clamp delta time to avoid huge physics jumps on frame stalls
        if (dt > 0.05f) dt = 0.05f;

        frameCount++;
        if (nowNs - timerNs >= 500_000_000L) { // update every 0.5s
            long durationNs = nowNs - timerNs;
            fps = (frameCount * 1_000_000_000.0) / durationNs;
            frameTimeMs = (durationNs / 1_000_000.0) / Math.max(1, frameCount);
            frameCount = 0;
            timerNs = nowNs;

            if (listener != null) {
                listener.onFpsUpdated(fps, frameTimeMs);
            }
        }

        return dt;
    }

    public double getFps() {
        return fps;
    }

    public double getFrameTimeMs() {
        return frameTimeMs;
    }
}
