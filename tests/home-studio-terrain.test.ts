import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/slime/world';
import {buildExpansionSurface,expansionGroundAt,expansionFenceRuns,slotForTile} from '../src/world/expansion';
import {bindStudioTerrain,makeStroke,moveFencePoint,STUDIO_BRUSHES,studioTile,studioStrokeAt} from '../src/home/studio/terrain';
import type {BrushPoint} from '../src/home/studio/terrain';
import {STUDIO_LAYOUTS,createStudioLayout,studioLayoutCost} from '../src/home/studio/layouts';
import {BUILD_ITEMS} from '../src/home/build-catalog';
import {studioItemId} from '../src/home/studio/model-catalog';
import type {ExpandedTile} from '../src/life/state';

const tile=(gx:number,gz=0):ExpandedTile=>({id:'tile_'+gx+'_'+gz,gx,gz,theme:'farmland',blank:true,unlockedAt:1});
const flat=()=>.65;

test('all source brush types can be saved, selected, painted and restored on owned terrain',()=>{
  const tiles=[tile(-4)],x=-165,z=58;
  assert.equal(STUDIO_BRUSHES.length,39);
  assert.deepEqual(STUDIO_BRUSHES.map(b=>b.id).length,new Set(STUDIO_BRUSHES.map(b=>b.id)).size);
  for(const brush of STUDIO_BRUSHES) {
    const area=brush.id.endsWith('-area');
    const points:BrushPoint[]=area?[[x-2,z-2],[x+2,z-2],[x+2,z+2],[x-2,z+2]]:[[x-3,z],[x+3,z]];
    const s=makeStroke(brush.id,points,{},tiles,flat)!;assert.ok(s,brush.id);
    assert.equal(studioStrokeAt([s],x,z)?.id,s.id);
    const road=makeStroke('stonepath',points,{},tiles,flat)!;
    const strokes=brush.id==='road-erase'?[road,s]:[s];
    bindStudioTerrain(tiles,structuredClone(strokes));
    const field=studioTile(tiles[0])!,result=field.sample(x,z);
    if(brush.category==='water'){
      assert.ok(result.water!==null && result.water-result.height>.5,brush.id);
      assert.ok(field.fluids.length>0);
    }else if(brush.id==='fence')assert.ok(s.knots && s.knots.length>=3);
    else if(brush.id==='raise-land')assert.ok(result.height>1);
    else if(brush.id==='lower-land')assert.ok(result.height<.2);
    else if(brush.id==='level-land')assert.equal(result.height,.65);
    else if(brush.id==='road-erase')assert.equal(result.road,0);
    else if(brush.category==='decor')assert.ok(Math.abs(result.road)>.7);
    else assert.equal(result.tint,brush.color);
  }
});

test('river crossing parcel seam joins a user lake, matches collision, can be filled and undone',()=>{
  const tiles=[tile(-3),tile(-4),tile(-5)],river=makeStroke('brook',[[-132,56],[-143,58],[-151,58],[-157,58]],{width:4,bed:1.2,level:.1},tiles,flat)!;
  bindStudioTerrain(tiles,[river]);
  const loop:BrushPoint[]=[[-162,55],[-156,55],[-156,61],[-162,61]];
  const lake=makeStroke('lake-area',loop,{width:2},tiles,(x,z)=>x< -130 ? .65 : null)!;
  assert.equal(lake.level,river.level);
  bindStudioTerrain(tiles,[river,lake]);
  const fields=tiles.slice(0,2).map(t=>studioTile(t)!);
  for(let x=-157;x<=-149;x+=.2)assert.ok(fields[1].sample(x,58).height<=river.level!-.83,'lake outline must not dam the river at '+x);
  assert.equal(studioTile(tiles[2]),undefined);
  const world=createWorld({boxes:[],surfaces:tiles.map(t=>buildExpansionSurface(t)!),fluids:fields.flatMap(f=>f.fluids)});
  for(const x of [-145.99,-146,-146.01,-158]) {
    assert.equal(world.fluid(x,58),river.level);
    assert.ok(world.terrain(x,58)!<river.level!-.5);
    const t=tiles[x>=-146?0:1];assert.ok(Math.abs(expansionGroundAt(x,58,slotForTile(t)!,t.theme)-world.terrain(x,58)!)<1e-6);
  }
  assert.equal(world.fluid(-147,65),null);
  const restore=makeStroke('shore-fill',[[-146,56],[-146,60]],{width:3},tiles,flat)!;
  bindStudioTerrain(tiles,[river,lake,restore]);
  assert.equal(studioTile(tiles[0])!.sample(-146,58).water,null);
  bindStudioTerrain(tiles,[river,lake]);
  assert.equal(studioTile(tiles[0])!.sample(-146,58).water,river.level);
  bindStudioTerrain(tiles,[]);
  assert.equal(studioTile(tiles[0]),undefined);
  assert.ok(Math.abs(expansionGroundAt(-146,58,slotForTile(tiles[0])!,tiles[0].theme)-.65)<1e-8);
});
test('brush radius and closed area respect ownership; fence control points survive edits and repeat saves',()=>{
  const tiles=[tile(-3),tile(-4)];
  assert.equal(makeStroke('raise-land',[[-105,58]],{},tiles,flat),null);
  assert.equal(makeStroke('brook',[[-108,60],[-108,29.7]],{width:1},tiles,flat),null);
  assert.equal(makeStroke('lake-area',[[-143,58],[-140,58]],{},tiles,flat),null);
  const fence=makeStroke('fence',[[-143,58],[-149,58]],{width:.6},tiles,flat)!;
  const moved=moveFencePoint(fence,1,-146,59,tiles)!;
  assert.equal(fence.id,moved.id);assert.deepEqual(moved.p[1],[-146,59]);
  assert.equal(moveFencePoint(moved,1,-99,58,tiles),null);
  assert.deepEqual(expansionFenceRuns(slotForTile(tiles[0])!,tiles[0].theme),[]);
});
test('six source layouts resolve to real editable models and strokes with a reproducible itemised cost',()=>{
  const slot=slotForTile(tile(-4))!;
  assert.equal(STUDIO_LAYOUTS.length,6);
  for(const layout of STUDIO_LAYOUTS){
    const scene=createStudioLayout(layout.id,slot,flat);
    assert.ok(scene.objects.length>=10 && scene.strokes.length>=3,layout.name);
    const price=scene.objects.reduce((total,o)=>total+BUILD_ITEMS[studioItemId(o.type)].price,0);
    assert.equal(studioLayoutCost(layout.id),price);
    assert.equal(studioLayoutCost(layout.id,true),0);
    assert.ok(scene.strokes.every(s=>STUDIO_BRUSHES.some(b=>b.id===s.type)));
  }
});

test('raising a pond surface creates a retaining bank before its water starts',()=>{
  const tiles=[tile(-4)],s=makeStroke('pond',[[-163,58]],{width:6,level:1,bed:.9},tiles,flat)!;
  bindStudioTerrain(tiles,[s]);
  const field=studioTile(tiles[0])!;
  const band=Array.from({length:101},(_,i)=>field.sample(-166+3*i/100,58));
  assert.ok(band[0].water===null && Math.abs(band[0].height-.65)<1e-6);
  assert.ok(band.some(p=>p.water===null&&p.height>s.level!));
  const center=band.at(-1)!;assert.equal(center.water,s.level);assert.ok(Math.abs(center.height-(s.level!-.9))<.001);
});

test('curved or crossing footboards have disjoint tops, including the parcel seam',async()=>{
  const {deckRect,deckPieces}=await import('../src/home/studio/terrain-deck');
  const a=deckRect(0,0,1,0,.8,.2), b=deckRect(0,0,0,1,.8,.2),turn=deckRect(.3,.3,Math.SQRT1_2,Math.SQRT1_2,.48,.2);
  const whole=deckRect(0,0,1,0,4,4),left=deckRect(-2,0,1,0,2,4),right=deckRect(2,0,1,0,2,4);
  const area=(polys:number[][][])=>polys.reduce((sum,p)=>sum+Math.abs(p.reduce((a,q,i)=>a+q[0]*p[(i+1)%p.length][1]-q[1]*p[(i+1)%p.length][0],0))/2,0);
  const cross=deckPieces(b,whole,[a]);assert.ok(Math.abs(area(cross)-(.64-.16))<1e-6);
  const trimmed=deckPieces(turn,whole,[a,b]);assert.ok(area(trimmed)>0 && area(trimmed)<area([turn]));
  assert.ok(Math.abs(area(trimmed)-area(deckPieces(turn,left,[a,b]))-area(deckPieces(turn,right,[a,b])))<1e-6);
  const forbidden=(p:number[],poly:number[][])=>poly.every((q,i)=>{const r=poly[(i+1)%poly.length];return (r[0]-q[0])*(p[1]-q[1])-(r[1]-q[1])*(p[0]-q[0])>1e-8;});
  for(const p of [...trimmed,...cross])for(const q of p)assert.equal(forbidden(q,a),false);
});
