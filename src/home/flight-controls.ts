import type {FlightPhase} from './flight-motion';

const holds = [
  ['KeyA','左转','A'],['KeyD','右转','D'],['KeyW','爬升','W'],['KeyS','下降','S'],
  ['KeyR','加油门','R'],['KeyF','减油门','F'],
] as const;
export class FlightControls {
  readonly el=document.createElement('section');
  readonly dial=document.createElement('output');
  readonly course=document.createElement('output');
  readonly destination=document.createElement('select');
  readonly help=document.createElement('dialog');
  readonly keys=new Set<string>();
  private viewport=document.createElement('div');
  private drag?:{id:number;x:number;y:number};
  private buttons=new Map<string,HTMLButtonElement>();
  private currentPhase:FlightPhase='moored';
  private controller=new AbortController();
  private blurred=()=>{if(!this.el.hidden&&!this.help.open)this.showHelp();};
  constructor(ports:string[],private action:(id:string)=>void,look:(dx:number,dy:number,touch:boolean)=>void){
    this.el.className='flight-deck';this.el.hidden=true;this.el.setAttribute('aria-label','潮燕号飞行仪表');
    const nav=document.createElement('div'),panel=document.createElement('div');
    nav.className='flight-nav';panel.className='flight-stick';
    const title=document.createElement('strong');title.textContent='潮燕号';nav.append(title,this.dial);
    this.destination.setAttribute('aria-label','目的港');
    ports.forEach((name,i)=>this.destination.add(new Option(name,String(i))));
    this.destination.onchange=()=>{action('port');this.destination.blur();};
    nav.append(this.destination,this.course);
    const button=(row:HTMLElement,id:string,label:string,key:string)=>{
      const b=document.createElement('button');b.type='button';b.dataset.flight=id;
      b.textContent=label;const k=document.createElement('kbd');k.textContent=key;b.append(k);
      row.append(b);this.buttons.set(id,b);return b;
    };
    for(const [id,label,key] of holds){
      const b=button(panel,id,label,key);
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.keys.add(id);};
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>this.keys.delete(id);
    }
    for(const [id,label,key] of [['launch','起飞','空格'],['view','俯瞰','V'],['center','回正','C'],['land','引导降落','L'],['shore','上岸','F / Enter'],['help','帮助','F1']]){
      const b=button(id==='help'?nav:panel,id,label,key);
      b.onclick=e=>{if(e.detail)b.blur();if(id==='help')this.showHelp();else action(id);};
    }
    this.help.className='flight-help';this.help.setAttribute('aria-label','潮燕号飞行手册');
    this.help.innerHTML='<h2>潮燕号飞行手册</h2><p>在家园一号门旁打开外海航图，选「驾驶潮燕号」。三座外岛的到达码头也可登机。从凝露港登机时默认指向外岛，从外岛登机时默认指向凝露港方便返航。上机后按空格或点「起飞」，等浮筒离水、仪表显示「巡航」即可自由飞行或引导降落。</p><h3>自由飞行</h3><p>A / D 压翼左转、右转，W / S 爬升、下降。触屏长按同名按钮，可一边转弯一边爬升。松开后逐渐回正。R / F 调整油门，松手保持当前设定。按住鼠标左键或用一根手指拖动画面，可绕驾驶舱看两侧、机头和身后的岛。松手保持视角，另一根手指可以同时操纵飞机。C 或「回正」恢复当前视角，V 或「俯瞰」切换追尾与鸟瞰。</p><h3>找到港口</h3><p>从顶部选目的港，看距离和左右偏角。向提示的一侧转弯，直到显示「正前」。四座岛可以任意游览，靠近地形时飞机会自动抬高。</p><h3>降落和上岸</h3><p>迷航或准备结束时，选目的港，按 L 或点「引导降落」。飞机会对准港口、减速、接水。途中再按 L 可复飞。停稳后按 F / Enter 或点「上岸」到该港码头，也可以再次起飞。</p><button type="button">返回飞机 · F1</button>';
    this.help.querySelector('button')!.onclick=()=>this.help.close();
    this.viewport.className='flight-look';this.viewport.setAttribute('aria-hidden','true');
    this.viewport.onpointerdown=e=>{
      if(this.drag||e.button!==0||this.help.open)return;
      e.preventDefault();this.viewport.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};this.viewport.classList.add('dragging');
    };
    this.viewport.onpointermove=e=>{
      const d=this.drag;if(!d||d.id!==e.pointerId)return;
      look(e.clientX-d.x,e.clientY-d.y,e.pointerType!=='mouse');d.x=e.clientX;d.y=e.clientY;
    };
    this.viewport.onpointerup=this.viewport.onpointercancel=this.viewport.onlostpointercapture=e=>{
      if(this.drag?.id===e.pointerId)this.endDrag();
    };
    this.el.append(this.viewport,nav,panel);document.body.append(this.el,this.help);
    const options={capture:true,signal:this.controller.signal};
    window.addEventListener('keydown',this.key,options);window.addEventListener('keyup',this.key,options);
    window.addEventListener('blur',this.blurred,{signal:this.controller.signal});
  }
  private key=(e:KeyboardEvent)=>{
    if(this.el.hidden||e.metaKey||e.ctrlKey)return;
    if(this.help.open){
      e.stopImmediatePropagation();
      if(e.code==='F1'||e.code==='Escape'){e.preventDefault();if(e.type==='keydown'&&!e.repeat)this.help.close();}
      return;
    }
    if(e.target===this.destination&&['ArrowDown','ArrowUp','Space','Enter','Tab','Home','End'].includes(e.code)){e.stopImmediatePropagation();return;}
    e.stopImmediatePropagation();
    if(e.code==='Tab'||(e.target instanceof HTMLButtonElement && e.code==='Enter'))return;
    e.preventDefault();
    const down=e.type==='keydown';
    if(this.currentPhase==='moored'&&e.code==='KeyF'){
      if(down&&!e.repeat)this.action('shore');
      return;
    }
    if(holds.some(([id])=>id===e.code)){
      if(down)this.keys.add(e.code);else this.keys.delete(e.code);
    }else if(down&&!e.repeat){
      if(e.code==='F1'||e.code==='Escape')this.showHelp();
      else {const id=({Space:'launch',KeyV:'view',KeyC:'center',KeyL:'land',Enter:'shore'} as Record<string,string>)[e.code];if(id)this.action(id);}
    }
  };
  private endDrag(){
    const id=this.drag?.id;this.drag=undefined;this.viewport.classList.remove('dragging');
    if(id!==undefined&&this.viewport.hasPointerCapture(id))this.viewport.releasePointerCapture(id);
  }
  showCenter(on:boolean){this.buttons.get('center')!.hidden=!on;}
  showHelp(){this.endDrag();this.keys.clear();if(!this.help.open){this.help.showModal();this.help.scrollTop=0;}}
  phase(phase:FlightPhase,guided:boolean,survey:boolean){
    this.currentPhase=phase;
    const flying=phase!=='moored';
    for(const [id,b] of this.buttons){
      if(id==='center')continue;
      b.hidden=id==='launch'||id==='shore'?flying:id==='land'?!flying:holds.some(([k])=>k===id)?!flying:false;
    }
    const landBtn=this.buttons.get('land')!;
    landBtn.disabled=phase==='takeoff';
    landBtn.firstChild!.textContent=phase==='takeoff'?'爬升中…':guided?'取消进港':'引导降落';
    this.buttons.get('view')!.firstChild!.textContent=survey?'追尾':'俯瞰';
    this.destination.disabled=phase==='approach';
  }
  show(on:boolean){this.endDrag();this.showCenter(false);this.keys.clear();this.el.hidden=!on;document.body.classList.toggle('flying-plane',on);if(!on&&this.help.open)this.help.close();}
  dispose(){this.show(false);this.controller.abort();this.el.remove();this.help.remove();}
}
