"""Rebuild the shore from authored geometry. No external demo import."""
from pathlib import Path
import subprocess,os
root=Path(__file__).resolve().parents[1]
subprocess.run([os.environ.get('BLENDER','blender'),'-b','--factory-startup','--python-exit-code','1','--python','scripts/steam/littoral.py'],cwd=root,check=True)
