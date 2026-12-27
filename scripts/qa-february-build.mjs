// Build only the level entrypoint. Assets in public are served by qa-february-serve.mjs.
import {build} from 'vite';
await build({configFile:false,build:{
 outDir:'qa/evidence/february-overhaul/site',copyPublicDir:false,rollupOptions:{input:'level.html'}
}});
