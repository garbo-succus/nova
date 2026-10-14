import fs from 'node:fs/promises';
import {randomInt} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const assets=JSON.parse(await fs.readFile(root+'sources/assets.json'));
const byId=new Map(assets.map(a=>[a.id,a]));
const game=JSON.parse(await fs.readFile(root+'sources/game.json'));
const roots=[];const used=new Map();
const round=v=>Math.round(v*1000)/1000;
const shuffle=xs=>{for(let i=xs.length-1;i>0;i--){const j=randomInt(i+1);[xs[i],xs[j]]=[xs[j],xs[i]];}return xs;};
function piece(id,x=0,z=0,flip=false){const a=byId.get(id);used.set(id,(used.get(id)||0)+1);return {src:`pieces/${id}.gltf`,size:[a.widthMm/1000,a.kind==='card'?.0003:.001,a.heightMm/1000],position:[round(x),null,round(z)],rotation:[flip?Math.PI:0,0,0],fixed:false,children:[]};}
function stack(xs,x,z,parent=roots){let prev;for(const p of xs){p.position=[prev?0:round(x),null,prev?0:round(z)];p.children=[];if(prev)prev.children.push(p);else parent.push(p);prev=p;}return xs[0];}
const map=piece('map',0,-.319);map.fixed=true;roots.push(map);
const tracks=piece('tracks',-.20,.035);roots.push(tracks);
// Four kits are public groups. Players move/privatize a kit using the app.
for(const [i,color] of ['red','blue','green','yellow'].entries()){
 const kit=piece('reference',i%2===0?-.365:.365,i<2?-.419:-.149);roots.push(kit);
 const board=piece(`${color}-board`,0,-.030);kit.children.push(board);
 const income=piece(`${color}-income`,-.085,-.006);income.children.push(piece(`${color}-naval`));board.children.push(income);
 let n=0;for(const a of assets.filter(a=>a.quantity&&a.kind==='counter'&&a.id.startsWith(color+'-')&&!/(income|naval|vp)$/.test(a.id))){stack(Array.from({length:a.quantity},()=>piece(a.id)), -.105+(n%6)*.042,.018+Math.floor(n/6)*.028,kit.children);n++;}
 const vp=piece(`${color}-vp`);if(i===0)stack([vp],-.112,-.041,tracks.children);else{let top=tracks.children[0];while(top.children.length)top=top.children[0];top.children.push(vp);}
}
// Turn zero is prescribed by section 18. End six stages Colonization (3–4 players).
{let top=tracks.children[0];while(top.children.length)top=top.children[0];top.children.push(piece('special-12'));} tracks.children.push(piece('special-13',-.067,-.019));
for(const [i,deck] of ['Civilian','Diplomatic','Military'].entries())stack(shuffle(assets.filter(a=>a.kind==='card'&&a.quantity&&a.id.startsWith(deck)).map(a=>piece(a.id,0,0,true))),-.45+i*.09,.17);
const planets=assets.filter(a=>a.kind==='planet'&&a.quantity).flatMap(a=>Array.from({length:a.quantity},()=>piece(a.id,0,0,true)));stack(shuffle(planets),-.16,.17);
let n=0;for(const a of assets.filter(a=>a.quantity&&a.kind==='counter'&&!used.has(a.id))){stack(Array.from({length:a.quantity},()=>piece(a.id)),-.475+(n%10)*.025,.28+Math.floor(n/10)*.026);n++;}
for(let i=0;i<5;i++)roots.push({src:'pieces/die.gltf',size:[.016,.016,.016],position:[round(-.19+i*.028),null,.25],rotation:[Math.PI/2,0,Math.PI/2],fixed:false,children:[]});
// Functional private play area, preserved when resetting the setup.
roots.push({tags:{'private-play-area':true},size:[.4,.004,.4],position:[.25,null,.196],rotation:[0,0,0],fixed:true,children:[]});
for(const a of assets.filter(a=>a.quantity))if(used.get(a.id)!==a.quantity+(a.id==='reference'?3:0))throw Error(`Quantity mismatch ${a.id}: ${used.get(a.id)} / ${a.quantity}`);
// Centre the compact layout on the 1 × 1 m table, keeping millimetre positions.
for(const p of roots){p.position[0]=round(p.position[0]);p.position[2]=round(p.position[2]+.054);}
game.title='Nova';game.surfaceSize=[1,1];game.children=roots;
await fs.writeFile(root+'sources/game.json',JSON.stringify(game,null,2)+'\n');
console.log('Staged four player kits, shuffled decks and planets; hands await trait choices.');
