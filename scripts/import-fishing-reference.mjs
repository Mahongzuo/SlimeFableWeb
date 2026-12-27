// Compatibility entry point. The live companion and fish portraits use native SlimeFable geometry.
import {execFileSync} from 'node:child_process';
execFileSync('python',['scripts/steam/fish-art.py'],{stdio:'inherit'});
