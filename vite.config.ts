import {defineConfig} from 'vite';
import {atlasPlugin} from './scripts/atlas-build.mjs';
export default defineConfig({
  plugins:[atlasPlugin()],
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
});
