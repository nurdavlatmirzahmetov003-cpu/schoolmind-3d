local sim
local opened = false

function sysCall_info()
    return {autoStart=true,menu='Open five Smart Home scenes'}
end

function sysCall_init()
    sim=require('sim')
end

function sysCall_nonSimulation()
    if opened then return end
    opened=true
    local root='D:/CoppeliaSim_results/Smart_Home_Single_Tasks/'
    local files={'01_Smart_Light','02_Climate_Control','03_Auto_Irrigation','04_Gas_Alarm','05_Smart_Curtain'}
    local out=assert(io.open(root..'qa/opened_tabs.txt','w'))
    for i,file in ipairs(files) do
        sim.loadScene(root..file..'.ttt'..(i>1 and '@keepCurrent' or ''))
        local script=sim.getObject('/Smart_Home_Lab/Experiment_Python')
        local expected=assert(io.open(root..file..'.py','rb'))
        assert(sim.getStringProperty(script,'code')==expected:read('*a'))
        expected:close()
        out:write('OPEN ',file,'\n')
        out:flush()
    end
    pcall(sim.setInt32Param,sim.intparam_scene_index,0)
    out:write('Current scene: ',sim.getStringParam(sim.stringparam_scene_path_and_name),'\n')
    out:close()
end
