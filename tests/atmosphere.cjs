const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('game.js','utf8');
const between=(a,b)=>{let x=src.indexOf(a),y=src.indexOf(b,x);assert(x>=0&&y>x);return src.slice(x,y);};
const geometry=between('const add=','const identity=');
const core=between('function atmosphereBasis(', 'function drawAtmosphere(');
const profiles=between('const weatherProfiles=', 'let cloudDrift=');
const check='let results=[];for(const [key,w] of Object.entries(weatherProfiles)){for(let hour=0;hour<24;hour+=.25){const c=atmosphereColors(hour,w,0);if(![...c.sky,...c.horizon,...c.sun,...c.moon,c.day,c.fog].every(Number.isFinite)||c.day<0||c.day>1||c.sky.some(v=>v<0||v>1))throw Error("invalid sky "+key);if(Math.abs(Math.hypot(...c.sun)-1)>1e-8)throw Error("sun direction");}const noon=atmosphereColors(12,w),night=atmosphereColors(0,w),dawn=atmosphereColors(6,w);if(noon.day<=night.day||dawn.warmth<.8)throw Error("daylight");results.push({key,noon:noon.day,night:night.day,fog:noon.fog});}for(let a of [.46,1,1.77,2.2]){let b=atmosphereBasis([0,5,0],[1,6,-5],[0,1,0],70*rad,a);if(Math.abs(dot(b.forward,b.right))>1e-8||Math.abs(dot(b.forward,b.vertical))>1e-8||b.lens.some(x=>x<=0))throw Error("camera basis");}console.log("Atmosphere",JSON.stringify(results));';
vm.runInNewContext(geometry+core+profiles+check,{console});
assert(src.includes('gl.depthMask(false)')&&src.includes('gl.depthMask(true)')&&src.includes('gl.useProgram(prog)'));
