"""Render transparent companion portraits directly from the Blender models."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
directory=root/'public/models/pet-studio'
evidence=root/'qa/evidence/pet-studio'
def route(request):
    name=request.request.url.split('localhost/')[1]
    if not name:
        request.fulfill(content_type='text/html',body="""<style>body{margin:0;display:grid;grid-template-columns:repeat(4,1fr);background:#efe6d0}img{width:100%;object-fit:contain}</style>
        <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>""")
    else:
        request.fulfill(path=str(root/name),content_type='text/javascript' if name.endswith('.js') else 'model/gltf-binary')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport=dict(width=1104,height=828))
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.route('http://localhost/**',route)
    p.goto('http://localhost/')
    p.evaluate("""async()=>{
        const T=await import('three'),{GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
        const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
        renderer.setSize(512,512);const loader=new GLTFLoader();
        window.portrait=async ([name,angle])=>{
            const gltf=await loader.loadAsync('/public/models/'+(name==='capybara'?'ranch/':'pet-studio/')+name+'.glb');
            const scene=new T.Scene(),m=gltf.scene;
            scene.add(m);
            if(gltf.animations.length){const a=new T.AnimationMixer(m);a.clipAction(gltf.animations.find(c=>c.name==='idle')).play();a.update(0)}
            scene.add(new T.HemisphereLight(0xfff6eb,0xffe5df,1.85));
            for(const [x,y,z,c,k] of [[-4,6,4,0xfff7ea,1.85],[3,4,-3,0xffe8bc,2.4],[4,2,2,0xd5edff,.6]]){
                const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l);
            }
            m.rotation.y=angle;
            const box=new T.Box3().setFromObject(m,true);
            const size=box.getSize(new T.Vector3()),target=box.getCenter(new T.Vector3());
            const cam=new T.PerspectiveCamera(28,1,.01,30);
            cam.position.copy(target).addScaledVector(new T.Vector3(0,.20,1),Math.max(size.x,size.y)*(name==='capybara'?2.86:2.43));
            cam.lookAt(target);renderer.render(scene,cam);
            const img=new Image();img.src=renderer.domElement.toDataURL('image/webp',.96);document.body.appendChild(img);
            await img.decode();
            return img.src.split(',')[1];
        }
    }""")
    for view,angle in [('portraits',-.48),('side',-1.49)]:
        p.evaluate('document.body.innerHTML=""')
        for slug in ['capybara','golden-retriever','chick','duckling','hamster','guinea-pig','orange-tabby','lop-eared-rabbit','hedgehog','budgerigar','hen','pekin-duck']:
            data=p.evaluate("portrait",[slug,angle])
            if view=='portraits' and slug!='capybara':(directory/(slug+'.webp')).write_bytes(base64.b64decode(data))
        p.screenshot(path=evidence/(view+'.jpg'),quality=95)
    b.close()
