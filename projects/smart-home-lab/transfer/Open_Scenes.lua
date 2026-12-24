local sim
local opened = false
local scenes = {
    '01_Smart_Light.ttt',
    '02_Climate_Control.ttt',
    '03_Auto_Irrigation.ttt',
    '04_Gas_Alarm.ttt',
    '05_Smart_Curtain.ttt',
}

function sysCall_info()
    return {autoStart=true, menu='Open five Smart Home scenes'}
end

function sysCall_init()
    sim = require('sim')
end

function sysCall_nonSimulation()
    if opened then return end
    opened = true

    local root = assert(os.getenv('SMART_HOME_SCENES'), 'Start OPEN_ALL.cmd first.')
    root = root:gsub('\\', '/'):gsub('/+$', '') .. '/Scenes/'
    for i, name in ipairs(scenes) do
        local path = root .. name
        local file = assert(io.open(path, 'rb'), 'Scene not found: ' .. path)
        file:close()
        sim.loadScene(path .. (i > 1 and '@keepCurrent' or ''))
        local active = sim.getStringParam(sim.stringparam_scene_path_and_name)
        assert(active:sub(-#name) == name, 'Scene did not open: ' .. name)
        assert(sim.getObject('/Smart_Home_Lab/Experiment_Python') >= 0, 'Controller not found: ' .. name)
    end
    sim.setInt32Param(sim.intparam_scene_index, 0)
    sim.addLog(sim.verbosity_scriptinfos, 'Smart Home: 5 scenes loaded.')
end
