local source = 'D:/CoppeliaSim_results/Smart_Home_Single_Tasks/'
local dest = 'D:/CoppeliaSim_results/Smart_Home_Studio_3D/'
local library = 'D:/Downloads/CoppeliaSim_task/models/'
local tasks = {
    {slug='01_Smart_Light',zone='01_PIR',label='ENTRY / MOTION LIGHT',accent={.78,.48,.16},shot=1.95},
    {slug='02_Climate_Control',zone='02_DHT22',label='CLIMATE TEST BENCH',accent={.16,.53,.77},shot=2.55},
    {slug='03_Auto_Irrigation',zone='03_SOIL',label='GREENHOUSE / IRRIGATION',accent={.31,.62,.31},shot=2.1},
    {slug='04_Gas_Alarm',zone='04_GAS',label='UTILITY / GAS ALERT',accent={.84,.30,.22},shot=1.75},
    {slug='05_Smart_Curtain',zone='05_LUX',label='LIVING ROOM / SMART CURTAIN',accent={.58,.42,.70},shot=2.65},
}
local ink, white, silver, oak = {.085,.135,.17}, {.88,.89,.86}, {.58,.66,.67}, {.57,.35,.19}
local model = {
    sofa='furniture/chairs/sofa.ttm', plant='furniture/plants/indoorPlant.ttm',
    rack='furniture/shelves-cupboards-racks/rack.ttm',
}
local index, evidence, stream, buildLog, captured, stopping = 0
local ended = false

local function log(s)
    buildLog:write(s,'\n'); buildLog:flush()
end

local function color(h,c)
    sim.setShapeColor(h,nil,sim.colorcomponent_ambient_diffuse,c)
end

local function shape(parent,name,kind,size,position,c,orientation)
    local h=sim.createPrimitiveShape(kind,size,0)
    sim.setObjectAlias(h,name)
    sim.setObjectParent(h,parent,false)
    sim.setObjectPosition(h,parent,position)
    if orientation then sim.setObjectOrientation(h,parent,orientation) end
    color(h,c)
    sim.setObjectInt32Param(h,sim.shapeintparam_static,1)
    sim.setObjectInt32Param(h,sim.shapeintparam_respondable,0)
    sim.setObjectSpecialProperty(h,sim.objectspecialproperty_renderable)
    return h
end

local function box(p,n,size,xyz,c)
    return shape(p,n,sim.primitiveshape_cuboid,size,xyz,c)
end

local function cylinder(p,n,d,h,xyz,c,r)
    return shape(p,n,sim.primitiveshape_cylinder,{d,d,h},xyz,c,r)
end

local function rod(p,n,a,b,d,c)
    local dx,dy,dz=b[1]-a[1],b[2]-a[2],b[3]-a[3]
    local length=math.sqrt(dx^2+dy^2+dz^2)
    local z={dx/length,dy/length,dz/length}
    local xy=math.sqrt(z[1]^2+z[2]^2)
    local x=xy<.000001 and {1,0,0} or {-z[2]/xy,z[1]/xy,0}
    local y={z[2]*x[3]-z[3]*x[2],z[3]*x[1]-z[1]*x[3],z[1]*x[2]-z[2]*x[1]}
    local center={(a[1]+b[1])/2,(a[2]+b[2])/2,(a[3]+b[3])/2}
    local h=cylinder(p,n,d,length,center,c)
    sim.setObjectMatrix(h,p,{x[1],y[1],z[1],center[1],x[2],y[2],z[2],center[2],x[3],y[3],z[3],center[3]})
    return h
end

local function group(parent,name)
    local h=sim.createDummy(.01)
    sim.setObjectAlias(h,name)
    sim.setObjectParent(h,parent,false)
    sim.setObjectPosition(h,parent,{0,0,0})
    sim.setObjectInt32Param(h,sim.objintparam_visibility_layer,0)
    return h
end

local function sign(p,label,x,y,z,w,c)
    box(p,'Sign_backing',{w,.035,.28},{x,y,z},ink)
    local h=sim.generateTextShape(label,c,.105,true)
    sim.setObjectAlias(h,'Exhibit_sign')
    sim.setObjectParent(h,p,false)
    sim.setObjectPosition(h,p,{x,y-.024,z})
    sim.setObjectOrientation(h,p,{math.pi/2,0,0})
end

local function glass(h,opacity)
    sim.setShapeColor(h,nil,sim.colorcomponent_transparency,{opacity})
end

local function builtIn(p,path,name,xyz,height,yaw)
    local h=sim.loadModel(library..path)
    sim.setObjectAlias(h,name)
    sim.setObjectParent(h,p,false)
    sim.setObjectPosition(h,p,{0,0,0})
    sim.setObjectOrientation(h,p,{0,0,yaw or 0})
    local shapes=sim.getObjectsInTree(h,sim.sceneobject_shape,0)
    local lo={math.huge,math.huge,math.huge}
    local hi={-math.huge,-math.huge,-math.huge}
    for _,s in ipairs(shapes) do
        sim.setObjectInt32Param(s,sim.shapeintparam_static,1)
        sim.setObjectInt32Param(s,sim.shapeintparam_respondable,0)
        sim.setObjectSpecialProperty(s,sim.objectspecialproperty_renderable)
        if sim.getObjectInt32Param(s,sim.objintparam_visibility_layer)&255~=0 then
            local size,pose=sim.getShapeBB(s)
            local m=sim.multiplyMatrices(sim.getObjectMatrix(s,p),sim.poseToMatrix(pose))
            for j=1,3 do
                local row=(j-1)*4
                local half=.5*(math.abs(m[row+1])*size[1]+math.abs(m[row+2])*size[2]+math.abs(m[row+3])*size[3])
                lo[j]=math.min(lo[j],m[row+4]-half)
                hi[j]=math.max(hi[j],m[row+4]+half)
            end
        end
    end
    assert(hi[3]>lo[3],name..' has no visible geometry')
    local scale=height/(hi[3]-lo[3])
    sim.scaleObjects({h},scale,false)
    sim.setObjectPosition(h,p,{xyz[1]-scale*(lo[1]+hi[1])/2,xyz[2]-scale*(lo[2]+hi[2])/2,xyz[3]-scale*lo[3]})
    return h
end

local function planks(p,palette)
    for row=0,13 do
        local cuts=row%2==0 and {-2.93,-1.26,1.03,3.91} or {-2.93,-.25,2.25,3.91}
        for i=1,#cuts-1 do
            local a,b=cuts[i],cuts[i+1]
            box(p,'Floor_inlay',{b-a-.015,.342,.006},{(a+b)/2,-2.37+.355*row,.131},palette[1+(row*2+i)%#palette])
        end
    end
end

local function backWall(p,c,band)
    box(p,'Back_wall',{6.85,.15,1.90},{.49,2.04,1.08},c)
    box(p,'Back_wall_base',{6.85,.05,.11},{.49,1.945,.186},ink)
    box(p,'Back_wall_cap',{6.89,.20,.063},{.49,2.04,2.044},band)
end

local function plate(p,x,y,z,w,d,c)
    box(p,'Mounting_plate',{w,d,.055},{x,y,z},c)
    for _,dx in ipairs({-.38,.38}) do
        for _,dy in ipairs({-.38,.38}) do
            cylinder(p,'Mounting_screw',.036,.018,{x+dx*w,y+dy*d,z+.034},silver)
        end
    end
end

local function stage(root,zone,d,task,palette)
    local base=sim.getObject('/Floor')
    sim.setShapeBB(base,{7.20,5.35,.18})
    sim.setObjectPosition(base,-1,{.49,-.02,-.112})
    color(base,ink)
    local platform=sim.getObject('/Smart_Home_Lab/'..task.zone..'/Platform')
    sim.setShapeBB(platform,{6.91,5.04,.15})
    sim.setObjectPosition(platform,zone,{.49,-.02,.055})
    color(platform,palette[1])
    planks(d,palette)
    for _,x in ipairs({-2.94,3.92}) do
        box(d,'Plinth_aluminum_edge',{.045,5.05,.046},{x,-.02,.119},silver)
    end
    box(d,'Front_plinth_edge',{6.90,.042,.046},{.49,-2.53,.119},silver)
    local board=sim.getObject('/Smart_Home_Lab/Raspberry_Pi')
    local case=group(d,'Pi_terminal_details')
    for _,x in ipairs({1.55,3.24}) do
        for _,y in ipairs({-.47,.51}) do cylinder(case,'Board_spacer',.065,.048,{x,y,.251},silver) end
    end
    for i=1,7 do box(case,'Heatsink_fin',{.018,.35,.052},{2.045+.032*i,-.04,.430},{.24,.27,.28}) end
    local bp=sim.getObjectPosition(board,root)
    assert(bp[3]>.25,'Raspberry Pi board unexpectedly moved')
end

local function entry(d,zone)
    backWall(d,{.78,.72,.61},{.47,.32,.20})
    sign(d,'ENTRY  /  PIR',.55,1.945,1.70,1.88,{1,.80,.47})
    for i=0,12 do box(d,'Oak_acoustic_slat',{.047,.043,1.72},{-2.64+i*.092,1.936,1.02},oak) end
    for _,h in ipairs(sim.getObjectsInTree(zone,sim.sceneobject_shape,1)) do
        local n=sim.getObjectAlias(h)
        if n=='Sofa_base' or n=='Sofa_back' or n:match('^Cushion') then
            sim.setObjectInt32Param(h,sim.objintparam_visibility_layer,0)
        end
    end
    builtIn(d,model.sofa,'Library_Lounge_Chair',{.62,1.40,.134},.82,-math.pi/2)
    builtIn(d,model.plant,'Library_Entry_Plant',{-2.32,1.27,.134},.94,0)
    box(d,'Open_oak_door',{.075,.79,1.29},{-1.54,-1.30,.797},oak)
    box(d,'Door_frosted_insert',{.079,.45,.67},{-1.54,-1.32,.957},{.52,.68,.68})
    rod(d,'Door_pull',{-1.45,-1.08,.67},{-1.45,-1.08,.83},.042,silver)
    for _,x in ipairs({-1.45,-.27}) do box(d,'Mat_binding',{.028,2.27,.023},{x,-.05,.148},{.69,.57,.34}) end
    local visitor=sim.getObject('/Smart_Home_Lab/01_PIR/Visitor')
    box(visitor,'Jacket_seam',{.012,.01,.30},{0,-.125,.48},{.70,.81,.82})
    for _,x in ipairs({-.2,.2}) do
        shape(visitor,'Visitor_hand',sim.primitiveshape_spheroid,{.085,.095,.11},{x,0,.29},{.85,.62,.45})
    end
    local shade=sim.getObject('/Smart_Home_Lab/01_PIR/Lamp_shade')
    color(shade,{.73,.48,.19})
    cylinder(d,'Lamp_base_brass',.39,.037,{1.43,.36,.153},{.57,.43,.23})
end

local function climate(d)
    backWall(d,{.61,.72,.77},{.19,.36,.46})
    sign(d,'CLIMATE TEST BENCH',.85,1.945,1.72,2.30,{.55,.83,1})
    builtIn(d,model.rack,'Library_Instrument_Rack',{-2.16,1.41,.134},1.35,0)
    for i=0,2 do
        local z=.31+i*.25
        box(d,'Instrument_case',{.33,.29,.14},{-2.16,1.40,z},{.20+.045*i,.31+.03*i,.40+.02*i})
        box(d,'Case_pull',{.116,.023,.025},{-2.16,1.243,z},silver)
    end
    box(d,'Upper_supply_duct',{1.80,.35,.31},{2.50,1.70,1.49},silver)
    box(d,'Duct_dark_opening',{1.57,.022,.21},{2.50,1.509,1.49},ink)
    for i=0,12 do box(d,'Duct_louver',{.032,.041,.187},{1.78+.12*i,1.483,1.49},{.44,.57,.64}) end
    for i=0,3 do box(d,'Fan_grille_bar',{.71-.115*i,.022,.018},{.81,.199,1.12+.09*i},silver) end
    for i=0,2 do box(d,'Fan_grille_bar',{.70-.11*i,.022,.018},{.81,.199,1.02-.087*i},silver) end
    for _,x in ipairs({.47,1.15}) do
        rod(d,'Fan_guard_vertical',{x,.195,.89},{x,.195,1.31},.014,silver)
    end
    plate(d,.81,.45,.157,1.13,.70,ink)
    box(d,'Workbench_front_apron',{1.37,.038,.12},{-.76,.104,.76},{.20,.32,.38})
end

local function irrigation(d)
    local green={.20,.38,.31}
    for _,x in ipairs({-2.90,-1.22,.49,2.18,3.86}) do box(d,'Greenhouse_mullion',{.063,.082,1.91},{x,2.05,1.09},green) end
    for _,z in ipairs({.22,.95,2.00}) do box(d,'Greenhouse_crossbar',{6.82,.068,.054},{.49,2.05,z},green) end
    for _,x in ipairs({-2.06,-.365,1.335,3.02}) do
        glass(box(d,'Greenhouse_glass',{1.61,.024,1.73},{x,2.05,1.10},{.64,.80,.73}),.25)
    end
    sign(d,'GREENHOUSE',-.55,2.013,1.76,1.55,{.71,.93,.61})
    builtIn(d,model.plant,'Library_Greenhouse_Plant',{-2.28,1.18,.134},1.07,0)
    builtIn(d,model.plant,'Library_Seedling_Plant',{2.63,1.49,.134},.74,.35)
    box(d,'Propagation_shelf',{1.82,.42,.062},{-.75,1.77,.53},oak)
    for _,x in ipairs({-1.55,.06}) do box(d,'Shelf_leg',{.073,.32,.37},{x,1.77,.32},green) end
    for i=0,4 do
        local x=-1.44+.29*i
        cylinder(d,'Seedling_cup',.23,.15,{x,1.76,.636},{.70,.35,.23})
        cylinder(d,'Cup_soil',.193,.014,{x,1.76,.714},{.21,.13,.075})
    end
    local blue={.20,.54,.68}
    rod(d,'Tank_supply_hose',{1.17,.36,.40},{1.12,-.48,.42},.043,blue)
    cylinder(d,'Tank_fill_cap',.23,.053,{1.19,.74,.843},silver)
    for _,z in ipairs({.27,.68}) do box(d,'Tank_front_strap',{.65,.029,.035},{1.18,.306,z},silver) end
    plate(d,1.11,-.56,.16,.68,.67,green)
end

local function alarm(d,zone)
    backWall(d,{.67,.68,.65},{.50,.52,.48})
    sign(d,'UTILITY  /  GAS ALERT',.63,1.945,1.74,2.35,{1,.62,.40})
    for i=0,12 do box(d,'Wall_panel_seam',{.011,.015,.83},{-2.76+.50*i,1.956,.83},{.43,.46,.42}) end
    for _,z in ipairs({.42,.85,1.25}) do box(d,'Wall_panel_seam',{6.75,.015,.013},{.49,1.954,z},{.43,.46,.42}) end
    local copper={.71,.39,.20}
    rod(d,'Copper_supply',{-2.67,1.60,.19},{-2.67,1.60,1.42},.095,copper)
    rod(d,'Copper_header',{-2.67,1.60,1.42},{-1.37,1.60,1.42},.095,copper)
    rod(d,'Copper_drop',{-1.37,1.60,1.42},{-1.37,1.60,.87},.095,copper)
    cylinder(d,'Shutoff_wheel',.22,.075,{-2.67,1.49,.89},{.67,.15,.12},{math.pi/2,0,0})
    cylinder(d,'Shutoff_bolt',.077,.089,{-2.67,1.44,.89},silver,{math.pi/2,0,0})
    for _,x in ipairs({-1.02,-.66,-.30}) do cylinder(d,'Stove_control',.125,.071,{x,.093,.756},ink,{math.pi/2,0,0}) end
    box(d,'Utility_wall_vent',{.76,.09,.54},{2.50,1.91,1.33},silver)
    box(d,'Utility_vent_opening',{.66,.018,.43},{2.50,1.854,1.33},ink)
    for i=0,5 do box(d,'Vent_slats',{.62,.028,.027},{2.50,1.830,1.16+.066*i},{.47,.50,.47}) end
    for i=0,5 do
        local stripe=box(d,'Caution_floor_mark',{.115,.30,.008},{-1.80+.17*i,-1.13,.140},i%2==0 and {.93,.65,.20} or ink)
        sim.setObjectOrientation(stripe,d,{0,0,.44})
    end
    local alarm=sim.getObject('/Smart_Home_Lab/04_GAS/Siren_beacon')
    for i=0,5 do
        local a=i*math.pi/3
        rod(d,'Beacon_guard',{.39+.163*math.cos(a),.88+.163*math.sin(a),.234},{.39+.163*math.cos(a),.88+.163*math.sin(a),.501},.018,silver)
    end
    for _,h in ipairs(sim.getObjectsInTree(zone,sim.sceneobject_shape,1)) do
        if sim.getObjectAlias(h):match('^Gas_marker') then glass(h,.64) end
    end
    assert(alarm>=0,'Gas beacon missing')
end

local function gardenTree(d,x,y,size)
    local trunk={.37,.27,.16}
    rod(d,'Tree_trunk',{x,y,.169},{x,y,.169+.69*size},.076*size,trunk)
    local leaves={{-.15,-.024,.67,.43},{.16,.02,.74,.45},{-.01,.035,.96,.49}}
    for i,leaf in ipairs(leaves) do
        local tone={.26+.035*i,.42+.055*i,.19+.024*i}
        shape(d,'Tree_canopy',sim.primitiveshape_spheroid,{leaf[4]*size,leaf[4]*size,.42*size},
            {x+leaf[1]*size,y+leaf[2]*size,.169+leaf[3]*size},tone)
    end
end

local function curtain(d)
    local wall={.79,.76,.72}
    for _,x in ipairs({-2.15,2.61}) do
        box(d,'Window_side_wall',{x<0 and 1.55 or 2.54,.13,1.94},{x,1.17,1.10},wall)
    end
    box(d,'Window_knee_wall',{2.78,.13,.21},{0,1.17,.235},wall)
    box(d,'Window_header',{2.78,.13,.46},{0,1.17,1.84},wall)
    local frame=sim.getObject('/Smart_Home_Lab/05_LUX/Window_frame')
    sim.setObjectInt32Param(frame,sim.objintparam_visibility_layer,0)
    glass(sim.getObject('/Smart_Home_Lab/05_LUX/Window_glass'),.36)
    for _,x in ipairs({-1.32,1.32}) do box(d,'Window_jamb',{.095,.16,1.32},{x,1.074,.94},white) end
    for _,z in ipairs({.29,1.59}) do box(d,'Window_horizontal_frame',{2.72,.16,.079},{0,1.074,z},white) end
    box(d,'Exterior_lawn',{2.75,1.26,.041},{0,1.90,.148},{.41,.56,.31})
    box(d,'Exterior_sky_panel',{2.78,.06,1.37},{0,2.37,.94},{.60,.76,.82})
    gardenTree(d,-.83,1.71,1.0)
    gardenTree(d,.64,1.98,.81)
    builtIn(d,model.sofa,'Library_Living_Room_Chair',{-2.09,.35,.134},.79,-1.44)
    builtIn(d,model.plant,'Library_Living_Room_Plant',{2.64,.84,.134},.95,0)
    for _,side in ipairs({0,1}) do
        local joint=sim.getObject('/Smart_Home_Lab/05_LUX/Curtain_slide_'..side)
        for k=0,7 do
            local tone=k%2==0 and {.55,.31,.53} or {.71,.48,.67}
            cylinder(joint,'Fabric_pleat',.094,1.22,{0,-.061,-.56+.16*k},tone,{0,math.pi/2,0})
        end
    end
    for i=0,4 do box(d,'Side_wall_trim',{.043,.027,.56},{1.56+i*.15,1.09,1.57},{.56,.42,.28}) end
end

local decorators={entry,climate,irrigation,alarm,curtain}
local palettes={
    {{.64,.48,.31},{.73,.56,.37},{.69,.51,.32},{.60,.44,.28}},
    {{.35,.44,.50},{.41,.50,.55},{.38,.47,.53}},
    {{.58,.59,.47},{.65,.66,.51},{.62,.64,.49}},
    {{.49,.51,.48},{.55,.56,.53},{.52,.54,.50}},
    {{.57,.43,.35},{.62,.47,.37},{.66,.52,.42},{.58,.46,.36}},
}

local function cameraMatrix(target,off)
    local distance=math.sqrt(off[1]^2+off[2]^2+off[3]^2)
    local forward={-off[1]/distance,-off[2]/distance,-off[3]/distance}
    local xy=math.sqrt(forward[1]^2+forward[2]^2)
    local right={-forward[2]/xy,forward[1]/xy,0}
    local up={-forward[3]*right[2],forward[3]*right[1],forward[1]*right[2]-forward[2]*right[1]}
    local m={}
    for i=1,3 do
        m[#m+1]=right[i]; m[#m+1]=up[i]; m[#m+1]=forward[i]; m[#m+1]=target[i]+off[i]
    end
    return m
end

local function build(task)
    sim.loadScene(source..task.slug..'.ttt')
    local root=sim.getObject('/Smart_Home_Lab')
    local zone=sim.getObject('/Smart_Home_Lab/'..task.zone)
    local d=group(root,'Studio_3D_Decor')
    stage(root,zone,d,task,palettes[index])
    decorators[index](d,zone)
    local camera=sim.getObject('/DefaultCamera')
    evidence=sim.getObject('/EvidenceCamera')
    local m=cameraMatrix({.48,-.04,.36},{2.50,-8.66,5.81})
    for _,h in ipairs({camera,evidence}) do sim.setObjectMatrix(h,-1,m) end
    sim.setObjectFloatParam(camera,sim.camerafloatparam_perspective_angle,math.rad(50))
    sim.setObjectFloatParam(evidence,sim.visionfloatparam_perspective_angle,math.rad(50))
    sim.setObjectInt32Param(evidence,sim.visionintparam_resolution_x,1600)
    sim.setObjectInt32Param(evidence,sim.visionintparam_resolution_y,1000)
    sim.setObjectSelection({})
    sim.setBoolProperty(d,'collapsed',true)
    sim.saveScene(dest..task.slug..'.ttt')
    log('SAVED '..task.slug..' / '..#sim.getObjectsInTree(d,sim.sceneobject_shape,0)..' decorative shapes')
    sim.setBoolParam(sim.boolparam_realtime_simulation,false)
end

local function screenshot(task,suffix)
    sim.handleVisionSensor(evidence)
    local image,res=sim.getVisionSensorImg(evidence)
    sim.saveImage(image,res,0,dest..'previews/'..task.slug..suffix..'.png',-1)
end

function sysCall_info() return {autoStart=true,menu='Build Smart Home Studio'} end

function sysCall_init()
    sim=require('sim')
    buildLog=assert(io.open(dest..'qa/build.log','w'))
end

local function onError(err)
    log(err)
    ended=true
    if sim.getSimulationState()~=sim.simulation_stopped then sim.stopSimulation() end
    sim.quitSimulator(true)
end

function sysCall_nonSimulation()
    if ended then return end
    local ok,err=xpcall(function()
        if stream then stream:close(); stream=nil end
        index=index+1
        if not tasks[index] then log('DONE'); ended=true; sim.quitSimulator(true); return end
        local task=tasks[index]
        build(task)
        captured={}
        stopping=false
        stream=assert(io.open(dest..'qa/'..task.slug..'.ndjson','w'))
        sim.clearStringSignal('single_lab_state')
        sim.startSimulation()
    end,debug.traceback)
    if not ok then onError(err) end
end

function sysCall_sensing()
    if ended or not stream then return end
    local ok,err=xpcall(function()
        local t=sim.getSimulationTime()
        local task=tasks[index]
        local state=sim.getStringSignal('single_lab_state')
        if state then stream:write(state,'\n') end
        if t>=task.shot and not captured.on then screenshot(task,'_on'); captured.on=true end
        if t>=7.45 and not captured.off then screenshot(task,'_off'); captured.off=true end
        if t>=8.15 and not stopping then stopping=true; sim.stopSimulation() end
    end,debug.traceback)
    if not ok then onError(err) end
end

function sysCall_cleanup()
    if stream then stream:close() end
    if buildLog then buildLog:close() end
end
