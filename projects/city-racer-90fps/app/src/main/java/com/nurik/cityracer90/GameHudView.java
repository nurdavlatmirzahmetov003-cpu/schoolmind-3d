package com.nurik.cityracer90;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PointF;
import android.graphics.RectF;
import android.graphics.Bitmap;
import android.os.SystemClock;
import android.util.AttributeSet;
import android.util.SparseArray;
import android.view.MotionEvent;
import android.view.View;

import java.util.Locale;

public final class GameHudView extends View {
    private final GameGLSurfaceView gameView;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final SparseArray<PointF> touches = new SparseArray<>();
    private final GameGLSurfaceView.Controls controls = new GameGLSurfaceView.Controls();
    private final RectF gasRect = new RectF();
    private final RectF brakeRect = new RectF();
    private final RectF driftRect = new RectF();
    private final RectF nitroRect = new RectF();
    private final RectF doorRect = new RectF();
    private final RectF modeRect = new RectF();
    private final RectF weaponRect = new RectF();
    private final RectF swapRect = new RectF();
    private final RectF gearRect = new RectF();
    private final Bitmap wheelImage = ControlArtwork.steeringWheel();
    private final Bitmap gasImage = ControlArtwork.pedal(true);
    private final Bitmap brakeImage = ControlArtwork.pedal(false);
    private int selectedGear = -1;
    private long gearLatchUntil;
    private float knobX;
    private float knobY;
    private long doorLatchUntil;
    private long modeLatchUntil;

    public GameHudView(Context context) {
        this(context, null, null);
    }

    public GameHudView(Context context, AttributeSet attrs) {
        this(context, attrs, null);
    }

    public GameHudView(Context context, GameGLSurfaceView gameView) {
        this(context, null, gameView);
    }

    private GameHudView(Context context, AttributeSet attrs, GameGLSurfaceView gameView) {
        super(context, attrs);
        this.gameView = gameView;
        setFocusable(true);
        setClickable(true);
        textPaint.setFakeBoldText(true);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        layoutButtons();
        updateControlsFromTouches();
        drawHud(canvas);
        drawControls(canvas);
        postInvalidateOnAnimation();
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        int action = event.getActionMasked();
        int actionIndex = event.getActionIndex();

        if (action == MotionEvent.ACTION_CANCEL) {
            touches.clear();
            gearLatchUntil = doorLatchUntil = modeLatchUntil = 0L;
        } else {
            if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_POINTER_DOWN) {
                layoutButtons();
                float x = event.getX(actionIndex);
                float y = event.getY(actionIndex);
                long now = SystemClock.uptimeMillis();
                if (gearRect.contains(x, y)) {
                    selectedGear = Math.min(3, (int)((x-gearRect.left)/gearRect.width()*4));
                    gearLatchUntil = now + 220L;
                } else if (doorRect.contains(x, y)) {
                    doorLatchUntil = now + 220L;
                } else if (modeRect.contains(x, y)) {
                    modeLatchUntil = now + 220L;
                }
            }

            for (int i = 0; i < event.getPointerCount(); i++) {
                int id = event.getPointerId(i);
                PointF point = touches.get(id);
                if (point == null) {
                    point = new PointF();
                    touches.put(id, point);
                }
                point.set(event.getX(i), event.getY(i));
            }

            if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_POINTER_UP) {
                touches.remove(event.getPointerId(actionIndex));
                if (touches.size() == 0) {
                    performClick();
                }
            }
        }

        updateControlsFromTouches();
        return true;
    }

    @Override
    public boolean performClick() {
        super.performClick();
        return true;
    }

    private void layoutButtons() {
        GameGLSurfaceView.Snapshot snap = gameView == null ? GameGLSurfaceView.Snapshot.EMPTY : gameView.getSnapshot();
        float button = clamp(getHeight() * 0.135f, dp(48), dp(68));
        float gap = dp(10);
        float right = getWidth() - gap;
        float bottom = getHeight() - gap;
        if (snap.driving) {
            gasRect.set(right - button, bottom - button, right, bottom);
            brakeRect.set(right - button * 2f - gap, bottom - button, right - button - gap, bottom);
            nitroRect.set(right - button, bottom - button * 2f - gap, right, bottom - button - gap);
            driftRect.set(right - button * 2f - gap, bottom - button * 2f - gap, right - button - gap, bottom - button - gap);
            doorRect.set(right - button, bottom - button * 3f - gap * 2f, right, bottom - button * 2f - gap * 2f);
            modeRect.set(right - button * 2f - gap, bottom - button * 3f - gap * 2f, right - button - gap, bottom - button * 2f - gap * 2f);
            gasRect.top -= button*.42f;
            brakeRect.top -= button*.42f;
            nitroRect.offset(0,-button*.42f);
            driftRect.offset(0,-button*.42f);
            doorRect.offset(0,-button*.42f);
            modeRect.offset(0,-button*.42f);
            weaponRect.setEmpty();
            swapRect.setEmpty();
            gearRect.set(getWidth()*.50f-dp(88), bottom-dp(36), getWidth()*.50f+dp(88), bottom);
        } else {
            gearRect.setEmpty();
            gasRect.setEmpty();
            brakeRect.setEmpty();
            nitroRect.setEmpty();
            driftRect.setEmpty();
            doorRect.set(right - button, bottom - button, right, bottom);
            modeRect.set(right - button * 2f - gap, bottom - button, right - button - gap, bottom);
            weaponRect.set(right - button, bottom - button * 2f - gap, right, bottom - button - gap);
            swapRect.set(right - button * 2f - gap, bottom - button * 2f - gap, right - button - gap, bottom - button - gap);
        }
    }

    private void updateControlsFromTouches() {
        controls.reset();
        knobX = 0f;
        knobY = 0f;
        float joyCx = getWidth() * 0.18f;
        float joyCy = getHeight() * 0.76f;
        float joyRadius = Math.min(getWidth(), getHeight()) * 0.18f;
        boolean joystickActive = false;

        GameGLSurfaceView.Snapshot snap = gameView == null ? GameGLSurfaceView.Snapshot.EMPTY : gameView.getSnapshot();
        for (int i = 0; i < touches.size(); i++) {
            PointF point = touches.valueAt(i);
            if (gasRect.contains(point.x, point.y)) {
                controls.throttle = true;
            } else if (brakeRect.contains(point.x, point.y)) {
                controls.brake = true;
            } else if (nitroRect.contains(point.x, point.y)) {
                controls.nitro = true;
            } else if (driftRect.contains(point.x, point.y)) {
                controls.drift = true;
            } else if (doorRect.contains(point.x, point.y)) {
                controls.door = true;
            } else if (modeRect.contains(point.x, point.y)) {
                controls.mode = true;
            } else if (weaponRect.contains(point.x, point.y)) {
                controls.weapon = true;
            } else if (swapRect.contains(point.x, point.y)) {
                controls.swapWeapon = true;
            } else if (point.x < getWidth() * 0.48f && point.y > getHeight() * 0.23f) {
                float dx = point.x - joyCx;
                float dy = point.y - joyCy;
                float distance = (float) Math.sqrt(dx * dx + dy * dy);
                if (distance > 4f) {
                    float scale = Math.min(1f, distance / joyRadius);
                    knobX = dx / Math.max(1f, distance) * scale;
                    knobY = dy / Math.max(1f, distance) * scale;
                    controls.steer = knobX;
                    controls.walkX = knobX;
                    controls.walkZ = knobY;
                    joystickActive = true;
                }
            }
        }

        if (!joystickActive) {
            knobX = 0f;
            knobY = 0f;
        }
        long now = SystemClock.uptimeMillis();
        if (now < doorLatchUntil) {
            controls.door = true;
        }
        if (now < modeLatchUntil) {
            controls.mode = true;
        }
        if(now < gearLatchUntil) controls.gearRequest = selectedGear;
        if (gameView != null) {
            gameView.setControls(controls);
        }
    }

    private void drawHud(Canvas canvas) {
        GameGLSurfaceView.Snapshot s = gameView == null ? GameGLSurfaceView.Snapshot.EMPTY : gameView.getSnapshot();
        float left=dp(18), top=dp(12), width=Math.min(getWidth()*.6f,dp(435));
        paint.setStyle(Paint.Style.FILL); paint.setColor(Color.argb(165,17,22,24));
        canvas.drawRoundRect(left,top,left+width,top+dp(67),dp(4),dp(4),paint);
        textPaint.setTextAlign(Paint.Align.LEFT); textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(dp(15));
        canvas.drawText(s.modeName,left+dp(12),top+dp(22),textPaint);
        textPaint.setTextSize(dp(11)); textPaint.setColor(Color.rgb(217,222,210));
        String mission=s.missionText;
        while(textPaint.measureText(mission)>width-dp(26) && mission.length()>2) mission=mission.substring(0,mission.length()-2);
        canvas.drawText(mission,left+dp(12),top+dp(43),textPaint);
        textPaint.setTextSize(dp(9)); textPaint.setColor(Color.LTGRAY);
        canvas.drawText(s.carName+"  |  "+s.fps+" FPS",left+dp(12),top+dp(58),textPaint);
        float right=getWidth()-dp(22);
        textPaint.setTextAlign(Paint.Align.RIGHT); textPaint.setTextSize(dp(27)); textPaint.setColor(Color.WHITE);
        canvas.drawText(s.driving ? String.format(Locale.US,"%03d",s.speedKmh) : "ЖАЯУ",right,dp(39),textPaint);
        textPaint.setTextSize(dp(11));
        canvas.drawText(s.driving ? "км/сағ" : s.weaponName+" · "+s.ammo,right,dp(57),textPaint);
        if(s.driving) drawBar(canvas,right-dp(87),dp(71),dp(87),dp(4),s.nitro,Color.rgb(96,197,173),"N2O");
        if(s.policeMode) drawBar(canvas,right-dp(87),dp(88),dp(87),dp(4),s.health,Color.rgb(230,102,87),"HP");
    }

    private void drawControls(Canvas canvas) {
        GameGLSurfaceView.Snapshot s = gameView == null ? GameGLSurfaceView.Snapshot.EMPTY : gameView.getSnapshot();
        float cx=getWidth()*.18f, cy=getHeight()*.76f;
        float radius=Math.min(getWidth(),getHeight())*.18f;
        paint.setStyle(Paint.Style.FILL); paint.setShader(null); paint.setAlpha(245);
        if(s.driving) {
            canvas.save();
            canvas.rotate(knobX*110f,cx,cy);
            canvas.drawBitmap(wheelImage,null,new RectF(cx-radius,cy-radius,cx+radius,cy+radius),paint);
            canvas.restore();
            drawPedal(canvas,gasRect,gasImage,controls.throttle);
            drawPedal(canvas,brakeRect,brakeImage,controls.brake);
            drawButton(canvas,nitroRect,"N2O",controls.nitro,Color.rgb(94,184,167));
            drawButton(canvas,driftRect,"ДРИФТ",controls.drift,Color.rgb(215,189,117));
            drawButton(canvas,doorRect,"ЕСІК",controls.door,Color.WHITE);
            drawButton(canvas,modeRect,"РЕЖИМ",controls.mode,Color.WHITE);
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.argb(180,20,25,27));
            canvas.drawRoundRect(gearRect,dp(4),dp(4),paint);
            String[] labels={"P","R","N","D"};
            float cell=gearRect.width()/4f;
            for(int i=0;i<4;i++) {
                float x=gearRect.left+i*cell;
                if(s.gear==i) {
                    paint.setColor(Color.rgb(86,164,141));
                    canvas.drawRoundRect(x+dp(2),gearRect.top+dp(2),x+cell-dp(2),gearRect.bottom-dp(2),dp(3),dp(3),paint);
                }
                textPaint.setColor(Color.WHITE);textPaint.setTextAlign(Paint.Align.CENTER);textPaint.setTextSize(dp(15));
                canvas.drawText(labels[i],x+cell*.5f,gearRect.centerY()+dp(5),textPaint);
            }
        } else {
            paint.setColor(Color.argb(70,220,230,226));canvas.drawCircle(cx,cy,radius,paint);
            paint.setColor(Color.argb(170,207,222,215));
            canvas.drawCircle(cx+knobX*radius*.7f,cy+knobY*radius*.7f,radius*.25f,paint);
            drawButton(canvas,doorRect,"КІР",controls.door,Color.WHITE);
            drawButton(canvas,modeRect,"РЕЖИМ",controls.mode,Color.WHITE);
            drawButton(canvas,weaponRect,"АТУ",controls.weapon,Color.rgb(233,137,112));
            drawButton(canvas,swapRect,"ҚҰРАЛ",controls.swapWeapon,Color.WHITE);
        }
    }

    private void drawPedal(Canvas canvas, RectF rect, Bitmap bitmap, boolean pressed) {
        paint.setStyle(Paint.Style.FILL);paint.setColor(Color.WHITE);paint.setAlpha(pressed?255:235);
        RectF bounds=new RectF(rect);
        if(pressed) { bounds.inset(dp(3),dp(3)); bounds.offset(0,dp(4)); }
        canvas.drawBitmap(bitmap,null,bounds,paint);
        paint.setAlpha(255);
    }

    private void drawButton(Canvas canvas, RectF rect, String label, boolean down, int color) {
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(down ? Color.argb(200,75,99,91) : Color.argb(135,20,25,27));
        canvas.drawCircle(rect.centerX(), rect.centerY(), rect.width()*.46f, paint);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(dp(1));
        paint.setColor(Color.argb(down ? 245 : 145, 255, 255, 255));
        canvas.drawCircle(rect.centerX(), rect.centerY(), rect.width()*.46f, paint);

        textPaint.setTextAlign(Paint.Align.CENTER);
        textPaint.setColor(color);
        textPaint.setTextSize(fit(label, rect.width() * 0.78f, dp(11), dp(8)));
        Paint.FontMetrics metrics = textPaint.getFontMetrics();
        float base = rect.centerY() - (metrics.ascent + metrics.descent) * 0.5f;
        canvas.drawText(label, rect.centerX(), base, textPaint);
    }

    private void drawBar(Canvas canvas, float x, float y, float width, float height, float value, int color, String label) {
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(Color.argb(100, 255, 255, 255));
        canvas.drawRoundRect(x, y, x + width, y + height, height * 0.5f, height * 0.5f, paint);
        paint.setColor(color);
        canvas.drawRoundRect(x, y, x + width * clamp(value, 0f, 1f), y + height, height * 0.5f, height * 0.5f, paint);
        textPaint.setTextAlign(Paint.Align.RIGHT);
        textPaint.setTextSize(dp(10));
        textPaint.setColor(Color.WHITE);
        canvas.drawText(label, x - dp(5), y + height, textPaint);
    }

    private float fit(String label, float maxWidth, float start, float min) {
        float size = start;
        textPaint.setTextSize(size);
        while (size > min && textPaint.measureText(label) > maxWidth) {
            size -= 1f;
            textPaint.setTextSize(size);
        }
        return size;
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    private float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }
}
