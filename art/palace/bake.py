"""Run in a clean background Blender. Dispatch locally without starting a network listener."""
import bpy, sys, os
from pathlib import Path

if not bpy.app.background:
    raise RuntimeError('Use Blender -b --factory-startup')
folder=Path(__file__).resolve().parent
addon=Path(bpy.utils.user_resource('SCRIPTS'))/'addons'
sys.path.insert(0,str(addon))
import blender_mcp
blender_mcp.__addon_enabled__=False
for name in ('polyhaven','hyper3d','sketchfab','polypizza','hunyuan3d'):
    setattr(bpy.types.Scene,'blendermcp_use_'+name,bpy.props.BoolProperty(default=False))
api=blender_mcp.BlenderMCPServer()
cmd="import runpy; runpy.run_path("+repr(str(folder/'palace.py'))+")"
result=api.execute_command({'type':'execute_code','params':{'code':cmd}})
if result['status']!='success':
    raise RuntimeError(result['message'])
print(result['result']['result'])
import runpy
runpy.run_path(str(folder/'night.py'))
