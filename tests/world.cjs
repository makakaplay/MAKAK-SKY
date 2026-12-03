const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('game.js','utf8');
const between=(a,b)=>{let x=src.indexOf(a),y=src.indexOf(b,x);assert(x>=0&&y>x);return src.slice(x,y);};
const geometry=between('const add=','let seed=');
const world=between('let seed=','// Original light aircraft mesh');
const harness=`
let uploads=[];const gl={ARRAY_BUFFER:1,STATIC_DRAW:2,createBuffer(){return {};},bindBuffer(){},bufferData(t,data){if(!data.length||data.length%27||!data.every(Number.isFinite))throw Error('invalid world buffer');uploads.push(data.length/9);}};const aircraft=()=>({scale:1});
`;
const check=`
if(ocean.count<1000||terrain.count<10000||world.count<10000||treeCount<400)throw Error('missing world details');
if(terrain.count>550000||world.count>550000)throw Error('world exceeds vertex budget');
for(const a of airports)for(let x of [-18,0,18,69,111])for(let z of [-750,-500,0,400,625,750]){let [xx,zz]=global(a,x,z);if(Math.abs(terrainY(xx,zz))>.001)throw Error('airfield not flat: '+a.id);if(Math.abs(local(a,xx,zz)[0]-x)>1e-8)throw Error('coordinate transform');}
for(const i of islands)for(let x=-1.05;x<=1.05;x+=.07)for(let z=-1.05;z<=1.05;z+=.07){let xx=i.x+x*i.rx,zz=i.z+z*i.rz,h=terrainY(xx,zz);if(!Number.isFinite(h)||h<-8.01||h>950)throw Error('terrain out of bounds');}
console.log('World geometry',JSON.stringify({ocean:ocean.count/3,terrain:terrain.count/3,scenery:world.count/3,trees:treeCount,colliders:airportBuildings.length}));
`;
vm.runInNewContext(harness+geometry+world+check,{console});
