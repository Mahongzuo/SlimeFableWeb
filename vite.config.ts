import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
import {atlasPlugin} from './scripts/atlas-build.mjs';
import {modelPack} from './scripts/model-pack/plugin.mjs';
import {days} from './content/registry';
import {dailyModes,modeNames,modeKinds} from './content/daily-modes';
import {harborIndex} from './src/ui/entry-catalog';

// The production home and level are separate documents. Never replace the
// level's own catalogue, nor the dynamic import supplying the full book.
function harborCatalogue(){
  return {
    name:'harbor-catalogue', apply:'build' as const, enforce:'pre' as const,
    resolveId(source:string,importer?:string){
      if (!importer || !/\/src\/(?:game\/(?:game|home-rewards|mode-gates|schedule)|steam\/achievements|ui\/game-ui|life\/(?:codex|daily-history-link)|home\/builder)\.ts$/.test(importer)) return;
      if (source==='../../content/registry') return '\0harbor-days';
      if (source==='../../content/daily-modes') return '\0harbor-modes';
    },
    load(id:string){
      if(id==='\0harbor-days')return 'export const days='+JSON.stringify(days);
      if(id==='\0harbor-modes')return `
        export const dailyModes=${JSON.stringify(harborIndex(dailyModes))};
        export const modeKinds=${JSON.stringify(modeKinds)}, modeNames=${JSON.stringify(modeNames)};
        const byId=new Map(dailyModes.map(m=>[m.id,m]));
        export const modesFor=day=>dailyModes.filter(m=>m.day===day);
        export const modeById=id=>byId.get(id);
        export const progressId=id=>modeById(id)?.saveId??id;
      `;
    }
  };
}
export default defineConfig(({mode})=>({
  publicDir:mode==='steam'?readFileSync('.cache/steam/source.txt','utf8').trim():'public',
  define:{__SF_STEAM__:JSON.stringify(mode==='steam')},
  plugins:[harborCatalogue(),atlasPlugin(),mode!=='original'&&modelPack(),mode==='steam'&&{
    name:'steam-entry',
    transformIndexHtml:{order:'pre',handler:html=>html.replace(/src="\/src\/(level\/)?main.ts"/,'src="/src/steam/boot.ts"')},
  }],
  build: {
    rollupOptions: {
      input: {home: 'index.html', level: 'level.html'},
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          // Split the two shared shader libraries at module boundaries, keeping Three in
          // the common engine chunk used by both the harbour and the level renderer.
          if (/\/magic\/small-magic\/(page|cleave|time)\.js$/.test(id)) return 'spell-screen-effects';
          if (/\/home\/foliage\/(grass-ism|meadow-field|tree-ism|foliage-atlas)\.ts$/.test(id)) return 'meadow-foliage';
          const pilot = id.match(/\/content\/([a-z]+-pilots|chronicle-[a-z]+)/);
          if (pilot) return pilot[1];
          const tpl = id.match(/\/src\/templates\/(february|march|april|may|june|july|august|september|october|november|december)-(defense|match|skirmish|rpg)/);
          if (tpl) return `${tpl[1]}-${tpl[2]}`;
        },
      },
    },
  },
}));
