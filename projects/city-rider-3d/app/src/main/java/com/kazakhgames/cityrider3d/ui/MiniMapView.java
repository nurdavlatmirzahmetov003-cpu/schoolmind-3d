package com.kazakhgames.cityrider3d.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.util.AttributeSet;
import android.view.View;
import com.kazakhgames.cityrider3d.city.CityWorld;
import com.kazakhgames.cityrider3d.modes.GameModeManager;
import com.kazakhgames.cityrider3d.vehicle.CarController;

public class MiniMapView extends View {
    private final Paint roadPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint carPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint checkpointPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint policePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path arrowPath = new Path();

    private CarController car;
    private CityWorld city;
    private GameModeManager modeManager;
    private boolean isPlayerInCar = true;
    private float playerX = 0f, playerZ = 0f, playerYaw = 0f;

    public MiniMapView(Context context, AttributeSet attrs) {
        super(context, attrs);
        roadPaint.setColor(Color.argb(120, 100, 110, 130));
        roadPaint.setStyle(Paint.Style.STROKE);
        roadPaint.setStrokeWidth(6f);

        carPaint.setColor(Color.parseColor("#00E5FF")); // Cyan
        carPaint.setStyle(Paint.Style.FILL);

        checkpointPaint.setColor(Color.parseColor("#FFD600")); // Yellow
        checkpointPaint.setStyle(Paint.Style.FILL);

        policePaint.setColor(Color.parseColor("#FF1744")); // Red
        policePaint.setStyle(Paint.Style.FILL);

        borderPaint.setColor(Color.argb(80, 0, 229, 255));
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(3f);
    }

    public void bindState(CarController car, CityWorld city, GameModeManager modeManager,
                          boolean inCar, float px, float pz, float pyaw) {
        this.car = car;
        this.city = city;
        this.modeManager = modeManager;
        this.isPlayerInCar = inCar;
        this.playerX = px;
        this.playerZ = pz;
        this.playerYaw = pyaw;
        postInvalidateOnAnimation();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w == 0 || h == 0) return;

        float cx = w / 2f;
        float cy = h / 2f;
        float scale = (w * 0.45f) / 160.0f; // 160m visible range

        // Border ring
        canvas.drawCircle(cx, cy, cx - 2f, borderPaint);

        canvas.save();
        // Clip to circle
        Path clip = new Path();
        clip.addCircle(cx, cy, cx - 4f, Path.Direction.CW);
        canvas.clipPath(clip);

        // Center on active player/car
        float focusX = isPlayerInCar && car != null ? car.x : playerX;
        float focusZ = isPlayerInCar && car != null ? car.z : playerZ;

        // Draw street grid lines
        float[] avenues = new float[]{-112.5f, -37.5f, 0f, 37.5f, 112.5f};
        for (float av : avenues) {
            float sx = cx + (av - focusX) * scale;
            float sz = cy - (av - focusZ) * scale;
            canvas.drawLine(sx, 0, sx, h, roadPaint);
            canvas.drawLine(0, sz, w, sz, roadPaint);
        }

        // Draw active checkpoint
        if (city != null && modeManager != null && modeManager.currentCheckpointIdx < city.raceCheckpoints.size()) {
            CityWorld.Checkpoint cp = city.raceCheckpoints.get(modeManager.currentCheckpointIdx);
            float cpx = cx + (cp.x - focusX) * scale;
            float cpz = cy - (cp.z - focusZ) * scale;
            canvas.drawCircle(cpx, cpz, 6f, checkpointPaint);
        }

        // Draw police cars
        if (modeManager != null) {
            for (GameModeManager.PoliceCar p : modeManager.policeCars) {
                float px = cx + (p.x - focusX) * scale;
                float pz = cy - (p.z - focusZ) * scale;
                canvas.drawCircle(px, pz, 5f, policePaint);
            }
        }

        // Draw player/car icon as a directional arrow
        canvas.save();
        canvas.translate(cx, cy);
        float heading = isPlayerInCar && car != null ? car.yaw : playerYaw;
        canvas.rotate(-heading); // heading rotation

        arrowPath.reset();
        arrowPath.moveTo(0, -10f);
        arrowPath.lineTo(7f, 8f);
        arrowPath.lineTo(0, 4f);
        arrowPath.lineTo(-7f, 8f);
        arrowPath.close();
        canvas.drawPath(arrowPath, carPaint);

        canvas.restore();
        canvas.restore();
    }
}
