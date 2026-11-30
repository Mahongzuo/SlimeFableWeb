"""Read material texels and orthographic albedo from the source scene's own GPU bake."""
import argparse,base64,io,json,re
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
source=root/'src/home/islands/cangque/source/bake-template.html'
parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,default=root/'public/ocean/cangque')
parser.add_argument('--noise-only',action='store_true')
parser.add_argument('--canopy-high-only',action='store_true')
args=parser.parse_args()
out=args.output
out.mkdir(parents=True,exist_ok=True)
html=re.sub(r'/\* CQ_MAP_MODULE ([\w-]+\.js) \*/',
            lambda m:(source.parent/m[1]).read_text(encoding='utf8'),source.read_text(encoding='utf8'))
html=html.replace('const RT = TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING','const RT = TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING | TU.COPY_SRC')
html=html.replace('passG = gPass(g,','window.albedoTarget=g[0];window.normalTarget=g[1];passG = gPass(g,')
html=html.replace('// canal mirror only when', '''
  if(window.bakeTile){
    const [x,z,r]=window.bakeTile;
    U.fill(0,0,16);U[0]=1/r;U[9]=-1/r;U[6]=-1/8000;U[12]=-x/r;U[13]=z/r;U[14]=.8;U[15]=1;
    for(let k=0;k<6;k++){U.fill(0,O_PL+k*4,O_PL+k*4+3);U[O_PL+k*4+3]=1e9;}
    U[O_MISC+2]=.25;U[O_LODC]=x;U[O_LODC+1]=90;U[O_LODC+2]=z;
  }
  // canal mirror only when''')
at=html.rindex('window.__ready = true;')
html=html[:at]+'''
window.bakePixels=async(name,tile)=>{
  let t=name==='leaf'?tLeaf:name==='grain'?tNoiseA:name==='slopes'?tNoiseN:name==='waves'?tWater:window.albedoTarget;
  if(tile){window.bakeTile=tile;render();await Q.onSubmittedWorkDone();t=name==='relief'?window.normalTarget:window.albedoTarget;}
  const relief=name==='relief'||name==='waves',w=t.width,h=t.height,pitch=Math.ceil(w*(relief?8:4)/256)*256;
  const b=device.createBuffer({size:pitch*h,usage:BU.COPY_DST|BU.MAP_READ});
  const enc=device.createCommandEncoder();enc.copyTextureToBuffer({texture:t},{buffer:b,bytesPerRow:pitch},[w,h]);Q.submit([enc.finish()]);
  await b.mapAsync(GPUMapMode.READ);const raw=new Uint8Array(b.getMappedRange()),rgba=new Uint8ClampedArray(w*h*4);
  if(relief){
    const vals=new Float16Array(raw.buffer);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let j=0;j<3;j++)
      rgba[(y*w+x)*4+j]=255*(.5+.5*vals[y*pitch/2+x*4+j]);
  }else for(let y=0;y<h;y++)rgba.set(raw.subarray(y*pitch,y*pitch+w*4),y*w*4);
  if(tile||relief)for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
  b.unmap();b.destroy();
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(new ImageData(rgba,w,h),0,0);
  return c.toDataURL('image/png').split(',')[1];
};
window.bakeShade=async(k)=>{
 const width=k===1?2048:1024;
 const shader=mod(W_FS+`@group(0) @binding(0) var d:texture_depth_2d;
 @fragment fn fs(@builtin(position)p:vec4f)->@location(0) vec4f{
 let xy=vec2i(p.xy*vec2f(textureDimensions(d))/${width}.);let v=u32(textureLoad(d,xy,0)*65535.);
 return vec4f(f32(v>>8u)/255.,f32(v&255u)/255.,0.,1.);}`,'export');
 const pipe=device.createRenderPipeline({layout:'auto',vertex:{module:shader,entryPoint:'vs'},fragment:{module:shader,entryPoint:'fs',targets:[{format:'rgba8unorm'}]}});
 const dst=tex(width,width,'rgba8unorm',RT),en=device.createCommandEncoder(),pass=en.beginRenderPass({colorAttachments:[colorAtt(dst.createView(),true)]});
 pass.setPipeline(pipe);pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:tSh[k].createView()}]}));pass.draw(3);pass.end();Q.submit([en.finish()]);
 const old=window.albedoTarget;window.albedoTarget=dst;
 const png=await window.bakePixels('depth',null);window.albedoTarget=old;dst.destroy();
 return [png,Array.from(UB[V_MAIN].slice(O_SM+16*k,O_SM+16*k+16))];
};
'''+html[at:]
def decode(s):
    return Image.open(io.BytesIO(base64.b64decode(s)))
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1024,'height':1024})
    page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page.route('**/bake-template.html*',lambda route:route.fulfill(body=html,content_type='text/html; charset=utf-8'))
    page.goto(source.as_uri()+'?auto=1&lv=0&w=1024&h=1024',wait_until='domcontentloaded')
    page.wait_for_function('window.bakePixels || window.__err',timeout=180000)
    assert not page.evaluate('window.__err')
    if args.canopy_high_only:
        leaf=decode(page.evaluate("bakePixels('leaf')"))
        assert leaf.size==(2048,1536),leaf.size
        leaf.save(out/'canopy-high.webp',lossless=True)
        browser.close()
        raise SystemExit(0)
    decode(page.evaluate("bakePixels('grain')")).save(out/'terrain-noise.png',optimize=True)
    decode(page.evaluate("bakePixels('slopes')")).save(out/'terrain-slopes.png',optimize=True)
    if args.noise_only:
        browser.close()
        raise SystemExit(0)
    decode(page.evaluate("bakePixels('leaf')")).resize((1024,768),Image.Resampling.LANCZOS).save(out/'canopy.webp',lossless=True)
    decode(page.evaluate("bakePixels('grain')")).convert('RGB').resize((512,512),Image.Resampling.LANCZOS).save(out/'stone.webp',quality=92)
    decode(page.evaluate("bakePixels('waves')")).convert('RGB').save(out/'canal-waves.webp',lossless=True)
    matrices=[]
    for i in (1,2,3):
        png,mat=page.evaluate('k=>bakeShade(k)',i)
        depth=decode(png).convert('RGB')
        depth.save(out/f'sun-{i}.png',optimize=True)
        depth.resize((depth.width//2,depth.height//2),Image.Resampling.NEAREST).save(out/f'sun-{i}-low.png',optimize=True)
        matrices.append(mat)
    (out/'sun-matrices.json').write_text(json.dumps(matrices))
    atlas=Image.new('RGB',(2048,2048))
    relief=Image.new('RGB',(1024,1024))
    for i in range(2):
        for j in range(2):
            tile=[-1536+i*3072,-2688+j*3072,1536]
            pic=decode(page.evaluate("tile=>bakePixels('land',tile)",tile))
            atlas.paste(pic.convert('RGB').resize((1024,1024)),(1024*i,1024*j))
            normal=decode(page.evaluate("tile=>bakePixels('relief',tile)",tile))
            relief.paste(normal.convert('RGB').resize((512,512),Image.Resampling.LANCZOS),(512*i,512*j))
    relief.save(out/'relief.webp',quality=90)
    atlas.save(out/'highlands.webp',quality=90)
    browser.close()

