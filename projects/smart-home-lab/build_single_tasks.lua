local rootPath = 'D:/CoppeliaSim_results/Smart_Home_Single_Tasks/'
local sourceScene = 'D:/CoppeliaSim_results/Smart_Home_Lab/Smart_Home_Lab.ttt'
local tasks = {
    {slug='01_Smart_Light', zone='01_PIR', title='01 SMART LIGHT', accent={1,.67,.17}, on=2.1, off=7.2, duration=7.8},
    {slug='02_Climate_Control', zone='02_DHT22', title='02 CLIMATE CONTROL', accent={.18,.56,.85}, on=3.5, off=5.7, duration=6.5},
    {slug='03_Auto_Irrigation', zone='03_SOIL', title='03 AUTO IRRIGATION', accent={.23,.63,.30}, on=2.0, off=5.3, duration=6.1},
    {slug='04_Gas_Alarm', zone='04_GAS', title='04 GAS ALARM', accent={.91,.25,.25}, on=1.6, off=5.5, duration=6.3},
    {slug='05_Smart_Curtain', zone='05_LUX', title='05 SMART CURTAIN', accent={.59,.40,.81}, on=2.65, off=7.3, duration=8.1},
}
local logFile,samples,sceneIndex,evidence,captured,stopRequested
local failed = false

local function log(message)
    logFile:write(message, '\n')
    logFile:flush()
end

local function removeTree(handle)
    sim.removeObjects(sim.getObjectsInTree(handle,sim.handle_all,0))
end

local function addShape(parent,name,shapeType,size,position,color)
    local h = sim.createPrimitiveShape(shapeType,size,0)
    sim.setObjectAlias(h,name)
    sim.setObjectParent(h,parent,false)
    sim.setObjectPosition(h,parent,position)
    sim.setShapeColor(h,nil,sim.colorcomponent_ambient_diffuse,color)
    sim.setObjectInt32Param(h,sim.shapeintparam_static,1)
    sim.setObjectInt32Param(h,sim.shapeintparam_respondable,0)
    sim.setObjectSpecialProperty(h,sim.objectspecialproperty_renderable)
    return h
end

local function box(parent,name,size,position,color)
    return addShape(parent,name,sim.primitiveshape_cuboid,size,position,color)
end

local function pipe(parent,name,a,b,color)
    local dx,dy,dz=b[1]-a[1],b[2]-a[2],b[3]-a[3]
    local length=math.sqrt(dx^2+dy^2+dz^2)
    local z={dx/length,dy/length,dz/length}
    local xy=math.sqrt(z[1]^2+z[2]^2)
    local x=xy<.000001 and {1,0,0} or {-z[2]/xy,z[1]/xy,0}
    local y={z[2]*x[3]-z[3]*x[2],z[3]*x[1]-z[1]*x[3],z[1]*x[2]-z[2]*x[1]}
    local center={(a[1]+b[1])/2,(a[2]+b[2])/2,(a[3]+b[3])/2}
    local h=addShape(parent,name,sim.primitiveshape_cylinder,{.055,.055,length},center,color)
    sim.setObjectMatrix(h,parent,{x[1],y[1],z[1],center[1],x[2],y[2],z[2],center[2],x[3],y[3],z[3],center[3]})
end

local function label(parent,caption,position,size,color)
    local h = sim.generateTextShape(caption,color,size,true)
    sim.setObjectParent(h,parent,false)
    sim.setObjectPosition(h,parent,position)
    sim.setObjectAlias(h,'Label_'..caption:gsub(' ','_'))
    return h
end

local function cameraMatrix(target,off)
    local distance=math.sqrt(off[1]^2+off[2]^2+off[3]^2)
    local forward={-off[1]/distance,-off[2]/distance,-off[3]/distance}
    local xy=math.sqrt(forward[1]^2+forward[2]^2)
    local right={-forward[2]/xy,forward[1]/xy,0}
    local up={-forward[3]*right[2],forward[3]*right[1],forward[1]*right[2]-forward[2]*right[1]}
    local m={}
    for i=1,3 do
        m[#m+1]=right[i]
        m[#m+1]=up[i]
        m[#m+1]=forward[i]
        m[#m+1]=target[i]+off[i]
    end
    return m
end

local function build(task)
    sim.loadScene(sourceScene)
    local root = sim.getObject('/Smart_Home_Lab')
    local zone = sim.getObject('/Smart_Home_Lab/'..task.zone)
    local board = sim.getObject('/Smart_Home_Lab/06_PI_HUB/Raspberry_Pi_40_pin')
    sim.setObjectParent(board,root,true)
    sim.setObjectAlias(board,'Raspberry_Pi')
    local remove = {}
    for _,h in ipairs(sim.getObjectsInTree(root,sim.handle_all,3)) do
        if h~=zone and h~=board then remove[#remove+1]=h end
    end
    for _,h in ipairs(remove) do removeTree(h) end
    sim.setObjectPosition(zone,root,{0,0,0})
    sim.setObjectPosition(board,root,{2.40,.02,.29})
    local wallNames={Wall=true,Nameplate=true,Accent_band=true,Number_tile=true,Accent_rail=true}
    remove={}
    for _,h in ipairs(sim.getObjectsInTree(zone,sim.handle_all,3)) do
        local alias=sim.getObjectAlias(h)
        if wallNames[alias] or alias=='Water_pipe' or alias:match('^Label_') and not alias:match('^Label_GAS') and not alias:match('^Label_ALERT') then
            remove[#remove+1]=h
        end
    end
    for _,h in ipairs(remove) do removeTree(h) end
    local platform=sim.getObject('/Smart_Home_Lab/'..task.zone..'/Platform')
    sim.setShapeBB(platform,{5.76,4.25,.15})
    sim.setObjectPosition(platform,zone,{.49,-.18,.055})
    local floor=sim.getObject('/Floor')
    sim.setShapeBB(floor,{6.05,4.55,.18})
    sim.setObjectPosition(floor,-1,{.49,-.18,-.115})
    sim.setShapeColor(floor,nil,sim.colorcomponent_ambient_diffuse,{.10,.18,.26})
    local navy={.06,.13,.21}
    local cream={.95,.97,1}
    box(root,'Raspberry_Pi_mount',{1.96,1.26,.12},{2.38,.02,.19},navy)
    box(root,'Title_strip',{5.62,.43,.025},{.49,-1.97,.146},navy)
    label(root,task.title,{.49,-1.97,.164},.20,cream)
    label(root,'RASPBERRY PI',{2.40,-.83,.143},.135,navy)
    box(root,'Signal_strip',{5.62,.32,.028},{.49,-1.54,.149},navy)
    label(root,'SENSOR',{-.93,-1.54,.172},.115,cream)
    label(root,'PYTHON',{.69,-1.54,.172},.115,cream)
    label(root,'ACTUATOR',{2.28,-1.54,.172},.115,cream)
    box(root,'Flow_separator_1',{.025,.19,.013},{-.14,-1.54,.172},task.accent)
    box(root,'Flow_separator_2',{.025,.19,.013},{1.48,-1.54,.172},task.accent)
    addShape(root,'Output_LED',sim.primitiveshape_spheroid,{.13,.13,.08},{2.98,-1.54,.189},task.accent)
    for _,x in ipairs({-2.22,3.19}) do
        box(root,'Accent_edge',{.045,3.26,.018},{x,-.12,.142},task.accent)
    end
    if task.zone=='01_PIR' then
        label(zone,'PIR',{-1.72,-.55,.143},.115,navy)
    elseif task.zone=='03_SOIL' then
        local blue={.18,.56,.85}
        pipe(zone,'Inlet',{1.18,.34,.42},{1.12,-.37,.39},blue)
        pipe(zone,'Riser',{1.12,-.52,.48},{1.12,-.52,1.34},blue)
        pipe(zone,'Cross_pipe',{1.12,-.52,1.34},{.38,-.52,1.34},blue)
        pipe(zone,'Drip_line',{.38,-.52,1.34},{.38,.47,1.34},blue)
        sim.setObjectPosition(sim.getObject('/Smart_Home_Lab/03_SOIL/Moisture_probe'),zone,{.13,.34,.70})
    end
    local file=assert(io.open(rootPath..task.slug..'.py','rb'))
    local script=sim.createScript(sim.scripttype_simulation,file:read('*a'),0,'python')
    file:close()
    sim.setObjectParent(script,root,false)
    sim.setObjectAlias(script,'Experiment_Python')
    sim.setBoolProperty(root,'collapsed',true)
    local camera=sim.getObject('/DefaultCamera')
    evidence=sim.getObject('/EvidenceCamera')
    local matrix=cameraMatrix({.49,-.33,.23},{1.27,-5.65,7.2})
    for _,h in ipairs({camera,evidence}) do sim.setObjectMatrix(h,-1,matrix) end
    sim.setObjectFloatParam(camera,sim.camerafloatparam_perspective_angle,math.rad(50))
    sim.setObjectFloatParam(evidence,sim.visionfloatparam_perspective_angle,math.rad(50))
    sim.setObjectInt32Param(evidence,sim.visionintparam_resolution_x,1600)
    sim.setObjectInt32Param(evidence,sim.visionintparam_resolution_y,1000)
    sim.setBoolParam(sim.boolparam_realtime_simulation,true)
    sim.saveScene(rootPath..task.slug..'.ttt')
    log('SAVED '..task.slug)
    sim.setBoolParam(sim.boolparam_realtime_simulation,false)
end

local function capture(task,suffix)
    sim.handleVisionSensor(evidence)
    local image,resolution=sim.getVisionSensorImg(evidence)
    sim.saveImage(image,resolution,0,rootPath..'previews/'..task.slug..suffix..'.png',-1)
end

function sysCall_info()
    return {autoStart=true,menu='Smart Home scene builder'}
end

function sysCall_init()
    sim=require('sim')
    logFile=assert(io.open(rootPath..'qa/build.log','w'))
    log('OFFLINE BUILD START')
    sceneIndex=0
end

local function fail(message)
    failed=true
    log('ERROR '..message)
    if sim.getSimulationState()~=sim.simulation_stopped then sim.stopSimulation() end
    sim.quitSimulator(true)
end

function sysCall_nonSimulation()
    if failed then return end
    local ok,err=xpcall(function()
        if samples then samples:close();samples=nil end
        sceneIndex=sceneIndex+1
        if sceneIndex>#tasks then
            log('DONE')
            sim.quitSimulator(true)
            return
        end
        local task=tasks[sceneIndex]
        build(task)
        captured={}
        stopRequested=false
        samples=assert(io.open(rootPath..'qa/'..task.slug..'.ndjson','w'))
        sim.clearStringSignal('single_lab_state')
        sim.startSimulation()
    end,debug.traceback)
    if not ok then fail(err) end
end

function sysCall_sensing()
    if not samples or failed then return end
    local ok,err=xpcall(function()
        local task=tasks[sceneIndex]
        local now=sim.getSimulationTime()
        local state=sim.getStringSignal('single_lab_state')
        if state then samples:write(state,'\n') end
        for _,key in ipairs({'on','off'}) do
            if now>=task[key] and not captured[key] then
                capture(task,'_'..key)
                captured[key]=true
            end
        end
        if now>=task.duration and not stopRequested then
            stopRequested=true
            log('SIMULATED '..task.slug)
            sim.stopSimulation()
        end
    end,debug.traceback)
    if not ok then fail(err) end
end

function sysCall_cleanup()
    if samples then samples:close() end
    if logFile then logFile:close() end
end
