package com.kazakhgames.cityrider3d.modes;

import android.content.Context;
import com.kazakhgames.cityrider3d.city.CityWorld;
import com.kazakhgames.cityrider3d.vehicle.CarController;
import java.util.ArrayList;
import java.util.List;

public class GameModeManager {
    private GameMode currentMode;

    // Race
    public int currentCheckpointIdx = 0;
    public float raceTimer = 0f;
    public float bestTime = 0f;
    public boolean raceFinished = false;

    // Drift
    public float driftChallengeTimer = 60f;

    // Police
    public boolean isBusted = false;
    public boolean isEscaped = false;
    public int wantedLevel = 0;
    public float wantedTimer = 0f;

    // Taxi
    public float deliveryTimer = 0f;
    public boolean deliverySuccess = false;
    public int scoreCash = 0;

    // Police AI
    public static class PoliceCar {
        public float x, z, yaw, speed;
        public boolean sirenRed = false;
        public float sirenTimer = 0f;
        public PoliceCar(float x, float z){ this.x=x; this.z=z; this.yaw=0; this.speed=0; }
    }
    public final List<PoliceCar> policeCars = new ArrayList<>();

    // Mission system
    public static class Mission {
        public String nameKz;
        public float targetX, targetZ;
        public int reward;
        public boolean completed;
        public Mission(String n, float tx, float tz, int r){ nameKz=n; targetX=tx; targetZ=tz; reward=r; }
    }
    public final List<Mission> missions = new ArrayList<>();
    public int activeMissionIdx = -1;
    public boolean missionComplete = false;
    public int totalCash = 0;

    public GameModeManager(Context ctx, GameMode mode){
        this.currentMode = mode;
        initMode();
    }

    private void initMode(){
        switch(currentMode){
            case POLICE_CHASE:
                wantedLevel = 3;
                policeCars.clear();
                policeCars.add(new PoliceCar(40f, 40f));
                policeCars.add(new PoliceCar(-40f, -40f));
                policeCars.add(new PoliceCar(100f, -80f));
                break;
            case FREE_ROAM:
            case MISSION:
                setupMissions();
                break;
        }
    }

    private void setupMissions(){
        missions.clear();
        missions.add(new Mission("Дүкенге жеткіз", 120f, 80f, 500));
        missions.add(new Mission("Постқа бар", -150f, 120f, 800));
        missions.add(new Mission("Базарға жет", 80f, -160f, 1200));
        missions.add(new Mission("Мектепке апар", -80f, -80f, 600));
        activeMissionIdx = 0;
    }

    public GameMode getMode(){ return currentMode; }

    public Mission getActiveMission(){
        if(activeMissionIdx>=0 && activeMissionIdx<missions.size())
            return missions.get(activeMissionIdx);
        return null;
    }

    public void update(float dt, CarController car, CityWorld city){
        switch(currentMode){
            case RACE:        updateRace(dt, car, city); break;
            case DRIFT:       updateDrift(dt); break;
            case POLICE_CHASE: updatePolice(dt, car); break;
            case TAXI_DELIVERY: updateTaxi(dt, car); break;
            case FREE_ROAM:
            case MISSION:     updateMission(dt, car); break;
        }
    }

    private void updateRace(float dt, CarController car, CityWorld city){
        if(raceFinished) return;
        raceTimer += dt;
        if(currentCheckpointIdx < city.raceCheckpoints.size()){
            CityWorld.Checkpoint cp = city.raceCheckpoints.get(currentCheckpointIdx);
            float dx = car.x - cp.x, dz = car.z - cp.z;
            if(dx*dx + dz*dz < 64f){
                currentCheckpointIdx++;
                if(currentCheckpointIdx >= city.raceCheckpoints.size()){
                    raceFinished = true;
                    if(bestTime <= 0f || raceTimer < bestTime) bestTime = raceTimer;
                }
            }
        }
    }

    private void updateDrift(float dt){
        driftChallengeTimer = Math.max(0, driftChallengeTimer - dt);
    }

    private void updatePolice(float dt, CarController car){
        if(isBusted || isEscaped) return;
        wantedTimer += dt;
        for(PoliceCar p : policeCars){
            p.sirenTimer += dt;
            if(p.sirenTimer > 0.45f){ p.sirenRed = !p.sirenRed; p.sirenTimer = 0; }
            // AI chase
            float dx = car.x - p.x;
            float dz = car.z - p.z;
            float dist = (float)Math.sqrt(dx*dx+dz*dz);
            float targetYaw = (float)Math.toDegrees(Math.atan2(dx,dz));
            float yawDiff = targetYaw - p.yaw;
            while(yawDiff > 180f) yawDiff -= 360f;
            while(yawDiff < -180f) yawDiff += 360f;
            p.yaw += yawDiff * Math.min(1f, dt * 3.0f);
            float speed = Math.min(22f, dist * 0.45f + 6f);
            double rad = Math.toRadians(p.yaw);
            p.x += (float)(Math.sin(rad)*speed*dt);
            p.z += (float)(Math.cos(rad)*speed*dt);
            if(dist < 4.5f){
                isBusted = true;
            }
        }
        if(wantedTimer > 60f){ isEscaped = true; }
    }

    private void updateTaxi(float dt, CarController car){
        if(deliverySuccess) return;
        deliveryTimer = Math.max(0, deliveryTimer - dt);
        if(deliveryTimer <= 0){ deliverySuccess = false; return; }
        // Random drop-off at z=100, x=50
        float dx = car.x - 50f, dz = car.z - 100f;
        if(dx*dx+dz*dz < 36f){
            deliverySuccess = true;
            scoreCash += 400 + (int)(deliveryTimer * 10f);
        }
    }

    private void updateMission(float dt, CarController car){
        missionComplete = false;
        Mission m = getActiveMission();
        if(m == null) return;
        float dx = car.x - m.targetX;
        float dz = car.z - m.targetZ;
        if(dx*dx+dz*dz < 100f && !m.completed){
            m.completed = true;
            missionComplete = true;
            totalCash += m.reward;
            activeMissionIdx = (activeMissionIdx+1) % missions.size();
        }
    }
}