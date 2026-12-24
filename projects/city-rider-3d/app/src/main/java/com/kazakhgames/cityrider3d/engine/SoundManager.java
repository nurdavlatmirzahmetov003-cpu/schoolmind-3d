package com.kazakhgames.cityrider3d.engine;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;

public class SoundManager {
    private static final String TAG = "SoundManager";
    private final Context context;
    private Vibrator vibrator;
    private boolean isMuted = false;

    // Real-time engine audio synthesizer
    private AudioTrack engineTrack;
    private Thread engineAudioThread;
    private volatile boolean engineRunning = false;
    private volatile float targetRpm = 1000f; // 1000 to 7500 RPM

    // One-shot synthetic sound players
    public SoundManager(Context context) {
        this.context = context.getApplicationContext();
        try {
            vibrator = (Vibrator) this.context.getSystemService(Context.VIBRATOR_SERVICE);
        } catch (Exception e) {
            Log.w(TAG, "Vibrator unavailable", e);
        }
        startEngineSound();
    }

    public void setMuted(boolean muted) {
        this.isMuted = muted;
    }

    public void updateEngineRpm(float rpm) {
        this.targetRpm = Math.max(900f, Math.min(8000f, rpm));
    }

    private void startEngineSound() {
        if (engineRunning) return;
        engineRunning = true;
        engineAudioThread = new Thread(() -> {
            final int sampleRate = 22050;
            final int bufferSize = AudioTrack.getMinBufferSize(
                    sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);

            AudioTrack track;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                track = new AudioTrack.Builder()
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_GAME)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build())
                        .setAudioFormat(new AudioFormat.Builder()
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                                .setSampleRate(sampleRate)
                                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                                .build())
                        .setBufferSizeInBytes(bufferSize)
                        .setTransferMode(AudioTrack.MODE_STREAM)
                        .build();
            } else {
                track = new AudioTrack(AudioManager.STREAM_MUSIC, sampleRate,
                        AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT,
                        bufferSize, AudioTrack.MODE_STREAM);
            }
            engineTrack = track;
            try {
                track.play();
            } catch (Exception e) {
                Log.e(TAG, "Cannot play engine track", e);
                return;
            }

            short[] buffer = new short[bufferSize / 2];
            double phase1 = 0;
            double phase2 = 0;
            double currentHz = 55.0;

            while (engineRunning) {
                if (isMuted) {
                    try { Thread.sleep(50); } catch (InterruptedException ignored) {}
                    continue;
                }
                // Fundamental frequency based on RPM: 1000 RPM -> ~50 Hz, 6000 RPM -> ~300 Hz
                double targetHz = (targetRpm / 60.0) * 3.0; // 6-cylinder engine firing pulses
                currentHz += (targetHz - currentHz) * 0.1;

                double phaseInc1 = (2.0 * Math.PI * currentHz) / sampleRate;
                double phaseInc2 = (2.0 * Math.PI * (currentHz * 2.0)) / sampleRate;

                for (int i = 0; i < buffer.length; i++) {
                    phase1 += phaseInc1;
                    phase2 += phaseInc2;
                    if (phase1 > 2.0 * Math.PI) phase1 -= 2.0 * Math.PI;
                    if (phase2 > 2.0 * Math.PI) phase2 -= 2.0 * Math.PI;

                    // Rich combustion harmonics with mild rasp
                    double s1 = Math.sin(phase1);
                    double s2 = Math.sin(phase2) * 0.5;
                    double s3 = (Math.random() - 0.5) * 0.15; // exhaust gas turbulence
                    double sample = (s1 + s2 + s3) * 0.25;

                    buffer[i] = (short) (Math.max(-1.0, Math.min(1.0, sample)) * 32767);
                }
                track.write(buffer, 0, buffer.length);
            }

            try {
                track.stop();
                track.release();
            } catch (Exception ignored) {}
        }, "EngineAudioThread");
        engineAudioThread.setPriority(Thread.MAX_PRIORITY);
        engineAudioThread.start();
    }

    // Synthesize and play one-shot sounds in background worker
    public void playDoorOpen() {
        vibrate(35);
        playTone(320, 0.08f, 0.4f);
        playTone(480, 0.06f, 0.5f);
    }

    public void playDoorClose() {
        vibrate(50);
        playTone(200, 0.07f, 0.6f);
        playTone(120, 0.12f, 0.7f);
    }

    public void playHorn() {
        vibrate(80);
        playDualTone(440, 554, 0.35f, 0.6f);
    }

    public void playNitroBoost() {
        vibrate(100);
        new Thread(() -> {
            final int sampleRate = 22050;
            int numSamples = (int) (sampleRate * 0.6);
            short[] buffer = new short[numSamples];
            for (int i = 0; i < numSamples; i++) {
                double t = (double) i / numSamples;
                double sweepHz = 300.0 + (1.0 - t) * 900.0;
                double phase = (2.0 * Math.PI * sweepHz * i) / sampleRate;
                double noise = (Math.random() - 0.5) * 0.6;
                double env = Math.sin(t * Math.PI);
                buffer[i] = (short) ((Math.sin(phase) * 0.4 + noise) * env * 24000);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    public void playTireScreech() {
        vibrate(25);
        new Thread(() -> {
            final int sampleRate = 22050;
            int numSamples = (int) (sampleRate * 0.25);
            short[] buffer = new short[numSamples];
            for (int i = 0; i < numSamples; i++) {
                double noise = (Math.random() - 0.5) * 0.8;
                double mod = Math.sin(i * 0.2);
                buffer[i] = (short) (noise * mod * 18000);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    public void playCheckpointChime() {
        vibrate(40);
        new Thread(() -> {
            playTone(880, 0.12f, 0.5f);
            try { Thread.sleep(60); } catch (Exception ignored) {}
            playTone(1320, 0.25f, 0.6f);
        }).start();
    }

    public void playPoliceSiren() {
        vibrate(50);
        new Thread(() -> {
            final int sampleRate = 22050;
            int numSamples = (int) (sampleRate * 0.8);
            short[] buffer = new short[numSamples];
            for (int i = 0; i < numSamples; i++) {
                double t = (double) i / sampleRate;
                double freq = 650 + Math.sin(t * 12.0) * 350;
                double phase = 2 * Math.PI * freq * t;
                buffer[i] = (short) (Math.sin(phase) * 22000);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    public void playCrash() {
        vibrate(150);
        new Thread(() -> {
            final int sampleRate = 22050;
            int numSamples = (int) (sampleRate * 0.35);
            short[] buffer = new short[numSamples];
            for (int i = 0; i < numSamples; i++) {
                double decay = Math.exp(-i / (sampleRate * 0.08));
                double noise = (Math.random() - 0.5) * 2.0;
                double low = Math.sin(i * 0.03);
                buffer[i] = (short) ((noise * 0.7 + low * 0.3) * decay * 30000);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    private void playTone(float freqHz, float durationSec, float volume) {
        if (isMuted) return;
        new Thread(() -> {
            final int sampleRate = 22050;
            int count = (int) (sampleRate * durationSec);
            short[] buffer = new short[count];
            for (int i = 0; i < count; i++) {
                double t = (double) i / sampleRate;
                double envelope = 1.0 - (double) i / count;
                buffer[i] = (short) (Math.sin(2.0 * Math.PI * freqHz * t) * envelope * volume * 32767);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    private void playDualTone(float f1, float f2, float durationSec, float volume) {
        if (isMuted) return;
        new Thread(() -> {
            final int sampleRate = 22050;
            int count = (int) (sampleRate * durationSec);
            short[] buffer = new short[count];
            for (int i = 0; i < count; i++) {
                double t = (double) i / sampleRate;
                double s = (Math.sin(2.0 * Math.PI * f1 * t) + Math.sin(2.0 * Math.PI * f2 * t)) * 0.5;
                buffer[i] = (short) (s * volume * 32767);
            }
            playRawBuffer(buffer, sampleRate);
        }).start();
    }

    private void playRawBuffer(short[] buffer, int sampleRate) {
        if (isMuted) return;
        try {
            AudioTrack track = new AudioTrack(AudioManager.STREAM_MUSIC, sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT,
                    buffer.length * 2, AudioTrack.MODE_STATIC);
            track.write(buffer, 0, buffer.length);
            track.play();
            // Automatically clean up after playback duration
            int durationMs = (int) ((buffer.length / (float) sampleRate) * 1000) + 100;
            new java.util.Timer().schedule(new java.util.TimerTask() {
                @Override
                public void run() {
                    try {
                        track.stop();
                        track.release();
                    } catch (Exception ignored) {}
                }
            }, durationMs);
        } catch (Exception e) {
            Log.e(TAG, "AudioTrack error", e);
        }
    }

    public void vibrate(long millis) {
        if (vibrator == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(millis, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrator.vibrate(millis);
            }
        } catch (Exception ignored) {}
    }

    public void destroy() {
        engineRunning = false;
        if (engineAudioThread != null) {
            engineAudioThread.interrupt();
        }
    }
}
