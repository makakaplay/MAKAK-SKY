const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('game.js','utf8');
const between=(a,b)=>{let x=src.indexOf(a),y=src.indexOf(b,x);assert(x>=0&&y>x);return src.slice(x,y);};
const geometry=between('const add=','let seed=');
const transforms=between('function translation(', '// Cockpit panel');
const fleet=between('const fleet={','let selectedAircraft=');
const scale=between('function scaling(', 'function rotationY(');
const models=between('function rotationY(', 'function showAircraft(');
const harness=`
let uploads=[],calls=0,propAngle=.7,flightClock=1;
const gl={ARRAY_BUFFER:1,STATIC_DRAW:2,FLOAT:3,TRIANGLES:4,createBuffer(){return {};},bindBuffer(){},bufferData(t,data){if(!data.length||data.length%27||!data.every(Number.isFinite))throw Error('invalid triangle buffer');uploads.push(data.length/9);},enableVertexAttribArray(){},vertexAttribPointer(){},uniformMatrix4fv(a,b,m){if(m.length!==16||!m.every(Number.isFinite))throw Error('invalid matrix');},drawArrays(t,start,count){if(count<=0||count%3)throw Error('invalid draw');calls++;},uniform1f(){}};
const loc={};
`;
const check=`
const results=[];for(const [key,f] of Object.entries(fleetModels)){
 if(f.mesh.count<1000||f.flaps.length!==2||f.ailerons.length!==2||f.elevators.length!==2||f.gears.length!==3||f.rotors.length!==fleet[key].engines)throw Error('incomplete '+key);
 for(let gear of [0,.5,1])for(let sign of [-1,1])drawAircraftDetails(f,identity,{visualControls:[sign,-sign,sign],flaps:30,gear,ground:true,wheelAngle:1.5});
 results.push({key,triangles:f.mesh.count/3,rotors:f.rotors.length});
}console.log('Aircraft geometry:',JSON.stringify(results),'buffers:',uploads.length,'draws:',calls);
`;
vm.runInNewContext(harness+geometry+transforms+fleet+scale+models+check,{console});
