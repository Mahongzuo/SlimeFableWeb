import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
const root = path.resolve('src/world-atlas/series/world-slices/upstream'),
  dir = root + '/src';
function replace(s, a, b) {
  if (!s.includes(a)) throw Error('Upstream changed: ' + a);
  return s.replace(a, () => b);
}
export async function volume(n) {
  const map = dir + '/maps/vol' + n,
    plugins = [
      {
        name: 'atlas',
        setup(b) {
          b.onResolve({ filter: /^@map\// }, (a) => ({ path: map + '/' + a.path.slice(5) }));
          // r170 DataTexture (including skeleton and material uniforms) uploads the whole image.
          b.onLoad({ filter: /three\.module\.min\.js$/ }, (a) => ({
            contents: replace(
              fs.readFileSync(a.path, 'utf8'),
              'const o=t.updateRanges;if(0===o.length)',
              'const o=t.updateRanges??[];if(0===o.length)',
            ),
            loader: 'js',
          }));
          b.onResolve({ filter: /^three$/ }, () => ({ path: root + '/three/three.module.min.js' }));
          if (n === 5)
            b.onResolve({ filter: /^\.\/camera\/director\.js$/ }, () => ({ path: map + '/director.js' }));
          b.onLoad({ filter: /[\\/]render[\\/]pipeline\.js$/ }, (a) => ({
            contents: replace(
              replace(
                fs.readFileSync(a.path, 'utf8').replaceAll('\r', ''),
                '// ambient occlusion from',
                'this.local?.(this,camera); // ambient occlusion from',
              ),
              '// bloom\n    let src',
              'this.actor?.(this,camera);\n    // bloom\n    let src',
            ),
            loader: 'js',
          }));
        },
      },
    ];
  const bundle = async (options) =>
    (await build({ bundle: true, write: false, plugins, target: 'es2022', minify: true, ...options }))
      .outputFiles[0].text;
  const worker = await bundle({ entryPoints: [dir + '/terrain/worker.js'] });
  let main = fs.readFileSync(dir + '/main.js', 'utf8').replaceAll('\r', '');
  main = replace(main, "const RENDER = params.has('render');", 'const RENDER = false;');
  main = replace(main, 'reversedDepthBuffer: true', 'reversedDepthBuffer: false');
  main = replace(
    main,
    'const refresh = !AMERICA || RENDER',
    "const refresh = (!AMERICA && !params.has('balanced')) || RENDER",
  );
  main = replace(main, 'samples: 4', "samples: params.has('balanced')?0:4");

  main = replace(
    main,
    'pipeline.setSize(outW, outH, ss);',
    "pipeline.setSize(outW, outH, params.has('balanced')?.85:ss);",
  );
  main =
    main.slice(0, main.indexOf('  if (!RENDER) {\n    director.start();')) +
    '  window.stage={T:THREE,world,renderer,pipeline,camera,scene,drawFrame,poseWedges,G,views};\n}\n' +
    main.slice(main.indexOf('let readyResolve'));
  main +=
    n === 5
      ? "\nimport {views} from '@map/flight.js';"
      : "\nimport {VIEWS} from '@map/flight.js';function views(i){const [p,l,extra=[]]=VIEWS[i];return [[p,l],...extra].map(([p,l])=>({p,l,w:i}))}";
  const js = await bundle({
    stdin: { contents: main, resolveDir: dir },
    format: 'iife',
    define: { __WORKER__: JSON.stringify(worker), __SOUND_WORKER__: "''" },
  });
  const html =
    fs.readFileSync(dir + '/page.html', 'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') +
    '<style>body>*:not(#c){display:none!important}#c{width:100vw;height:100vh}</style>';
  return (
    'export async function mount(frame,balanced){await new Promise(resolve=>{frame.onload=resolve;frame.srcdoc=' +
    JSON.stringify(html) +
    '});const window=frame.contentWindow,document=window.document,location={search:balanced?"?balanced":""},Worker=window.Worker;' +
    js +
    ';await window.ready;return window.stage}'
  );
}
export function atlasPlugin() {
  return {
    name: 'world-atlas',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = req.url.match(/^\/atlas\/vol([1-5])\.js/);
        if (!m) return next();
        try {
          res.setHeader('Content-Type', 'text/javascript;charset=utf-8');
          res.end(await volume(+m[1]));
        } catch (e) {
          next(e);
        }
      });
    },
    async generateBundle() {
      for (let n = 1; n <= 5; n++)
        this.emitFile({ type: 'asset', fileName: 'atlas/vol' + n + '.js', source: await volume(n) });
    },
  };
}
