package com.kazakhgames.cityrider3d.ui;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

public class VirtualJoystickView extends View {
    private final Paint basePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint thumbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    private float centerX, centerY;
    private float baseRadius;
    private float thumbRadius;

    private float thumbX, thumbY;
    private boolean isTouched = false;

    public interface JoystickListener {
        void onJoystickMoved(float normX, float normY);
    }
    private JoystickListener listener;

    public VirtualJoystickView(Context context, AttributeSet attrs) {
        super(context, attrs);
        basePaint.setColor(Color.argb(100, 20, 30, 45));
        basePaint.setStyle(Paint.Style.FILL);

        strokePaint.setColor(Color.argb(180, 0, 229, 255));
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeWidth(3f);

        thumbPaint.setColor(Color.parseColor("#00E5FF"));
        thumbPaint.setStyle(Paint.Style.FILL);
    }

    public void setListener(JoystickListener listener) {
        this.listener = listener;
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        centerX = w / 2f;
        centerY = h / 2f;
        thumbX = centerX;
        thumbY = centerY;
        baseRadius = Math.min(w, h) * 0.42f;
        thumbRadius = baseRadius * 0.40f;
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
            case MotionEvent.ACTION_MOVE:
                isTouched = true;
                float dx = event.getX() - centerX;
                float dy = event.getY() - centerY;
                float dist = (float) Math.sqrt(dx * dx + dy * dy);
                if (dist > baseRadius) {
                    thumbX = centerX + (dx / dist) * baseRadius;
                    thumbY = centerY + (dy / dist) * baseRadius;
                } else {
                    thumbX = event.getX();
                    thumbY = event.getY();
                }

                if (listener != null) {
                    float normX = (thumbX - centerX) / baseRadius;
                    float normY = -(thumbY - centerY) / baseRadius; // Up is positive Z
                    listener.onJoystickMoved(normX, normY);
                }
                invalidate();
                return true;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                isTouched = false;
                thumbX = centerX;
                thumbY = centerY;
                if (listener != null) {
                    listener.onJoystickMoved(0f, 0f);
                }
                invalidate();
                return true;
        }
        return super.onTouchEvent(event);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        // Base outer ring
        canvas.drawCircle(centerX, centerY, baseRadius, basePaint);
        canvas.drawCircle(centerX, centerY, baseRadius, strokePaint);

        // Thumb stick
        canvas.drawCircle(thumbX, thumbY, thumbRadius, thumbPaint);
    }
}
