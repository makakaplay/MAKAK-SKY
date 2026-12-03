'use strict';
(() => {
const $=id=>document.getElementById(id), canvas=$('scene');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){$('dialogTitle').textContent='WebGL недоступен';$('dialogText').textContent='Открой игру в браузере с аппаратным ускорением.';$('start').disabled=true;$('homeMenu').classList.add('hidden');return;}
// Separate procedural materials for land and water, entirely offline.
const precision=gl.getShaderPrecisionFormat&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision>0?'highp':'mediump';
const vs=`attribute vec3 aPos,aNormal,aColor;uniform mat4 uVP,uModel;varying mediump vec3 vColor;varying ${precision} vec3 vWorld;varying mediump vec3 vNormal;void main(){vec4 p=uModel*vec4(aPos,1.);vWorld=p.xyz*.001;vNormal=mat3(uModel)*aNormal;vColor=aColor;gl_Position=uVP*p;}`;
const fs=`precision ${precision} float;varying mediump vec3 vColor,vNormal;varying ${precision} vec3 vWorld;uniform vec3 uEye,uFog,uSun,uLight;uniform float uFogDist,uDay,uEmit,uSurface,uTime,uDetail,uGroundFog;
void main(){
 vec3 n=normalize(vNormal);float dist=length(vWorld-uEye),detail=1.-smoothstep(.2,3.8,dist);
 vec3 base=vColor;
 if(uSurface>.5&&uSurface<1.5){
   vec2 p=vWorld.xz;
   float broad=sin(p.x*33.+sin(p.y*19.))*cos(p.y*27.+cos(p.x*17.));
   float grain=sin(p.x*630.+sin(p.y*220.))*cos(p.y*540.+sin(p.x*270.));
   base*=1.+broad*.10+grain*.045*detail*uDetail;
 }
 if(uSurface>1.5){
   vec2 p=vWorld.xz;float t=uTime;
   float a=sin(dot(p,vec2(48.,27.))+t*.72),b=sin(dot(p,vec2(-31.,69.))-t*.52);
   float rip=sin(dot(p,vec2(240.,-137.))+t*1.1)*cos(dot(p,vec2(91.,178.))-t*.9);
   n=normalize(vec3(a*.075+detail*rip*.03*uDetail,1.,b*.07));
   vec3 eyeDir=normalize(uEye-vWorld);
   float fres=pow(1.-clamp(dot(n,eyeDir),0.,1.),3.);
   float glint=pow(max(0.,dot(n,normalize(uSun+eyeDir))),44.)*uDay;
   base=mix(base, uFog*.75+vec3(.035,.065,.09),fres*.48);
   base+=vec3(.065,.10,.12)*(a+b)*.23+vec3(.90,.77,.53)*glint*.65;
   float shallow=smoothstep(.35,.68,vColor.g);
   base+=vec3(.13,.15,.13)*shallow*max(0.,a+b-1.10)*detail;
 }
 float lit=.39+.61*max(0.,dot(n,uSun));vec3 col=base*(.13+uDay*lit)*uLight;
 col=mix(col,base,uEmit);float fog=smoothstep(uFogDist*.12,uFogDist,dist);float mist=uGroundFog*(1.-exp(-dist*1.35))*exp(-max(0.,vWorld.y)*2.1)*exp(-max(0.,uEye.y)*.65);fog=1.-(1.-fog)*(1.-clamp(mist,0.,.9));gl_FragColor=vec4(clamp(mix(col,uFog,fog),0.,1.),1.);
}`;
function shader(t,s){let x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x;}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
const loc={};for(const n of ['aPos','aNormal','aColor'])loc[n]=gl.getAttribLocation(prog,n);for(const n of ['uVP','uModel','uEye','uFog','uSun','uLight','uFogDist','uDay','uEmit','uSurface','uTime','uDetail','uGroundFog'])loc[n]=gl.getUniformLocation(prog,n);
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),mix=(a,b,t)=>a+(b-a)*t,rad=Math.PI/180;
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function matrix(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function perspective(fov,a,n,f){let s=1/Math.tan(fov/2);return new Float32Array([s/a,0,0,0,0,s,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);}
function view(eye,target,up){let z=unit(sub(eye,target)),x=unit(cross(up,z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
const rgb=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
let verts=[];function tri(a,b,c,col){let n=unit(cross(sub(b,a),sub(c,a)));for(const p of [a,b,c])verts.push(...p,...n,...col);}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col);}
function flat(x,z,w,d,y,col){quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],col);}
function box(x,y,z,w,h,d,col){let a=[x-w/2,y-h/2,z-d/2],b=[x+w/2,y-h/2,z-d/2],c=[x+w/2,y-h/2,z+d/2],e=[x-w/2,y-h/2,z+d/2],A=add(a,[0,h,0]),B=add(b,[0,h,0]),C=add(c,[0,h,0]),E=add(e,[0,h,0]);quad(A,E,C,B,col);quad(a,b,c,e,col);quad(a,A,B,b,col);quad(b,B,C,c,col);quad(c,C,E,e,col);quad(e,E,A,a,col);}
function ringZ(z,rx,ry,cy=0,n=12){return Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n)*rx,cy+Math.sin(i*2*Math.PI/n)*ry,z]);}
function tube(rings,col){for(let j=0;j<rings.length-1;j++){let a=rings[j],b=rings[j+1];for(let i=0;i<a.length;i++){let k=(i+1)%a.length;quad(a[i],a[k],b[k],b[i],col);}}}
function prism(poly,y0,y1,col){const a=poly.map(p=>[p[0],y0,p[1]]),b=poly.map(p=>[p[0],y1,p[1]]);for(let i=1;i<poly.length-1;i++){tri(b[0],b[i+1],b[i],col);tri(a[0],a[i],a[i+1],col);}for(let i=0;i<a.length;i++){let j=(i+1)%a.length;quad(a[i],b[i],b[j],a[j],col);}}
function upload(){let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);let mesh={buf,count:verts.length/9};verts=[];return mesh;}
function draw(mesh,m=identity){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buf);for(const [i,n] of ['aPos','aNormal','aColor'].entries()){gl.enableVertexAttribArray(loc[n]);gl.vertexAttribPointer(loc[n],3,gl.FLOAT,false,36,i*12);}gl.uniformMatrix4fv(loc.uModel,false,m);gl.drawArrays(gl.TRIANGLES,0,mesh.count);}
let seed=781;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
// World Update: four islands, three airfields, consistent terrain sampling.
const airports=[
 {id:'central',name:'Центральный',short:'CTR',x:0,z:0,angle:0,scale:1,rwy:'18/36'},
 {id:'east',name:'Восточный',short:'EST',x:6500,z:-2300,angle:Math.PI/2,scale:.82,rwy:'09/27'},
 {id:'north',name:'Северный',short:'NTH',x:-3100,z:-6900,angle:0,scale:.72,rwy:'18/36'}];
const islands=[{x:0,z:0,rx:2100,rz:2400,airport:airports[0],name:'Зелёный',mount:320},{x:6500,z:-2300,rx:1980,rz:2200,airport:airports[1],name:'Солнечный',mount:270},{x:-3100,z:-6900,rx:1750,rz:1950,airport:airports[2],name:'Северный',mount:510},{x:9400,z:-2300,rx:880,rz:1040,airport:null,name:'Маяк',mount:95}];
function local(a,x,z){let dx=x-a.x,dz=z-a.z,c=Math.cos(a.angle),q=Math.sin(a.angle);return [(dx*c+dz*q)/a.scale,(-dx*q+dz*c)/a.scale];}
function global(a,x,z){let c=Math.cos(a.angle),q=Math.sin(a.angle);return [a.x+a.scale*(x*c-z*q),a.z+a.scale*(x*q+z*c)];}
function landRadius(a){return 1+.08*Math.sin(a*3)+.05*Math.cos(a*7)+.018*Math.sin(a*13)+.009*Math.cos(a*21);}
function islandEdge(i,x,z){let u=(x-i.x)/i.rx,v=(z-i.z)/i.rz;return Math.hypot(u,v)/landRadius(Math.atan2(v,u));}
function edge(x,z){return Math.min(...islands.map(i=>islandEdge(i,x,z)));}
function height(x,z){let h=-8;for(const i of islands){let e=islandEdge(i,x,z);if(e>1)continue;let u=(x-i.x)/i.rx,v=(z-i.z)/i.rz,coast=clamp((1-e)*10,0,1);let m=i.mount*(Math.exp(-((u-.56)**2/.095+(v+.35)**2/.14))+.76*Math.exp(-((u+.58)**2/.09+(v-.28)**2/.13))+.48*Math.exp(-((u+.47)**2/.10+(v+.56)**2/.05)));let clear=i.airport?clamp((Math.abs(local(i.airport,x,z)[0])-205)/350,0,1):1;let ridges=(Math.sin(u*23+Math.cos(v*9))*Math.cos(v*19)+.42*Math.sin(u*49+v*22))*Math.min(23,m*.075);let y=coast*clear*Math.max(0,m+15+9*Math.sin((x-i.x)/135)*Math.cos((z-i.z)/190)+ridges*clear);h=Math.max(h,y);}return h;}
const cell=50;function terrainY(x,z){let x0=Math.floor(x/cell)*cell,z0=Math.floor(z/cell)*cell,tx=(x-x0)/cell,tz=(z-z0)/cell;let a=height(x0,z0),b=height(x0,z0+cell),c=height(x0+cell,z0+cell),d=height(x0+cell,z0);return tx<=tz?a+(b-a)*tz+(c-b)*tx:a+(d-a)*tx+(c-d)*tz;}
// Ocean has its own material. Coastal rings interpolate shallow turquoise into deep water.
const deepWater=rgb('245a79'),shelfWater=rgb('3897a1'),coastWater=rgb('73c7b9');
flat(0,0,33000,33000,-3,deepWater);
function coloredTri(a,b,c,ca,cb,cc,na,nb,nc){for(const [p,n,col] of [[a,na,ca],[b,nb,cb],[c,nc,cc]])verts.push(...p,...n,...col);}
for(const island of islands){const segments=144,levels=[.89,.99,1.065,1.17],colors=[coastWater,coastWater,shelfWater,deepWater];const point=(k,r)=>{let t=k*Math.PI*2/segments,e=landRadius(t)*r;return [island.x+Math.cos(t)*island.rx*e,-2.97,island.z+Math.sin(t)*island.rz*e];};for(let k=0;k<segments;k++)for(let j=0;j<levels.length-1;j++){let a=point(k,levels[j]),b=point(k+1,levels[j]),c=point(k+1,levels[j+1]),d=point(k,levels[j+1]),n=[0,1,0];coloredTri(a,b,c,colors[j],colors[j],colors[j+1],n,n,n);coloredTri(a,c,d,colors[j],colors[j+1],colors[j+1],n,n,n);}}
const ocean=upload();
const terrainCells=new Set(),terrainNodes=new Map();
const sand=rgb('d8c29a'),grass=rgb('68945a'),dryGrass=rgb('9aa66b'),forestSoil=rgb('3d6947'),stone=rgb('777d7a'),snowStone=rgb('d9e3e1');
const blendColor=(a,b,t)=>a.map((v,k)=>mix(v,b[k],clamp(t,0,1)));
function terrainNode(x,z){const key=x+','+z;if(terrainNodes.has(key))return terrainNodes.get(key);let h=height(x,z),dx=(height(x+cell,z)-height(x-cell,z))/(2*cell),dz=(height(x,z+cell)-height(x,z-cell))/(2*cell),normal=unit([-dx,1,-dz]),island=islands.reduce((a,b)=>islandEdge(a,x,z)<islandEdge(b,x,z)?a:b),e=islandEdge(island,x,z),noise=.5+.5*Math.sin(x*.006+Math.cos(z*.004))*Math.cos(z*.0067+Math.sin(x*.0035)),slope=clamp(Math.hypot(dx,dz)*1.3,0,1);
 let col=blendColor(island.name==='Солнечный'?dryGrass:grass,forestSoil,noise*.72);col=blendColor(col,stone,clamp((h-125)/190+slope*.78-.20,0,.92));if(island.name==='Северный')col=blendColor(col,snowStone,clamp((h-300)/150,0,1)*(1-slope*.4));col=blendColor(col,sand,clamp((e-.89)/.095,0,1));let result={p:[x,h,z],col,normal};terrainNodes.set(key,result);return result;}
for(const i of islands){let x0=Math.floor((i.x-i.rx*1.19)/cell)*cell,x1=i.x+i.rx*1.19,z0=Math.floor((i.z-i.rz*1.19)/cell)*cell,z1=i.z+i.rz*1.19;for(let x=x0;x<x1;x+=cell)for(let z=z0;z<z1;z+=cell){let key=x+','+z;if(terrainCells.has(key))continue;terrainCells.add(key);let a=terrainNode(x,z),b=terrainNode(x,z+cell),c=terrainNode(x+cell,z+cell),d=terrainNode(x+cell,z);if(Math.max(a.p[1],b.p[1],c.p[1],d.p[1])<-4)continue;coloredTri(a.p,b.p,c.p,a.col,b.col,c.col,a.normal,b.normal,c.normal);coloredTri(a.p,c.p,d.p,a.col,c.col,d.col,a.normal,c.normal,d.normal);}}
const terrain=upload();terrainCells.clear();terrainNodes.clear();
// Airfield: RWY 18/36, parallel taxiway, links, apron and original terminals.
const airportBuildings=[];
const inRect=(x,z,cx,cz,w,d)=>Math.abs(x-cx)<=w/2&&Math.abs(z-cz)<=d/2;
function closestAirport(x,z){return airports.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<=Math.hypot(x-b.x,z-b.z)?a:b);}
function localSurface(x,z){if(inRect(x,z,0,0,44,1540))return 'runway';if(inRect(x,z,69,0,14,1460)||[-690,0,460,690].some(k=>inRect(x,z,39,k,78,14)))return 'taxi';if(inRect(x,z,111,450,96,178))return 'apron';return 'grass';}
function surface(x,z){let a=closestAirport(x,z);return localSurface(...local(a,x,z));}
function floorAt(x,z){return Math.max(-3,terrainY(x,z))+(surface(x,z)==='grass'?0:.16)+1.63*aircraft().scale;}
function airportMesh(air){let start=verts.length;
flat(0,0,44,1540,.12,rgb('353d47'));flat(0,0,38,1515,.15,rgb('454e57'));
for(let z=-700;z<=700;z+=52)flat(0,z,1.3,25,.19,rgb('f4f2dc'));
for(let x of [-18,18])flat(x,0,.65,1500,.2,rgb('e4e6dd'));
const segs=[[0,-1,1.8,.34],[-.9,-.5,.34,1],[.9,-.5,.34,1],[0,0,1.8,.34],[-.9,.5,.34,1],[.9,.5,.34,1],[0,1,1.8,.34]], digits={'1':[2,5],'3':[0,2,3,5,6],'6':[0,1,3,4,5,6],'8':[0,1,2,3,4,5,6],'0':[0,1,2,4,5,6],'9':[0,1,2,3,5,6],'2':[0,2,3,4,6],'7':[0,2,5]};
function numeral(n,x,z,dir){for(let j of digits[n]){let [a,b,w,d]=segs[j];flat(x+dir*a*2.7,z+dir*b*5.5,w*2.7,d*5.5,.24,rgb('efeee1'));}}
for(let dir of [-1,1]){for(let x=-15;x<=15;x+=3)flat(x,dir*739,1.7,18,.21,rgb('efeee1'));let label=air.angle===0?(dir===1?'36':'18'):(dir===1?'09':'27');numeral(label[0],-dir*4.2,dir*705,dir);numeral(label[1],dir*4.2,dir*705,dir);for(let x of [-12,12])flat(x,dir*585,3.8,25,.22,rgb('eae9d9'));for(let x of [-24,24])for(let z=25;z<=750;z+=65)box(x,.35,dir*z,.42,.48,.42,rgb('e4f2ff'));for(let z of [790,820,850,880]){box(-6,.48,dir*z,.45,.8,.45,rgb('f7cd76'));box(6,.48,dir*z,.45,.8,.45,rgb('f7cd76'));}for(let i=0;i<4;i++){box(-30-i*2.1,.6,dir*620,.9,1.0,.8,rgb('f6d5aa'));}}
flat(69,0,14,1460,.14,rgb('606b72'));flat(69,0,.35,1460,.2,rgb('f1c84f'));
for(let z of [-690,0,460,690]){flat(39,z,78,14,.145,rgb('606b72'));flat(46,z,46,.35,.21,rgb('f1c84f'));flat(25,z,.55,13,.22,rgb('f1c84f'));flat(28,z,.55,13,.22,rgb('f1c84f'));}
for(let z=-720;z<=720;z+=36)for(let x of [61,77])box(x,.28,z,.3,.36,.3,rgb('457dce'));
flat(111,450,96,178,.15,rgb('8b9292'));for(let z of [400,445,490]){flat(110,z,62,.45,.22,rgb('f1c84f'));flat(121,z,.45,25,.22,rgb('f1c84f'));flat(125,z-12,9,.5,.22,rgb('f1c84f'));flat(125,z+12,9,.5,.22,rgb('f1c84f'));}
// Airport 1.7: three architectural identities, real markings and protected service areas.
const terminalStyle=air.id==='central'?'terminal':air.id==='east'?'regional':'cargo';
const wall=rgb(terminalStyle==='terminal'?'c9d2d7':terminalStyle==='regional'?'e0d1b3':'a4b7be'),roof=rgb(terminalStyle==='regional'?'687f85':'536879'),window=rgb('385c71'),trim=rgb('d8e1e2'),yellow=rgb('e9bc45');
function building(x,z,w,d,h,col){box(x,h/2,z,w,h,d,col);airportBuildings.push({air,x,z,w,d,h:h+0.5});}
function hangar(x,z,w,d,h){building(x,z,w,d,h,wall);box(x,h+.5,z,w+1,1,d+1,roof);box(x-w/2-.06,h*.42,z,.18,h*.74,d*.78,rgb('647783'));for(let k=-2;k<=2;k++)box(x-w/2-.18,h*.42,z+k*d*.13,.09,h*.74,.10,trim);for(let k=-1;k<=1;k++)box(x+w/2+.04,h*.65,z+k*d*.24,.12,1.8,3.8,window);}
if(terminalStyle==='terminal'){
 building(180,447,32,102,13,wall);box(180,13.55,447,34,1.1,104,roof);
 box(163.8,6.8,447,.24,7.3,96,window);for(let z=402;z<=492;z+=6)box(163.55,6.8,z,.36,7.6,.15,trim);for(let y of [4,8.5])box(163.45,y,447,.35,.15,97,trim);
 // Landside entrances and roof equipment, no protrusion into the apron.
 for(let z of [415,447,479]){box(164.3,3.1,z,1.4,.30,9,roof);box(164.1,1.45,z,.17,2.7,3.4,window);}
 for(let z of [420,474])box(182,14.4,z,8,1.6,6,rgb('889ba6'));
 airportBuildings[airportBuildings.length-1].h=15.3;
 hangar(180,527,30,31,9.5);
}else if(terminalStyle==='regional'){
 building(180,416,30,53,9,wall);box(180,9.55,416,32,1.1,55,roof);box(164.85,4.6,416,.18,4.2,46,window);for(let z=395;z<=437;z+=5)box(164.65,4.6,z,.26,4.3,.14,trim);
 hangar(180,474,30,39,11);hangar(180,523,30,35,10);
}else{
 hangar(180,404,32,35,12);hangar(180,450,32,41,13);hangar(180,501,32,42,12);
}
// Tower with observation deck, facade mullions and antenna.
building(144,565,6,6,22,rgb('d3d9d5'));box(144,23,565,12,5,12,window);for(let k=-1;k<=1;k++){box(137.9,23,565+k*3.1,.14,4.7,.14,trim);box(144+k*3.1,23,558.9,.14,4.7,.14,trim);}box(144,26,565,13,1,13,roof);box(144,29,565,.4,6,.4,trim);airportBuildings.push({air,x:144,z:565,w:13,d:13,h:32});
// Service road is visual-only outside protected movement areas.
flat(199,450,7,190,.10,rgb('737d82'));for(let z=365;z<=535;z+=16)flat(199,z,.13,7,.13,trim);
// Apron expansion is purely decorative: existing stand geometry and physics stay intact.
for(let z=366;z<=534;z+=14)flat(111,z,94,.10,.176,rgb('727b80'));
for(let x=69;x<=157;x+=11)flat(x,450,.10,175,.177,rgb('727b80'));
for(let [z,n] of [[400,'1'],[445,'2'],[490,'3']]){flat(151,z,10,.26,.24,yellow);flat(146,z, .26,12,.24,yellow);numeral(n,144,z+7,1);}
for(let z of [-690,0,460,690]){
 // Four hold-short lines: two solid, two dashed, across connector without obstacles.
 for(let x of [27,28.2])flat(x,z,.25,13,.235,yellow);
 for(let x of [29.4,30.6])for(let q=-5.5;q<=5.5;q+=2.2)flat(x,z+q,.25,1.1,.235,yellow);
 box(53,.8,z+10,3.5,1.3,.5,rgb('273747'));box(53,1.1,z+9.7,2.7,.45,.12,yellow);
}
for(let z of [-650,650]){for(let x of [-14,14]){flat(x,z,3.2,18,.235,trim);flat(x+Math.sign(x)*4.3,z+18,1.8,12,.235,trim);}}
// Rubber traces and drainage joints: subtle, static, no extra collision surface.
for(let dir of [-1,1])for(let k=0;k<22;k++){let z=dir*(440+k*7);for(let x of [-2.7,2.7])flat(x,z,.28+(k%3)*.10,5.6,.181,rgb(k%2?'3b444c':'3e474f'));}
for(let z of [-730,730])for(let x of [-31,31])box(x,.32,z,.55,.42,.55,rgb('ecf4f4'));
// Windsock mast. Sock itself is animated independently below.
box(-37,4,575,.3,8,.3,trim);
// Floodlight posts and apron perimeter. Beyond the painted stands.
for(let z of [370,535]){box(158,5.5,z,.35,11,.35,rgb('8697a1'));box(158,11.1,z,2.5,.4,.65,trim);airportBuildings.push({air,x:158,z,w:.6,d:.6,h:11.4});}
// Rotate and scale the entire airfield around its own origin (vertical scale unchanged).
for(let k=start;k<verts.length;k+=9){let [x,z]=global(air,verts[k],verts[k+2]);verts[k]=x;verts[k+2]=z;let nx=verts[k+3],nz=verts[k+5],c=Math.cos(air.angle),q=Math.sin(air.angle);let n=unit([ (nx*c-nz*q)/air.scale,verts[k+4],(nx*q+nz*c)/air.scale]);verts[k+3]=n[0];verts[k+4]=n[1];verts[k+5]=n[2];}
}
for(const air of airports)airportMesh(air);
function landmark(x,z,w,d,h,col){let y=Math.max(-3,terrainY(x,z));box(x,y+h/2,z,w,h,d,col);airportBuildings.push({x,z,w,d,h:y+h});return y;}
// Settlements: actual terrain-following street ribbons, detailed roofs and windows.
const towns=[{x:-530,z:-750,n:5,high:false},{x:7200,z:-2980,n:6,high:true},{x:-3800,z:-7600,n:4,high:false},{x:9400,z:-2100,n:3,high:false}];
const townRoad=rgb('646d71'),roadShoulder=rgb('b5b4a1');
function safeScenery(x,z){let a=closestAirport(x,z);return edge(x,z)<.94&&surface(x,z)==='grass'&&Math.abs(local(a,x,z)[0])>240;}
function roadStrip(x,z,axis,length,width,col,offset=.20){let step=13;for(let k=-length/2;k<length/2;k+=step){let end=Math.min(k+step,length/2),p=(u,v)=>{let xx=x+(axis?u:v),zz=z+(axis?v:u);return [xx,terrainY(xx,zz)+offset,zz];},a=p(k,-width/2),b=p(end,-width/2),c=p(end,width/2),d=p(k,width/2);if(![a,b,c,d].every(v=>safeScenery(v[0],v[2])))continue;if(axis)quad(a,d,c,b,col);else quad(a,b,c,d,col);}}
function pitchedRoof(x,y,z,w,d,rise,col){let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],p=[x,y+rise,z-d/2],q=[x,y+rise,z+d/2];quad(a,e,q,p,col);quad(p,q,c,b,mul(col,.89));tri(a,p,b,mul(col,.78));tri(e,c,q,mul(col,.78));}
for(const t of towns){
 for(let k=0;k<=t.n;k++){let off=(k-t.n/2)*54;roadStrip(t.x+off,t.z,0,t.n*54,11,roadShoulder,.19);roadStrip(t.x+off,t.z,0,t.n*54,8.2,townRoad,.27);roadStrip(t.x,t.z+off,1,t.n*54,11,roadShoulder,.20);roadStrip(t.x,t.z+off,1,t.n*54,8.2,townRoad,.28);}
 for(let row=0;row<t.n;row++)for(let col=0;col<t.n;col++){let x=t.x+(col-(t.n-1)/2)*54,z=t.z+(row-(t.n-1)/2)*54;if(!safeScenery(x,z)||edge(x,z)>.88)continue;
 let h=t.high?14+rnd()*40:5+rnd()*10,w=16+rnd()*10,d=17+rnd()*10,wall=t.high?blendColor(rgb('b8c5cb'),rgb('8495a5'),rnd()):blendColor(rgb('e5d6b7'),rgb('c5b7a3'),rnd()),y=landmark(x,z,w,d,h,wall);
 if(t.high){box(x,y+h+.6,z,w+1,1.2,d+1,rgb('647888'));box(x+w*.16,y+h+1.6,z,w*.28,2,d*.3,rgb('687a83'));airportBuildings[airportBuildings.length-1].h=y+h+2.6;for(let k=4;k<h-1;k+=4.5)for(let q=-1;q<=1;q++){box(x+q*w*.25,y+k,z-d/2-.06,w*.16,1.4,.15,rgb('39596d'));box(x-w/2-.07,y+k,z+q*d*.25,.15,1.4,d*.16,rgb('456478'));}}
 else{let rise=2.7+rnd()*2.2,roof=blendColor(rgb('a65f49'),rgb('63717a'),rnd()*.85);pitchedRoof(x,y+h,z,w+1,d+1,rise,roof);airportBuildings[airportBuildings.length-1].h=y+h+rise;box(x+w*.24,y+h+rise*.55,z+d*.14,1.1,2.4,1.1,rgb('8b8076'));for(let q of [-1,1]){box(x+q*w*.28,y+h*.63,z-d/2-.08,w*.18,h*.21,.18,rgb('5b7581'));box(x-w/2-.08,y+h*.63,z+q*d*.28,.18,h*.21,d*.18,rgb('5b7581'));}box(x,y+1.2,z-d/2-.09,2.1,2.4,.18,rgb('766653'));}
 }
}
// More varied woodland. Mesh complexity remains bounded for mobile WebGL.
function foliageCone(x,y,z,r,h,col,n=7){let top=[x,y+h,z];for(let k=0;k<n;k++){let a=k*Math.PI*2/n,b=(k+1)*Math.PI*2/n;tri([x+Math.cos(b)*r,y,z+Math.sin(b)*r],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],top,col);}}
function foliageRound(x,y,z,r,h,col){let top=[x,y+h,z],bottom=[x,y-h*.45,z];for(let k=0;k<8;k++){let a=k*Math.PI/4,b=(k+1)*Math.PI/4,p=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],q=[x+Math.cos(b)*r,y,z+Math.sin(b)*r];tri(q,p,top,col);tri(p,q,bottom,mul(col,.78));}}
let treeCount=0;
for(const i of islands)for(let j=0;j<620;j++){let x=i.x+(rnd()-.5)*i.rx*2,z=i.z+(rnd()-.5)*i.rz*2,e=islandEdge(i,x,z),h0=terrainY(x,z);if(e>.9||i.airport&&Math.abs(local(i.airport,x,z)[0])<245||h0>310||towns.some(t=>Math.abs(t.x-x)<t.n*30+15&&Math.abs(t.z-z)<t.n*30+15))continue;
 let cluster=.5+.5*Math.sin((x-i.x)/180)*Math.cos((z-i.z)/220);if(rnd()>.48+cluster*.48)continue;
 let h=8+rnd()*13,r=2.7+rnd()*3.2,col=mul(rgb(i.name==='Солнечный'?'567c43':'35654b'),.76+rnd()*.40);box(x,h0+h*.22,z,.65,h*.44,.65,rgb('6e6051'));if(i.name==='Северный'||rnd()<.63){foliageCone(x,h0+h*.28,z,r,h*.61,col);foliageCone(x,h0+h*.51,z,r*.72,h*.49,mul(col,1.07));}else{foliageRound(x,h0+h*.67,z,r,h*.34,col);foliageRound(x+r*.36,h0+h*.58,z-r*.18,r*.68,h*.25,mul(col,1.12));}treeCount++;
}
// Bridge to Lighthouse island; collision geometry follows the deck and piers.
const bridge={x:8500,z:-2300,w:1100,d:15,h:13};box(bridge.x,12,bridge.z,bridge.w,2,bridge.d,rgb('65737c'));airportBuildings.push(bridge);
for(let x=8050;x<=9000;x+=135){box(x,4,bridge.z,6,16,9,rgb('b1b8b6'));airportBuildings.push({x,z:bridge.z,w:6,d:9,h:12});}for(let z of [-2308,-2292])box(8500,13.8,z,1100,1.4,.5,rgb('d8d9cb'));for(let x=8000;x<=9000;x+=45)flat(x,-2300,20,.45,13.05,rgb('e6d9a1'));
let ly=landmark(9850,-2550,11,11,32,rgb('e5e4d9'));box(9850,ly+20,-2550,11.3,7,11.3,rgb('b8544b'));box(9850,ly+33,-2550,14,3,14,rgb('e8c66b'));
const world=upload();
// Original light aircraft mesh: fuselage, wings, cabin, empennage, wheels.
const cream=rgb('f2eee1'),teal=rgb('147a8f'),dark=rgb('1e3549'),glass=rgb('487a91');
function translation(x,y,z){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]);}
function rotationX(t){let c=Math.cos(t),s=Math.sin(t);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]);}
// Cockpit panel (local to aircraft, camera is positioned just above the nose).
// Windshield framing and sculpted nose; live avionics are a screen-space panel.
tube([ringZ(-3.9,.35,.36),ringZ(-3.1,.78,.70),ringZ(-1.7,.84,.80)],cream);
box(0,.68,-2.1,1.65,.22,.52,dark);for(let side of [-1,1]){box(side*.96,1.31,-2.4,.065,1.22,.11,dark);box(side*.83,.77,-1.72,.24,.13,1.35,dark);}box(0,1.92,-2.4,1.98,.065,.11,dark);const panel=upload();
// Fleet: all speeds in m/s; simplified independent flight envelopes.
const fleet={
 trainer:{name:'MS-100 Sparrow',type:'Учебный · поршневой',capacity:45,burn:.006,idleBurn:.001,idle:800,rpm:2600,thrust:4.8,drag:.00083,rotate:28,stall:29,max:86,approach:36,cruise:45,land:42,limit:64,pitch:1,roll:1,steer:1,brake:1,scale:1,span:11.5,length:8.4,engines:1},
 twin:{name:'MS-220 Courier',type:'Грузовой · 2 поршневых',capacity:160,burn:.019,idleBurn:.003,idle:700,rpm:2700,thrust:5.7,drag:.00065,rotate:35,stall:36,max:105,approach:43,cruise:58,land:50,limit:77,pitch:.85,roll:.85,steer:.85,brake:1.04,scale:1.3,span:17,length:12,engines:2},
 turbo:{name:'MS-400 Atlas',type:'Транспортный · 2 турбовинтовых',capacity:580,burn:.065,idleBurn:.012,idle:520,rpm:1700,thrust:6.4,drag:.00047,rotate:42,stall:43,max:125,approach:51,cruise:70,land:60,limit:91,pitch:.73,roll:.65,steer:.72,brake:1.13,scale:1.65,span:24,length:17,engines:2},
 jet:{name:'MS-700 Horizon',type:'Региональный · 2 реактивных',capacity:1800,burn:.19,idleBurn:.035,idle:2200,rpm:11500,thrust:7.8,drag:.00036,rotate:50,stall:52,max:148,approach:62,cruise:88,land:72,limit:108,pitch:.65,roll:.58,steer:.65,brake:1.26,scale:2,span:27,length:22,engines:2}
};
let selectedAircraft='trainer';try{let v=localStorage.getItem('skyAircraft');if(Object.prototype.hasOwnProperty.call(fleet,v))selectedAircraft=v;}catch(e){}
const aircraft=()=>fleet[state?.aircraft||selectedAircraft];
function scaling(x,y=x,z=x){return new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]);}
// Aircraft 1.2: lofted airframes, separate hinged surfaces and animated undercarriage.
function rotationY(t){let c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]);}
function rotationZ(t){let c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]);}
function around(p,r){return matrix(translation(...p),matrix(r,translation(-p[0],-p[1],-p[2])));}
function loft(rings,center,col,n=24){tube(rings.map(([z,x,y,h=0])=>ringZ(z,x,y,h,n).map(v=>add(v,center))),col);}
function ellipseWheel(x,y,z,r,w,col){let rings=[-w/2,-w*.36,w*.36,w/2].map((dx,i)=>Array.from({length:20},(_,k)=>{let t=k*Math.PI/10,rr=r*(i===0||i===3?.79:1);return [x+dx,y+rr*Math.cos(t),z+rr*Math.sin(t)];}));tube(rings,col);for(let dx of [-w/2-.002,w/2+.002]){let ring=Array.from({length:20},(_,k)=>[x+dx,y+r*.48*Math.cos(k*Math.PI/10),z+r*.48*Math.sin(k*Math.PI/10)]);for(let k=0;k<20;k++){let p=[x+dx,y,z];if(dx<0)tri(p,ring[k],ring[(k+1)%20],rgb('a1aeb7'));else tri(p,ring[(k+1)%20],ring[k],rgb('a1aeb7'));}}}
function wingStrip(s,xa,xb,shape,front,back,col){
 let stations=[xa,xb].map(x=>{let [y,le,te,t]=shape(x),ch=te-le,z=f=>le+ch*f,th=f=>Math.max(.018,t*Math.sin(Math.PI*f));return [ [s*x,y+th(front),z(front)],[s*x,y+th(back),z(back)],[s*x,y-th(back)*.45,z(back)],[s*x,y-th(front)*.45,z(front)] ];});
 let [a,b]=stations;for(let i=0;i<4;i++){let k=(i+1)%4;if(s>0)quad(a[i],b[i],b[k],a[k],col);else quad(a[k],b[k],b[i],a[i],col);}if(s>0)quad(b[3],b[2],b[1],b[0],col);else quad(b[0],b[1],b[2],b[3],col);
}
function surfacePiece(s,xa,xb,shape,hinge,col){wingStrip(s,xa,xb,shape,hinge+.008,1,col);let [y,le,te]=shape(xa),[yb,leb,teb]=shape(xb),z=le+(te-le)*hinge,zb=leb+(teb-leb)*hinge;return {mesh:upload(),pivot:[s*xa,y,z],slope:Math.atan((zb-z)/(s*(xb-xa)))};}
function hingeMatrix(p,t){return around(p.pivot,matrix(rotationY(-p.slope),matrix(rotationX(t),rotationY(p.slope))));}
function makeAircraft(key){
 const cfg=fleet[key],trainer=key==='trainer',jet=key==='jet',turbo=key==='turbo',len=cfg.length/cfg.scale,half=cfg.span/cfg.scale/2,w=trainer?.86:jet?.99:turbo?.96:.86;
 const body=rgb(trainer?'f4f2e9':jet?'e9eef3':turbo?'d7ded6':'e4e9ef'),accent=rgb(trainer?'16869e':jet?'da8b31':turbo?'526f58':'365fa9'),shade=rgb('b1bdc5'),tire=rgb('242b32'),metal=rgb('98a9b5'),black=rgb('14232f'),window=rgb('3d637d');
 const nose=-len*.5,tail=len*.5,cy=trainer?.02:0;
 loft([[nose,.06,.10],[nose+len*.035,w*.38,w*.42],[nose+len*.10,w*.77,w*.79],[nose+len*.20,w,w*.96],[len*.12,w,w*.98],[len*.25,w*.86,w*.85],[len*.40,w*.43,w*.46],[tail,.055,.09]],[0,cy,0],body,32);
 // Contrasting longitudinal stripe sits on the skin, not on a large box.
 for(let s of [-1,1]){let z0=nose+len*.19,z1=len*.19;quad([s*w*.989,.04,z0],[s*w*.989,.04,z1],[s*w*.984,-.14,z1],[s*w*.984,-.14,z0],accent);
 let count=jet?9:turbo?5:trainer?2:3;for(let k=0;k<count;k++){let z=nose+len*.24+k*(len*.33/Math.max(1,count-1));let wid=trainer?.48:jet?.17:.28;box(s*w*.945,.33,z,.095,.25,wid,window);box(s*w*.955,.43,z,.11,.025,wid,metal);}
 // Cabin door outline and handle.
 let dz=jet?len*.135:len*.035;for(let sign of [-1,1])box(s*w*.985,.02,dz+sign*.29,.025,.66,.025,shade);for(let h of [-.31,.35])box(s*w*.96,h,dz,.026,.025,.58,shade);box(s*w*1.004,.04,dz-.19,.035,.035,.12,black);
 }
 loft([[nose+len*.105,w*.58,.17,.48],[nose+len*.17,w*.78,.25,.58],[nose+len*.25,w*.84,.27,.54]],[0,0,0],window,24);
 box(0,.824,nose+len*.19,.036,.035,len*.12,metal);
 // Tapered wing profiles with distinct flaps and ailerons.
 const root=w*.72,hinge=.73,wy=turbo?.67:trainer?.02:-.10;
 const shape=x=>{let t=clamp((x-root)/(half-root),0,1);return [wy+t*(jet?.36:turbo?.14:.23),mix(-1.35,jet?1.12:-.36,t),mix(1.48,jet?2.02:.68,t),mix(.17,.043,t)];};
 const flaps=[],ailerons=[],elevators=[],gears=[],rotors=[];
 for(let s of [-1,1]){
 let mid=mix(root,half,.64),tip=mix(root,half,.96);
 for(let [aa,bb] of [[root,mix(root,half,.30)],[mix(root,half,.30),mid],[mid,tip],[tip,half]]){wingStrip(s,aa,bb,shape,0,.32,body);wingStrip(s,aa,bb,shape,.32,hinge,body);if(aa>=tip)wingStrip(s,aa,bb,shape,hinge,1,accent);}
 // Engine support, wingtip cap and winglet on Horizon.
 let [ty,tl,tt]=shape(half);box(s*(half-.04),ty,(tl+tt)/2,.12,.11,(tt-tl)*.9,accent);
 if(jet){let x=s*(half-.055);quad([x,ty,tl+.08],[x,ty+.75,tl+.27],[x,ty+.60,tt-.09],[x,ty,tt-.12],accent);quad([x,ty,tt-.12],[x,ty+.60,tt-.09],[x,ty+.75,tl+.27],[x,ty,tl+.08],accent);}
 }
 // Horizontal tail profiles and fixed fin.
 const tailRoot=.16,tailHalf=trainer?2.15:jet?2.65:2.4,tailShape=x=>{let t=clamp((x-tailRoot)/(tailHalf-tailRoot),0,1);return [.33+t*.08,len*.31+t*len*.055,len*.47+t*len*.016,.08*(1-t)+.025];};
 for(let s of [-1,1]){wingStrip(s,tailRoot,tailHalf,tailShape,0,.69,body);}
 let finZ=len*.25,finTop=len*.38,finEnd=len*.47,finH=trainer?1.80:jet?2.55:2.10;
 let f0=[[-.09,.24,finZ],[-.045,finH,finTop],[-.045,finH,finTop+.42],[-.075,.24,finEnd-.31]],f1=f0.map(v=>[-v[0],v[1],v[2]]);quad(...f0,accent);quad(...f1.slice().reverse(),accent);for(let i=0;i<4;i++){let j=(i+1)%4;quad(f0[i],f1[i],f1[j],f0[j],accent);}
 const engines=trainer?[[0,0,nose-.10]]:[-1,1].map(s=>[s*(jet?2.55:turbo?2.22:2.03),jet?-.56:turbo?.48:-.10,jet?-.46:-1.35]);
 for(const [x,y,z] of engines){
 if(trainer){loft([[z-.04,.08,.08],[z+.18,.22,.20],[z+.35,.32,.30]],[x,y,0],accent,24);}
 else {let r=jet?.61:turbo?.49:.43;box(x,y+.28,z+.50,.23,.55,1.04,shade);loft([[z-1.10,r*.91,r*.91],[z-.87,r,r],[z+.36,r*.93,r*.93],[z+.80,r*.55,r*.55]],[x,y,0],body,28);loft([[z-1.11,r*.93,r*.93],[z-1.19,r*.84,r*.84],[z-1.11,r*.71,r*.71],[z-.92,r*.70,r*.70]],[x,y,0],metal,28);
 let rr=r*.71,zz=z-1.095;for(let k=0;k<24;k++){let t=k*Math.PI/12,u=(k+1)*Math.PI/12;tri([x,y,zz+.14],[x+rr*Math.cos(u),y+rr*Math.sin(u),zz],[x+rr*Math.cos(t),y+rr*Math.sin(t),zz],black);}
 loft([[z+.79,r*.55,r*.55],[z+.82,r*.40,r*.40],[z+.60,r*.37,r*.37]],[x,y,0],black,24);}
 }
 let mesh=upload();
 for(let s of [-1,1]){
 let mid=mix(root,half,.64),tip=mix(root,half,.96);
 flaps.push(surfacePiece(s,root+.08,mid-.035,shape,hinge,body));
 ailerons.push(surfacePiece(s,mid+.035,tip-.018,shape,hinge,accent));
 elevators.push(surfacePiece(s,tailRoot+.07,tailHalf-.055,tailShape,.69,body));
 }
 // Rudder is independent of the fixed fin.
 let rz=finEnd-.31,rt=finTop+.42;quad([-.055,.24,rz],[-.04,finH,rt],[-.04,finH,rt+.19],[-.055,.24,finEnd],accent);quad([.055,.24,finEnd],[.04,finH,rt+.19],[.04,finH,rt],[.055,.24,rz],accent);let rudderPart={mesh:upload(),pivot:[0,.24,rz],slope:Math.atan2(rt-rz,finH-.24)};
 // Individual gear positions, circular tyres, metal hubs and rotating wheels.
 const positions=[[0,-.58,nose+len*.22,true],[-(trainer?.80:jet?1.18:1.04),-.49,len*.075,false],[(trainer?.80:jet?1.18:1.04),-.49,len*.075,false]];
 for(const [x,y,z,noseGear] of positions){let r=noseGear?.25:.31,wy=-1.63+r,ww=noseGear?.16:.22;
 box(x,(y+wy)/2,z,.085,y-wy,.085,metal);box(x,(y+wy)/2-.10,z,.12,.31,.12,shade);box(x,wy+.05,z,.23,.14,.12,metal);
 let strut=upload();let offsets=jet&&!noseGear?[-.15,.15]:[0];for(let dx of offsets)ellipseWheel(x+dx,wy,z,r,ww,tire);let wheel=upload();gears.push({strut,wheel,pivot:[x,y,z],center:[x,wy,z],nose:noseGear,radius:r});}
 // Propeller and fan blades are separate meshes, generated per engine.
 for(const [x,y,z] of engines){let j=jet,zz=j?z-1.09:trainer?z-.07:z-1.24,rr=j?.405:turbo?1.54:trainer?1.46:1.22,n=j?15:turbo?5:trainer?2:3;
 for(let k=0;k<n;k++){let t=k*Math.PI*2/n,c=Math.cos(t),q=Math.sin(t),v=(a,b)=>[a*c-b*q,a*q+b*c,0];let blade=[v(rr*.13,-rr*.055),v(rr*.94,-rr*.04),v(rr,rr*.025),v(rr*.27,rr*.095)];quad(...blade,j?metal:black);quad(...blade.slice().reverse(),j?metal:black);if(!j){let tip=[v(rr*.89,-rr*.042),v(rr*.94,-rr*.04),v(rr,rr*.025),v(rr*.89,rr*.04)];quad(...tip,accent);quad(...tip.slice().reverse(),accent);}}
 loft([[-.06,rr*.10,rr*.10],[.01,rr*.16,rr*.16],[.09,rr*.12,rr*.12]],[0,0,0],metal,20);rotors.push({mesh:upload(),pivot:[x,y,zz]});}
 // Position lights remain readable at night. White strobe is separate.
 let [ly,ll,lt]=shape(half);box(-half,ly+.06,(ll+lt)*.5,.16,.13,.22,rgb('ff333c'));box(half,ly+.06,(ll+lt)*.5,.16,.13,.22,rgb('39f698'));box(0,.35,tail-.03,.12,.12,.15,rgb('ffffff'));const lights=upload();
 box(0,finH+.025,finTop+.22,.15,.09,.19,rgb('ffefe4'));const beacon=upload();
 return {mesh,flaps,ailerons,elevators,rudderPart,gears,rotors,lights,beacon};
}
const fleetModels=Object.fromEntries(Object.keys(fleet).map(k=>[k,makeAircraft(k)]));
function drawAircraftDetails(f,m,s,rotorAngle=propAngle,visualTime=flightClock){
 const c=s.visualControls||[0,0,0],pitch=c[0],bank=c[1],yaw=c[2];
 draw(f.mesh,m);for(const q of f.flaps)draw(q.mesh,matrix(m,hingeMatrix(q,s.flaps*rad)));for(let i=0;i<f.ailerons.length;i++){let q=f.ailerons[i];draw(q.mesh,matrix(m,hingeMatrix(q,(i?1:-1)*bank*22*rad)));}for(const q of f.elevators)draw(q.mesh,matrix(m,hingeMatrix(q,-pitch*19*rad)));
 let q=f.rudderPart,axis=rotationX(q.slope);draw(q.mesh,matrix(m,around(q.pivot,matrix(axis,matrix(rotationY(yaw*24*rad),rotationX(-q.slope))))));
 if(s.gear>.015){for(const gear of f.gears){let fold=around(gear.pivot,rotationX((1-s.gear)*88*rad)),gm=matrix(m,fold);draw(gear.strut,gm);let steer=gear.nose&&s.ground?around(gear.center,rotationY(yaw*30*rad)):identity;draw(gear.wheel,matrix(gm,matrix(steer,around(gear.center,rotationX(s.wheelAngle||0)))));}}
 for(const rotor of f.rotors)draw(rotor.mesh,matrix(m,matrix(translation(...rotor.pivot),rotationZ(rotorAngle))));
 gl.uniform1f(loc.uEmit,.9);draw(f.lights,m);if(Math.sin(visualTime*5)>.74)draw(f.beacon,m);gl.uniform1f(loc.uEmit,0);
}
// Ground equipment 1.7: airport-local service routes, no runway/taxiway crossings.
const groundServiceRoutes=[
 {kind:'tug',x:200,z0:360,z1:545,speed:5.2,phase:0},
 {kind:'fuel',x:208,z0:360,z1:545,speed:3.8,phase:.47},
 {kind:'bus',x:204,z0:360,z1:545,speed:4.7,phase:.26}
];
function servicePose(route,time){const range=route.z1-route.z0,cycle=((time*route.speed/(2*range)+route.phase)%1+1)%1,forward=cycle<.5,t=forward?cycle*2:(1-cycle)*2;return {x:route.x,z:mix(route.z0,route.z1,t),heading:forward?Math.PI:0};}
function groundVehicleMesh(kind){
 const body=rgb(kind==='fuel'?'e0d8c6':kind==='bus'?'d9e3e7':'e6ad3e'),glass=rgb('344e60'),rubber=rgb('283139');
 const l=kind==='bus'?8.1:kind==='fuel'?6.8:3.7,w=kind==='tug'?1.85:2.5,h=kind==='bus'?2.9:kind==='fuel'?2.5:1.75;
 box(0,.63,0,w,.54,l,rgb('46535b'));box(0,1.0,-l*.24,w*.95,h*.53,l*.39,body);
 box(0,h*.69,-l*.34,w*.8,.58,.13,glass);
 if(kind==='fuel'){loft([[-l*.12,.72,.68,1.51],[l*.29,.91,.76,1.51],[l*.47,.55,.56,1.51]],[0,0,0],body,16);box(0,2.22,l*.16,.54,.15,.65,rgb('9ba9ae'));box(0,1.1,l*.51,.8,.40,.20,rgb('667981'));}
 if(kind==='bus'){box(0,1.62,l*.09,w,2.0,l*.72,body);for(let side of [-1,1])for(let k=0;k<5;k++)box(side*w*.505,2.03,-l*.18+k*l*.135,.065,.63,.77,glass);}
 if(kind==='tug'){box(0,1.55,-.60,.95,.18,.98,rgb('44515a'));box(0,.62,l*.51,.38,.38,.20,rgb('abb7bf'));}
 for(let side of [-1,1])for(let z of [-l*.31,l*.31])ellipseWheel(side*w*.49,.43,z,.43,.23,rubber);
 for(let side of [-1,1]){box(side*w*.32,.94,-l*.505,.24,.15,.08,rgb('fff1ca'));box(side*w*.32,.78,l*.505,.24,.15,.08,rgb('e74d44'));}
 box(0,h+.075,-l*.27,.26,.15,.25,rgb('e3a042'));return upload();
}
const serviceMeshes=Object.fromEntries(['tug','fuel','bus'].map(k=>[k,groundVehicleMesh(k)]));
// A windsock mesh aligned on its local +Z axis; heading follows the wind, droop follows speed.
function makeWindsock(){for(let k=0;k<5;k++){let z=k*.63,r=.40-k*.046,next=r-.046;loft([[z,r,r],[z+.63,next,next]],[0,0,0],rgb(k%2?'e8e7d8':'df7440'),12);}return upload();}
const windsockMesh=makeWindsock();
function airportObjectMatrix(air,x,y,z,heading,scale=1){let [xx,zz]=global(air,x,z);return matrix(translation(xx,y,zz),matrix(rotationY(-air.angle-heading),scaling(air.scale*scale,scale,air.scale*scale)));}
function drawAirportServices(viewState=state,visualTime=flightClock){for(const air of airports){if(Math.hypot(viewState.x-air.x,viewState.z-air.z)>2800||viewState.y>1700)continue;for(const route of groundServiceRoutes){let pose=servicePose(route,visualTime),[x,z]=global(air,pose.x,pose.z),y=Math.max(0,terrainY(x,z));draw(serviceMeshes[route.kind],airportObjectMatrix(air,pose.x,y,pose.z,pose.heading));}let [wx,wz]=windVector(),speed=Math.hypot(wx,wz),angle=Math.atan2(wx,wz);let [x,z]=global(air,-37,575),m=matrix(translation(x,8,z),matrix(rotationY(angle),rotationX(clamp(.86-speed*.075,.06,.86))));draw(windsockMesh,m);}}

function showAircraft(){let a=fleet[selectedAircraft];$('aircraftSelect').value=selectedAircraft;$('aircraftInfo').textContent=`${a.type} · бак ${a.capacity} л · взлёт ${Math.round(a.rotate*3.6)} км/ч · размах ${a.span} м`;$('aircraftLabel').textContent=aircraft().name;}
// Cockpit 1.4: original, aircraft-specific physical interiors and live instrument geometry.
const cockpitProfiles={
 trainer:{style:'ANALOG',trim:'a18e73',shell:'34434a',panel:'25333b',width:1.13,gauges:['SPD','ATT','ALT','HDG','VSI','RPM'],screens:[],yoke:'column'},
 twin:{style:'TWIN',trim:'8997a0',shell:'43505a',panel:'293741',width:1.19,gauges:['SPD','ATT','ALT','HDG'],screens:['ENG'],yoke:'column'},
 turbo:{style:'HYBRID',trim:'82948a',shell:'3a4b46',panel:'293c39',width:1.22,gauges:['SPD','ALT'],screens:['PFD','ENG'],yoke:'dual'},
 jet:{style:'GLASS',trim:'728da2',shell:'36495c',panel:'253648',width:1.24,gauges:[],screens:['PFD','NAV','ENG'],yoke:'side'}
};
const cockpitActions=['engine','gear','flaps','ap','park','hud'];
const cpFont={
 '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],'2':['111','001','111','100','111'],'3':['111','001','111','001','111'],'4':['101','101','111','001','001'],'5':['111','100','111','001','111'],'6':['111','100','111','101','111'],'7':['111','001','010','010','010'],'8':['111','101','111','101','111'],'9':['111','101','111','001','111'],
 A:['010','101','111','101','101'],B:['110','101','110','101','110'],C:['111','100','100','100','111'],D:['110','101','101','101','110'],E:['111','100','110','100','111'],F:['111','100','110','100','100'],G:['111','100','101','101','111'],H:['101','101','111','101','101'],I:['111','010','010','010','111'],J:['001','001','001','101','111'],K:['101','101','110','101','101'],L:['100','100','100','100','111'],M:['101','111','111','101','101'],N:['101','111','111','111','101'],O:['111','101','101','101','111'],P:['110','101','110','100','100'],Q:['111','101','101','111','001'],R:['110','101','110','101','101'],S:['111','100','111','001','111'],T:['111','010','010','010','010'],U:['101','101','101','101','111'],V:['101','101','101','101','010'],W:['101','101','111','111','101'],X:['101','101','010','101','101'],Y:['101','101','010','010','010'],Z:['111','001','010','100','111'],
 '-':['000','000','111','000','000'],'+':['000','010','111','010','000'],'.':['000','000','000','000','010'],'/':['001','001','010','100','100']
};
const cpZ=-1.52,cpWhite=rgb('e9f4f3'),cpGreen=rgb('79efbd'),cpAmber=rgb('ffc571'),cpBlue=rgb('547eae'),cpEarth=rgb('9e7350'),cpBlack=rgb('0b1720');
function cpRect(x,y,w,h,z,col){quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],col);}
function cpLine(x,y,xx,yy,z,width,col){let dx=xx-x,dy=yy-y,n=Math.hypot(dx,dy)||1,a=-dy/n*width/2,b=dx/n*width/2;quad([x-a,y-b,z],[xx-a,yy-b,z],[xx+a,yy+b,z],[x+a,y+b,z],col);}
function cpDisk(x,y,r,z,col,n=32){for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri([x,y,z],[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],col);}}
function cpText(label,x,y,z,size,col){let str=String(label).toUpperCase(),left=x-(str.length*4-1)*size/2;for(let i=0;i<str.length;i++){let rows=cpFont[str[i]];if(!rows)continue;for(let j=0;j<5;j++)for(let k=0;k<3;k++)if(rows[j][k]==='1')cpRect(left+(i*4+k+.5)*size,y+(2-j)*size,size*.86,size*.86,z,col);}}
function cpGaugeFace(q){let {x,y,r,id}=q;cpDisk(x,y,r+.022,cpZ+.012,rgb('64737d'));cpDisk(x,y,r,cpZ+.016,cpBlack);for(let i=0;i<16;i++){let a=i*2*Math.PI/16,l=i%4===0?.77:.86;cpLine(x+Math.sin(a)*r*l,y+Math.cos(a)*r*l,x+Math.sin(a)*r*.94,y+Math.cos(a)*r*.94,cpZ+.025,i%4===0?.008:.0045,cpWhite);}cpText(id,x,y+r*.48,cpZ+.03,.013,cpWhite);}
function cockpitLayout(key){
 const cfg=cockpitProfiles[key],gauges=[],screens=[];const addG=(id,x,y,r=.152)=>gauges.push({id,x,y,r}),addS=(id,x,y,w,h)=>screens.push({id,x,y,w,h});
 if(key==='trainer'){cfg.gauges.forEach((id,i)=>addG(id,(i%3-1)*.52,i<3?.90:.51,.157));}
 if(key==='twin'){cfg.gauges.forEach((id,i)=>addG(id,-.70+(i%2)*.49,i<2?.90:.51,.157));addS('ENG',.52,.715,.76,.72);}
 if(key==='turbo'){addS('PFD',-.64,.72,.72,.72);addG('SPD',0,.91,.142);addG('ALT',0,.52,.142);addS('ENG',.64,.72,.72,.72);}
 if(key==='jet'){addS('PFD',-.77,.72,.68,.72);addS('NAV',0,.72,.68,.72);addS('ENG',.77,.72,.68,.72);}
 return {gauges,screens,controls:cockpitActions.map((id,i)=>({id,p:[(i-2.5)*.371,.265,cpZ+.11]}))};
}
function createCockpit(key){
 const profile=cockpitProfiles[key],layout=cockpitLayout(key),w=profile.width,shell=rgb(profile.shell),panelColor=rgb(profile.panel),trim=rgb(profile.trim),steel=rgb('657581');
 // Open windscreen, structural pillars, a sill, side consoles, glare shield.
 box(0,.625,cpZ-.12,w*2.08,1.02,.21,panelColor);
 box(0,1.185,cpZ-.14,w*2.18,.105,.36,shell);
 box(0,.13,cpZ-.11,w*2.12,.10,.26,trim);
 box(0,1.95,-2.14,w*2.16,.085,.12,shell);
 for(let side of [-1,1]){
 let x=side*w*1.04;box(x,.59,-.98,.11,.92,1.12,shell);
 quad([side*w*.91,1.19,-1.80],[side*w*1.01,1.19,-1.80],[side*w*.82,1.96,-2.14],[side*w*.73,1.96,-2.14],shell);
 box(side*w*.99,.28,-.89,.36,.15,1.08,trim);
 box(side*w*.98,.35,-.65,.17,.055,.32,steel);
 }
 if(key==='twin'||key==='turbo')box(0,1.57,-1.96,.044,.77,.07,shell);
 if(key==='jet'){box(0,1.20,-1.73,w*1.6,.12,.17,shell);cpText('AUTOPILOT',0,1.21,-1.63,.011,cpWhite);}
 cpText(profile.style,0,1.145,cpZ+.015,.011,trim);
 for(const q of layout.gauges)cpGaugeFace(q);
 for(const q of layout.screens){box(q.x,q.y,cpZ-.022,q.w+.045,q.h+.035,.08,steel);cpRect(q.x,q.y,q.w,q.h,cpZ+.023,cpBlack);cpText(q.id,q.x,q.y+q.h*.415,cpZ+.03,.014,cpGreen);}
 for(const c of layout.controls){let [x,y,z]=c.p;box(x,y,z-.067,.25,.085,.10,rgb('15212c'));cpRect(x,y+.063,.11,.022,z-.01,trim);}
 // Distinct control column: conventional yoke, dual controls, or sidestick.
 const body=upload();
 let yokes=[];const xs=profile.yoke==='dual'?[-.51,.51]:profile.yoke==='side'?[-.91,.91]:[0];
 for(const x of xs){const p=[x,.13,-.73];if(profile.yoke==='side'){box(x,.22,-.72,.085,.32,.085,rgb('15232d'));box(x,.39,-.72,.16,.12,.15,steel);}else{box(x,.19,-.84,.085,.25,.11,steel);box(x,.35,-.84,.37,.075,.09,rgb('182831'));for(const s of [-1,1])box(x+s*.18,.41,-.84,.08,.20,.10,rgb('182831'));box(x,.35,-.79,.15,.13,.06,steel);}yokes.push({mesh:upload(),pivot:p});}
 return {profile,layout,body,yokes,live:{buf:gl.createBuffer(),count:0},lastTime:-100,lastState:null};
}
const cockpitModels=Object.fromEntries(Object.keys(fleet).map(k=>[k,createCockpit(k)]));
function cockpitReadings(s,cfg,target,mode){
 const heading=((s.heading/rad%360)+360)%360,alt=Math.max(0,s.y-1.63*cfg.scale),bearing=target?((Math.atan2(target.x-s.x,-(target.z-s.z))/rad%360)+360)%360:heading;
 return {speed:s.speed*3.6,alt,heading,vsi:s.climb,rpm:s.rpm,fuel:clamp(s.fuel/cfg.capacity,0,1),throttle:clamp(s.throttle,0,1),pitch:s.pitch,roll:s.roll,bearing,mode:mode||'off',engine:s.engine,gear:s.gear,flaps:s.flaps};
}
function cpHorizon(x,y,r,z,d){
 const pts=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16)*r,Math.sin(i*Math.PI/16)*r]);
 const sign=p=>Math.cos(d.roll)*p[1]+Math.sin(d.roll)*p[0]+clamp(d.pitch*1.7,-.85,.85)*r;
 for(const [side,col] of [[1,cpBlue],[-1,cpEarth]]){let poly=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length],sa=side*sign(a),sb=side*sign(b);if(sa>=0)poly.push(a);if((sa>=0)!==(sb>=0)){let t=sa/(sa-sb);poly.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);}}for(let i=1;i<poly.length-1;i++){let p=v=>[x+v[0],y+v[1],z];tri(p(poly[0]),p(poly[i]),p(poly[i+1]),col);}}
 cpLine(x-r*.67,y,x-r*.20,y,z+.003,.009,cpAmber);cpLine(x+r*.20,y,x+r*.67,y,z+.003,.009,cpAmber);cpLine(x-r*.20,y,x,y-r*.10,z+.003,.009,cpAmber);cpLine(x,y-r*.10,x+r*.20,y,z+.003,.009,cpAmber);
}
function cpNeedle(x,y,r,t,z,col){let ang=t*2*Math.PI-Math.PI*.75;cpLine(x,y,x+Math.sin(ang)*r*.70,y+Math.cos(ang)*r*.70,z,.011,col);cpDisk(x,y,.014,z+.001,col,12);}
function cpGaugeLive(q,d,cfg){let {x,y,r,id}=q,z=cpZ+.041,t=0,value='';
 if(id==='ATT'){cpHorizon(x,y,r*.72,z,d);return;}
 if(id==='SPD'){t=clamp(d.speed/(cfg.max*3.6),0,1);value=Math.round(d.speed);}
 if(id==='ALT'){t=(d.alt%1000)/1000;value=Math.round(d.alt);}
 if(id==='HDG'){t=d.heading/360+.375;value=String(Math.round(d.heading)%360).padStart(3,'0');}
 if(id==='VSI'){t=clamp(.5+d.vsi/30,0,1);value=d.vsi.toFixed(1);}
 if(id==='RPM'){t=clamp(d.rpm/cfg.rpm,0,1);value=Math.round(d.rpm);}
 cpNeedle(x,y+.012,r,t,z,cpWhite);cpRect(x,y-r*.57,r*1.20,.053,z+.006,cpBlack);cpText(value,x,y-r*.57,z+.008,.0105,cpGreen);
}
function cpScreenLive(q,d,cfg){
 const {x,y,w,h,id}=q,z=cpZ+.04;let L=x-w*.27,R=x+w*.27;
 const line=(name,value,yy,col=cpWhite)=>{cpText(name,L,yy,z,.011,cpGreen);cpText(value,R,yy,z,.015,col);};
 if(id==='PFD'){cpHorizon(x,y+.056,w*.29,z,d);cpText('SPD',L,y+h*.27,z+.006,.009,cpGreen);cpText(Math.round(d.speed),L,y+h*.16,z+.006,.013,cpWhite);cpText('ALT',R,y+h*.27,z+.006,.009,cpGreen);cpText(Math.round(d.alt),R,y+h*.16,z+.006,.012,cpWhite);cpText('HDG',L,y-h*.31,z+.006,.010,cpGreen);cpText(Math.round(d.heading)%360,R,y-h*.31,z+.006,.015,cpWhite);}
 if(id==='NAV'){cpDisk(x,y+.01,w*.34,z,rgb('173040'));for(let i=0;i<12;i++){let a=i*Math.PI/6;cpLine(x+Math.sin(a)*w*.28,y+.01+Math.cos(a)*w*.28,x+Math.sin(a)*w*.33,y+.01+Math.cos(a)*w*.33,z+.003,.006,cpWhite);}let a=(d.bearing-d.heading)*rad;cpLine(x,y+.01,x+Math.sin(a)*w*.27,y+.01+Math.cos(a)*w*.27,z+.007,.012,cpGreen);cpText('N',x,y+w*.25,z+.009,.010,cpWhite);line('CRS',Math.round(d.bearing)%360,y-h*.36);cpText('AP '+String(d.mode).toUpperCase(),x,y+h*.29,z+.008,.011,cpAmber);}
 if(id==='ENG'){let yy=y+h*.24;for(let i=0;i<cfg.engines;i++){line('E'+(i+1),Math.round(d.rpm),yy-i*.095,d.engine?cpWhite:cpAmber);}line('FUEL',Math.round(d.fuel*100),y-h*.10);cpRect(x,y-h*.22,w*.72,.033,z+.003,rgb('334453'));cpRect(x-w*.36+w*.36*d.fuel,y-h*.22,w*.72*d.fuel,.033,z+.006,d.fuel<.12?cpAmber:cpGreen);line('PWR',Math.round(d.throttle*100),y-h*.35);}
}
function updateCockpitMesh(c,s,cfg,target,mode,time){if(c.lastState===s&&Math.abs(time-c.lastTime)<.085&&c.live.count)return;c.lastState=s;c.lastTime=time;let d=cockpitReadings(s,cfg,target,mode);for(const q of c.layout.gauges)cpGaugeLive(q,d,cfg);for(const q of c.layout.screens)cpScreenLive(q,d,cfg);
 if(c.profile.style==='ANALOG')cpText('FUEL '+Math.round(d.fuel*100),0,.365,cpZ+.036,.010,cpGreen);
 const statuses=[d.engine,d.gear>.95,d.flaps>1,d.mode!=='off',s.parking,false];for(let i=0;i<c.layout.controls.length;i++){let [x,y,z]=c.layout.controls[i].p;cpRect(x,y+.065,.12,.019,z-.004,statuses[i]?cpGreen:rgb('596672'));}
 gl.bindBuffer(gl.ARRAY_BUFFER,c.live.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);c.live.count=verts.length/9;verts=[];
}
function drawCockpit(c,m,s,cfg,target,mode,time){updateCockpitMesh(c,s,cfg,target,mode,time);draw(c.body,m);gl.uniform1f(loc.uEmit,.88);if(c.live.count)draw(c.live,m);gl.uniform1f(loc.uEmit,0);let v=s.visualControls||[0,0,0];for(const y of c.yokes)draw(y.mesh,matrix(m,around(y.pivot,matrix(rotationZ(-v[1]*25*rad),rotationX(v[0]*12*rad)))));}
function projectCockpitPoint(p,transform,w,h){let v=[...p,1],q=[0,0,0,0];for(let i=0;i<4;i++)for(let j=0;j<4;j++)q[i]+=transform[j*4+i]*v[j];if(q[3]<=0)return null;return [(q[0]/q[3]*.5+.5)*w,(.5-q[1]/q[3]*.5)*h];}
let cockpitHud=false;
function syncCockpitControls(c,vp,m){const root=$('cockpitHotspots');if(camMode!==1||paused||navOpen||replay){root.classList.add('hidden');return;}root.classList.remove('hidden');let w=canvas.clientWidth,h=canvas.clientHeight,transform=matrix(vp,m);for(const q of c.layout.controls){let el=$('cp-'+q.id),p=projectCockpitPoint(q.p,transform,w,h);if(!p||p[0]<14||p[0]>w-14||p[1]<20||p[1]>h-20){el.style.visibility='hidden';continue;}el.style.visibility='visible';el.style.left=p[0]+'px';el.style.top=p[1]+'px';}
 const active={engine:state.engine,gear:state.gearTarget,flaps:state.flapTarget>0,ap:ap.mode!=='off',park:state.parking,hud:cockpitHud};for(const id of cockpitActions){let el=$('cp-'+id);el.classList.toggle('active',!!active[id]);el.setAttribute('aria-pressed',String(!!active[id]));}
 $('cp-gear').disabled=state.ground;$('cp-engine').disabled=challenge?.def.id==='engine';
}
function toggleCockpitHud(){cockpitHud=!cockpitHud;$('flightDeck').classList.toggle('hidden',camMode!==1||!cockpitHud);}

function selectAircraft(key){if(!Object.prototype.hasOwnProperty.call(fleet,key))return;selectedAircraft=key;try{localStorage.setItem('skyAircraft',key);}catch(e){}showAircraft();}
// Atmosphere 1.5: full-screen analytic sky + bounded layered cloud volume.
// World positions in kilometres keep WebGL1 mediump fallback practical.
const skyVS=`attribute vec2 aSky;varying mediump vec2 vScreen;void main(){vScreen=aSky;gl_Position=vec4(aSky,0.,1.);}`;
const skyFS=`precision ${precision} float;
varying mediump vec2 vScreen;
uniform vec3 sForward,sRight,sUp,sEye,sSun,sMoon,sZenith,sHorizon,sWarm;
uniform vec2 sLens,sDrift;
uniform float sDay,sCloud,sRain,sSnow,sFog,sFlash,sQuality,sTime,sWarmth;
float hash(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float field(vec2 p){float v=.57*noise(p)+.28*noise(p*2.03+vec2(17.,8.));if(sQuality>.5)v+=.15*noise(p*4.11-vec2(9.,13.));else v+=.075;return v;}
void main(){
 vec3 ray=normalize(sForward+sRight*vScreen.x*sLens.x+sUp*vScreen.y*sLens.y);
 float h=max(0.,ray.y),haze=pow(1.-h,5.);
 vec3 col=mix(sHorizon,sZenith,smoothstep(0.,.78,h));
 float sunDot=clamp(dot(ray,sSun),0.,1.),sunVis=smoothstep(-.075,.035,sSun.y);
 float warmHalo=pow(sunDot,10.)*sWarmth*sunVis;
 col+=sWarm*warmHalo*(.30+.55*haze);
 col+=vec3(1.,.77,.43)*pow(sunDot,105.)*sunVis*.21*(1.-sCloud*.75);
 col+=vec3(1.,.94,.76)*smoothstep(.99989,.99997,sunDot)*sunVis*(1.-sCloud*.65);
 float moonDot=dot(ray,sMoon),moonVis=(1.-sDay)*smoothstep(-.05,.05,sMoon.y);
 col+=vec3(.69,.78,.96)*moonVis*(.10*pow(max(0.,moonDot),95.)+.65*smoothstep(.99975,.99988,moonDot));
 if(sDay<.55&&ray.y>0.){
   vec2 st=vec2(atan(ray.x,ray.z)*92.,asin(clamp(ray.y,-1.,1.))*94.);
   vec2 c=floor(st),f=fract(st)-vec2(.5);float star=step(.987,hash(c))*max(0.,1.-length(f)*5.);
   col+=vec3(.70,.81,1.)*star*(1.-smoothstep(.05,.5,sDay))*(1.-sCloud*.8)*smoothstep(0.,.22,h);
 }
 // Intersect view rays with a lower and upper cloud slab; sample density at fixed layers.
 // Compositing front-to-back gives soft edges, darker bases and lit tops.
 float opacity=0.;vec3 cloudCol=vec3(0.);
 float base=.82-sRain*.35-sSnow*.24,top=base+.58+sRain*.76;
 float dy=abs(ray.y)<.002?(ray.y<0.?-.002:.002):ray.y;
 float t0=(base-sEye.y)/dy,t1=(top-sEye.y)/dy;
 float nearT=max(0.,min(t0,t1)),farT=min(23.,max(t0,t1));
 if(farT>nearT&&sCloud>.025){
   float span=farT-nearT,cutoff=mix(.72,.30,clamp(sCloud,0.,1.));
   float storm=max(sRain,sSnow*.42);
   for(int i=0;i<6;i++){
     if(sQuality<.5&&i>=2)break;
     if(sQuality<1.5&&i>=4)break;
     float steps=sQuality<.5?2.:(sQuality<1.5?4.:6.);
     float t=nearT+span*(float(i)+.5)/steps;
     vec3 p=sEye+ray*t;
     float level=clamp((p.y-base)/max(.1,top-base),0.,1.);
     vec2 uv=(p.xz-sDrift)*.72+vec2(level*.86,-level*.51);
     float n=field(uv),shape=smoothstep(cutoff,cutoff+.17,n)*sin(level*3.14159);
     float density=shape*clamp(span/steps*2.7,.15,2.1);
     float alpha=1.-exp(-density);
     float lit=clamp(.24+level*.55+.21*sunDot-.20*storm,0.,1.);
     vec3 shade=mix(vec3(.39,.46,.54),vec3(.98,.98,.95),lit);
     shade=mix(shade,vec3(.26,.31,.40),storm*.58);
     shade*=.13+sDay*.87;
     shade+=sWarm*sWarmth*sunDot*lit*.37+vec3(sFlash*.28);
     cloudCol+=(1.-opacity)*alpha*shade;opacity+=(1.-opacity)*alpha;
   }
 }
 float distanceFade=1.-smoothstep(12.,23.,nearT);
 col=mix(col,cloudCol+col*(1.-opacity),distanceFade);
 float groundMist=sFog*(.26+.60*haze)*exp(-max(0.,sEye.y)*1.65);
 col=mix(col,sHorizon,clamp(groundMist,0.,.85));
 col+=vec3(sFlash*.18);
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;
const skyProgram=gl.createProgram();gl.attachShader(skyProgram,shader(gl.VERTEX_SHADER,skyVS));gl.attachShader(skyProgram,shader(gl.FRAGMENT_SHADER,skyFS));gl.linkProgram(skyProgram);if(!gl.getProgramParameter(skyProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(skyProgram));
const skyLoc={aSky:gl.getAttribLocation(skyProgram,'aSky')};for(const name of ['sForward','sRight','sUp','sEye','sSun','sMoon','sZenith','sHorizon','sWarm','sLens','sDrift','sDay','sCloud','sRain','sSnow','sFog','sFlash','sQuality','sTime','sWarmth'])skyLoc[name]=gl.getUniformLocation(skyProgram,name);
const skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
function atmosphereBasis(eye,target,up,fov,aspect){let forward=unit(sub(target,eye)),right=unit(cross(forward,up)),vertical=unit(cross(right,forward)),lens=Math.tan(fov/2);return {forward,right,vertical,lens:[lens*aspect,lens]};}
function atmosphereColors(hour,w,lightning=0){
 const angle=(hour-6)*Math.PI/12,elevation=Math.sin(angle),sun=unit([Math.cos(angle),elevation,-.32]),moon=mul(sun,-1);
 const day=clamp((elevation+.17)/.46,0,1),warmth=clamp(1-Math.abs(elevation+.025)*4.0,0,1),overcast=clamp((w.cloud-.25)/.75,0,1),fog=clamp(1-w.vis/18000,0,1);
 const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 let sky=blend([.018,.034,.080],[.16,.43,.72],day),horizon=blend([.045,.075,.14],[.67,.81,.90],day);
 sky=blend(sky,[.29,.34,.43].map(v=>v*(.20+.80*day)),overcast*.60);
 horizon=blend(horizon,[.91,.54,.32],warmth*.67);
 horizon=blend(horizon,[.52,.57,.62].map(v=>v*(.24+.76*day)),overcast*.52+fog*.18);
 horizon=horizon.map(v=>clamp(v+lightning*.13,0,1));sky=sky.map(v=>clamp(v+lightning*.13,0,1));
 return {sky,horizon,sun,moon,warm:[.95,.36,.13],warmth,solarDay:day,day:clamp(day*(1-overcast*.48)+lightning*.45,0,1),light:[1,mix(1,.75,warmth*.65),mix(1,.51,warmth*.70)],night:day<.55,fog};
}
function drawAtmosphere(eye,target,up,fov,aspect,light){
 const b=atmosphereBasis(eye,target,up,fov,aspect);
 gl.useProgram(skyProgram);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.enableVertexAttribArray(skyLoc.aSky);gl.vertexAttribPointer(skyLoc.aSky,2,gl.FLOAT,false,0,0);
 for(const [key,val] of Object.entries({sForward:b.forward,sRight:b.right,sUp:b.vertical,sEye:eye.map(v=>v*.001),sSun:light.sun,sMoon:light.moon,sZenith:light.sky,sHorizon:light.horizon,sWarm:light.warm}))gl.uniform3fv(skyLoc[key],val);
 gl.uniform2fv(skyLoc.sLens,b.lens);gl.uniform2fv(skyLoc.sDrift,cloudDrift);
 for(const [key,val] of Object.entries({sDay:light.solarDay,sCloud:weather.cloud,sRain:weather.rain,sSnow:weather.snow,sFog:light.fog,sFlash:flash,sQuality:prefs.adaptive?perfState.level:{low:0,medium:1,high:2}[prefs.quality],sTime:flightClock%3600,sWarmth:light.warmth}))gl.uniform1f(skyLoc[key],val);
 gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(skyLoc.aSky);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.useProgram(prog);
}
// Weather profiles: wind is FROM a compass bearing, in m/s; visibility in metres.
const weatherProfiles={clear:{name:'Ясно',wind:0,dir:0,gust:0,vis:18000,cloud:.25,rain:0,snow:0},cloudy:{name:'Облачно',wind:5,dir:260,gust:.12,vis:11000,cloud:.85,rain:0,snow:0},rain:{name:'Дождь',wind:8,dir:220,gust:.26,vis:4600,cloud:1,rain:.72,snow:0},snow:{name:'Снег',wind:5,dir:350,gust:.14,vis:3300,cloud:1,rain:0,snow:.85},fog:{name:'Туман',wind:2,dir:90,gust:.03,vis:750,cloud:.85,rain:0,snow:0},storm:{name:'Гроза',wind:13,dir:270,gust:.65,vis:2300,cloud:1,rain:1,snow:0}};
let cloudDrift=[0,0],lightningPulse=0;let weather={...weatherProfiles.clear},weatherKey='clear',autoWeather=false,clockRuns=true,simHour=12,weatherElapsed=0,flightClock=0,flash=0,weatherRng=413;
function wrand(){weatherRng=(Math.imul(weatherRng,1664525)+1013904223)>>>0;return weatherRng/4294967296;}
function chooseWeather(key,immediate=false){if(!weatherProfiles[key])return;weatherKey=key;weatherElapsed=0;if(immediate)weather={...weatherProfiles[key]};$('weatherSelect').value=key;}
function updateWeather(dt){flightClock+=dt;weatherElapsed+=dt;if(clockRuns)simHour=(simHour+dt/150)%24;if(autoWeather&&weatherElapsed>=95){let options=Object.keys(weatherProfiles).filter(k=>k!==weatherKey);chooseWeather(options[Math.floor(wrand()*options.length)]);}let target=weatherProfiles[weatherKey],f=1-Math.exp(-dt/4);for(let k of ['wind','gust','vis','cloud','rain','snow'])weather[k]=mix(weather[k],target[k],f);let delta=((target.dir-weather.dir+540)%360)-180;weather.dir=(weather.dir+delta*f+360)%360;const [wx,wz]=windVector();cloudDrift[0]+=wx*dt*.001;cloudDrift[1]+=wz*dt*.001;lightningPulse=Math.max(0,lightningPulse-dt);if(weatherKey==='storm'&&weather.rain>.7&&wrand()<dt*.065)lightningPulse=.68;flash=lightningPulse>.0?clamp(Math.exp(-Math.abs(lightningPulse-.58)*28)+.65*Math.exp(-Math.abs(lightningPulse-.29)*38),0,1):0;}
function windVector(){let gust=weather.gust*(Math.sin(flightClock*.87)*3+Math.sin(flightClock*2.15)*1.5),strength=Math.max(0,weather.wind+gust);return [-Math.sin(weather.dir*rad)*strength,Math.cos(weather.dir*rad)*strength];}
function daylight(){return atmosphereColors(simHour,weather,flash);}
// Larger luminous approach / edge lights remain visible after sunset.
for(const air of airports){let start=verts.length;for(let side of [-1,1]){for(let z=-745;z<=745;z+=48)box(side*24,.45,z,.65,.55,.65,rgb('e4f5ff'));for(let z=-700;z<=700;z+=45)box(side*8+69,.28,z,.45,.4,.45,rgb('4f9dff'));for(let k=0;k<6;k++)box(side*5,.45,805+k*23,.65,.65,.65,rgb('fff1a8'));for(let k=0;k<6;k++)box(side*5,.45,-805-k*23,.65,.65,.65,rgb('fff1a8'));if(side===1){for(let z of [370,535])box(158,11.18/air.scale,z,2.3,.22,.52,rgb('fff0cd'));for(let dir of [-1,1]){for(let k=0;k<5;k++)box(0,.30/air.scale,dir*(810+k*34),.75,.28,.75,rgb('f6e8ca'));for(let k=0;k<4;k++)box(-30-k*2.1,1.12/air.scale,dir*620,.72,.30,.68,rgb(k<2?'f6f7ee':'f56a58'));}}if(side===1)for(let j=0;j<7;j++){box(j*5-15,.4,770,.85,.55,.85,rgb('72ffab'));box(j*5-15,.4,-770,.85,.55,.85,rgb('72ffab'));}}for(let k=start;k<verts.length;k+=9){let [x,z]=global(air,verts[k],verts[k+2]);verts[k]=x;verts[k+1]*=air.scale;verts[k+2]=z;let c=Math.cos(air.angle),q=Math.sin(air.angle),nx=verts[k+3],nz=verts[k+5];verts[k+3]=nx*c-nz*q;verts[k+5]=nx*q+nz*c;}}const nightLights=upload();
const weatherCanvas=$('weatherFx'),fx=weatherCanvas.getContext('2d');const particles=Array.from({length:260},(_,i)=>({x:wrand(),y:wrand(),v:.5+wrand(),phase:wrand()*6.28}));
function drawWeatherFX(dt,viewState=state){if(!fx||typeof fx.clearRect!=='function')return;let w=Math.max(1,Math.floor(canvas.clientWidth)),h=Math.max(1,Math.floor(canvas.clientHeight));if(weatherCanvas.width!==w||weatherCanvas.height!==h){weatherCanvas.width=w;weatherCanvas.height=h;}fx.clearRect(0,0,w,h);if(!prefs.effects)return;
 const quality=prefs.adaptive?[.32,.65,1][perfState.level]:{low:.32,medium:.65,high:1}[prefs.quality],snow=weather.snow,rain=weather.rain,localFade=1-smoothstep01((viewState.y-1800)/1100),amount=Math.max(snow,rain)*localFade,count=Math.round(amount*particles.length*quality),move=paused?0:dt,drift=windVector()[0]/18*.14,air=viewState.ground?0:clamp(viewState.speed/100,0,1);
 for(let i=0;i<count;i++){let p=particles[i],isSnow=snow>rain;p.y=(p.y+move*p.v*(isSnow?.10:.70+air*.52))%1;p.x=((p.x+move*(drift+(isSnow?Math.sin(flightClock+p.phase)*.045:-.09)))%1+1)%1;let x=p.x*w,y=p.y*h;fx.beginPath();if(isSnow){fx.fillStyle='rgba(245,250,255,'+(.34+p.v*.30)+')';fx.arc(x,y,.7+p.v*1.1,0,Math.PI*2);fx.fill();}else{fx.strokeStyle='rgba(211,231,247,'+(.12+p.v*.22)+')';fx.lineWidth=.55+p.v*.42;fx.moveTo(x,y);fx.lineTo(x-3+drift*35,y+(8+air*12)*p.v);fx.stroke();}}
 if(flash>.08){fx.fillStyle='rgba(211,226,255,'+(flash*.10)+')';fx.fillRect(0,0,w,h);}
}
function smoothstep01(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function updateWeatherHUD(){let minutes=Math.floor(simHour*60)%1440,hh=String(Math.floor(minutes/60)).padStart(2,'0'),mm=String(minutes%60).padStart(2,'0');$('weatherRead').textContent=weatherProfiles[weatherKey].name+' · '+hh+':'+mm;$('windRead').textContent=weather.wind<.4?'Штиль':`${String(Math.round(weather.dir)%360).padStart(3,'0')}° / ${weather.wind.toFixed(1)} м/с`; $('visRead').textContent='Вид. '+(weather.vis/1000).toFixed(1)+' км';}
// Audio 1.6 — procedural, local Web Audio. No network resources or microphone.
const soundProfiles={
 trainer:{rpmScale:2600,blades:2,base:36,harmonic:1.55,propMix:.76,jetMix:0,engineNoise:.16,filter:680},
 twin:{rpmScale:2700,blades:3,base:39,harmonic:2.01,propMix:.68,jetMix:0,engineNoise:.22,filter:920},
 turbo:{rpmScale:1700,blades:5,base:48,harmonic:2.68,propMix:.61,jetMix:.19,engineNoise:.30,filter:1450},
 jet:{rpmScale:11500,blades:0,base:67,harmonic:3.72,propMix:.07,jetMix:.82,engineNoise:.72,filter:2350}
};
const audioDefaults={sound:true,volume:.65,engineVolume:.80,ambienceVolume:.65,alertVolume:.65};
function audioPreferences(p){const v=k=>typeof p[k]==='number'&&Number.isFinite(p[k])?clamp(p[k],0,1):audioDefaults[k];return {sound:p.sound!==false,volume:v('volume'),engineVolume:v('engineVolume'),ambienceVolume:v('ambienceVolume'),alertVolume:v('alertVolume')};}
function soundMix(s,key,w,cfg,inside,braking){
 const q=soundProfiles[key]||soundProfiles.trainer,ratio=clamp(s.rpm/q.rpmScale,0,1.15),power=clamp(s.enginePower??s.throttle??0,0,1),speed=clamp(s.speed/Math.max(1,cfg.max),0,1.25);
 const spinning=clamp(ratio*2,0,1),drive=spinning*(.28+power*.72),screen=inside?.60:1,wind=(s.ground?.08:.18)+speed*.82;
 const rpmHz=q.blades?Math.max(22,s.rpm*q.blades/60):Math.max(30,q.base+ratio*86);
 return {fund:rpmHz,upper:Math.max(34,rpmHz*q.harmonic),turbine:120+ratio*650,prop:drive*q.propMix*.105*screen,jet:drive*q.jetMix*.072*screen,engineNoise:drive*q.engineNoise*.16*screen,engineFilter:Math.max(100,q.filter*(.36+ratio*.70)*(inside?.62:1)),wind:wind*speed*.105*(inside?.55:1),windFilter:340+speed*1900,roll:s.ground?speed*.23*(braking?1.35:1)*(s.lastSurface==='grass'?1.5:1):0,rollFilter:s.lastSurface==='grass'?290:125,rain:clamp(w.rain,0,1)*.075*(inside?.70:1),snow:clamp(w.snow,0,1)*.017,mechanism:(Math.abs(s.gear-Number(s.gearTarget))>.025?.040:0)+(Math.abs(s.flaps-[0,15,30][s.flapTarget])>.45?.023:0)};
}
function soundEvents(prev,s,cfg,w,apMode,flightTime,stalled,traffic,braking,flashLevel){
 const out=[],now={ground:s.ground,engine:s.engine,gear:s.gearTarget,flaps:s.flapTarget,park:s.parking,ap:apMode,brake:braking,flash:flashLevel,landing:s.landing,stall:stalled,traffic:!!traffic};
 if(prev){if(prev.engine!==now.engine)out.push(now.engine?'engineStart':'engineStop');if(prev.gear!==now.gear)out.push('mechanical');if(prev.flaps!==now.flaps)out.push('mechanical');if(prev.park!==now.park)out.push('click');if(prev.ap!==now.ap)out.push(now.ap==='off'?'apOff':'apOn');if(!prev.ground&&now.ground&&s.landing)out.push('touchdown');if(!prev.brake&&now.brake&&s.ground&&s.speed>4)out.push('brake');if(flashLevel>.45&&prev.flash<=.45)out.push('thunder');}
 return {now,out,alerts:{stall:!s.ground&&stalled,gear:!s.ground&&s.y>0&&s.climb<-.5&&s.gear<.95&&s.speed<cfg.approach*1.35,traffic:!!traffic,engine:!s.ground&&!s.engine,fuel:s.fuel<cfg.capacity/9}};
}
let soundGraph=null,soundAttempt=false,soundPending=false,soundLast=null,soundTick=0,soundAlertTimes={},soundResetState=null,soundPause=true;
function audioSet(param,val,ctx,t=.075){if(!param)return;try{param.setTargetAtTime(val,ctx.currentTime,t);}catch(e){try{param.value=val;}catch(_){} }}
function initSound(){
 if(soundGraph)return soundGraph;if(soundAttempt)return null;soundAttempt=true;
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 try{
 const ctx=new AC(),master=ctx.createGain(),engine=ctx.createGain(),environment=ctx.createGain(),alerts=ctx.createGain(),compressor=ctx.createDynamicsCompressor();
 master.gain.value=0;engine.gain.value=0;environment.gain.value=0;alerts.gain.value=0;
 compressor.threshold.value=-17;compressor.knee.value=18;compressor.ratio.value=5;compressor.attack.value=.012;compressor.release.value=.24;engine.connect(master);environment.connect(master);alerts.connect(master);master.connect(compressor);compressor.connect(ctx.destination);
 let seed=18341,buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2),ctx.sampleRate),data=buf.getChannelData(0);for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
 const tone=(type,bus)=>{let o=ctx.createOscillator(),gain=ctx.createGain();o.type=type;o.frequency.value=45;gain.gain.value=0;o.connect(gain);gain.connect(bus);o.start();return {o,gain};};
 const noise=(type,bus,freq)=>{let src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();src.buffer=buf;src.loop=true;filter.type=type;filter.frequency.value=freq;filter.Q.value=.55;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(bus);src.start();return {src,filter,gain};};
 soundGraph={ctx,master,engine,environment,alerts,buf,prop:tone('triangle',engine),harm:tone('sine',engine),turbine:tone('sine',engine),motor:noise('lowpass',engine,650),wind:noise('bandpass',environment,1000),roll:noise('lowpass',environment,160),rain:noise('highpass',environment,1900),snow:noise('lowpass',environment,750),mechanism:noise('bandpass',environment,530)};
 return soundGraph;
 }catch(e){soundGraph=null;return null;}
}
function unlockSound(){if(!prefs.sound)return;const a=initSound();if(!a||soundPending)return;if(a.ctx.state==='suspended'||a.ctx.state==='interrupted'){soundPending=true;Promise.resolve(a.ctx.resume()).catch(()=>{}).finally(()=>{soundPending=false;});}}
function audioEvent(kind){const a=soundGraph;if(!a||a.ctx.state!=='running'||!prefs.sound)return;const ctx=a.ctx,now=ctx.currentTime;
 const beep=(f,end,dur,vol,bus=a.alerts,delay=0,type='sine')=>{let o=ctx.createOscillator(),gain=ctx.createGain(),t=now+delay;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+dur);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.016);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(gain);gain.connect(bus);o.start(t);o.stop(t+dur+.02);o.onended=()=>{o.disconnect();gain.disconnect();};};
 const burst=(freq,end,dur,vol,bus=a.environment,delay=0)=>{let src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),gain=ctx.createGain(),t=now+delay;src.buffer=a.buf;src.loop=true;f.type='lowpass';f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,end),t+dur);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);src.connect(f);f.connect(gain);gain.connect(bus);src.start(t);src.stop(t+dur+.03);src.onended=()=>{src.disconnect();f.disconnect();gain.disconnect();};};
 switch(kind){case 'engineStart':beep(48,140,.7,.047,a.engine,0,'triangle');burst(420,820,.58,.055,a.engine);break;
 case 'engineStop':beep(116,34,.5,.035,a.engine);break;
 case 'mechanical':burst(850,260,.32,.085);beep(235,110,.18,.025,a.environment,0,'triangle');break;
 case 'click':burst(1000,250,.10,.060);break;
 case 'touchdown':burst(950,180,.46,.17);beep(110,45,.22,.07,a.environment);break;
 case 'brake':burst(750,140,.32,.09);break;
 case 'thunder':burst(240,45,1.65,.21,a.environment,.35);break;
 case 'apOn':beep(560,740,.15,.043);break;
 case 'apOff':beep(740,420,.16,.05);beep(740,420,.16,.045,a.alerts,.22);break;
 case 'stall':beep(680,680,.27,.11,a.alerts,0,'triangle');break;
 case 'gear':beep(510,510,.18,.055);beep(510,510,.18,.055,a.alerts,.26);break;
 case 'traffic':beep(900,760,.17,.07);beep(900,760,.17,.07,a.alerts,.22);break;
 case 'fuel':beep(440,340,.23,.055);break;
 case 'engine':beep(360,270,.35,.08);break;
 case 'crash':burst(320,48,.85,.25,a.environment);break;
 }
}
function tickSound(dt){
 const a=soundGraph;if(!a)return;const ctx=a.ctx;if(ctx.state!=='running')return;
 const active=prefs.sound&&!paused&&!navOpen&&!document.hidden&&started&&!crashed;
 audioSet(a.master.gain,active?prefs.volume:0,ctx,.06);
 audioSet(a.engine.gain,prefs.engineVolume,ctx);audioSet(a.environment.gain,prefs.ambienceVolume,ctx);audioSet(a.alerts.gain,prefs.alertVolume,ctx);
 if(!active){soundLast=null;soundPause=true;return;}if(soundResetState!==state){soundResetState=state;soundLast=null;soundAlertTimes={};soundTick=0;}
 soundTick+=dt;if(soundTick<.05&&!soundPause)return;soundTick=0;soundPause=false;
 const s=state,cfg=aircraft(),v=soundMix(s,s.aircraft,weather,cfg,camMode===1||camMode===4,brakeActive()),set=(node,val)=>audioSet(node,val,ctx);
 set(a.prop.o.frequency,v.fund);set(a.harm.o.frequency,v.upper);set(a.turbine.o.frequency,v.turbine);
 set(a.prop.gain.gain,v.prop);set(a.harm.gain.gain,v.prop*.42);set(a.turbine.gain.gain,v.jet);
 for(const [name,vol,freq] of [['motor',v.engineNoise,v.engineFilter],['wind',v.wind,v.windFilter],['roll',v.roll,v.rollFilter],['rain',v.rain,2100],['snow',v.snow,780],['mechanism',v.mechanism,530]]){set(a[name].gain.gain,vol);set(a[name].filter.frequency,freq);}
 const warnGear=!s.ground&&s.y-floorAt(s.x,s.z)<80,events=soundEvents(soundLast,s,cfg,weather,ap.mode,flightClock,flightAero(s,cfg).stalled,trafficAlert,brakeActive(),flash);
 soundLast=events.now;for(const event of events.out)audioEvent(event);
 const cooldown={stall:1.05,gear:3.2,traffic:4.2,engine:5.5,fuel:12};events.alerts.gear=events.alerts.gear&&warnGear;
 // At most one warning per tick, with safety priority and independent cooldowns.
 for(const k of ['stall','traffic','gear','engine','fuel'])if(events.alerts[k]&&ctx.currentTime-(soundAlertTimes[k]??-100)>=cooldown[k]){soundAlertTimes[k]=ctx.currentTime;audioEvent(k);break;}
}
function syncSoundSettings(){for(const k of ['volume','engineVolume','ambienceVolume','alertVolume']){$('audio-'+k).value=Math.round(prefs[k]*100);$('audio-'+k+'-value').textContent=Math.round(prefs[k]*100)+'%';}$('audio-enabled').checked=prefs.sound;}

// Interface 1.9: safe multi-touch, configurable response, responsive instrument panels.
const controlDefaults={handed:'right',stickSize:'normal',stickDeadzone:.07,stickCurve:'smooth',invertPitch:false,throttleAxis:'vertical',hudDetail:'auto'};
function controlPreferences(p){return {handed:p.handed==='left'?'left':'right',stickSize:['small','normal','large'].includes(p.stickSize)?p.stickSize:'normal',stickDeadzone:typeof p.stickDeadzone==='number'&&Number.isFinite(p.stickDeadzone)?clamp(p.stickDeadzone,0,.25):.07,stickCurve:p.stickCurve==='linear'?'linear':'smooth',invertPitch:p.invertPitch===true,throttleAxis:p.throttleAxis==='horizontal'?'horizontal':'vertical',hudDetail:['auto','full','minimal'].includes(p.hudDetail)?p.hudDetail:'auto'};}
function stickResponse(dx,dy,deadzone,curve,invert){let len=Math.hypot(dx,dy);if(len<=deadzone||!Number.isFinite(len))return {x:0,y:0,visualX:0,visualY:0};let raw=clamp(len,0,1),t=clamp((raw-deadzone)/(1-deadzone),0,1),m=curve==='smooth'?t*t*(3-2*t):t;return {x:dx/len*m,y:dy/len*m*(invert?-1:1),visualX:dx/len*raw,visualY:dy/len*raw};}
function throttleAt(rect,x,y,axis){return clamp(axis==='vertical'?(rect.bottom-y)/Math.max(1,rect.height):(x-rect.left)/Math.max(1,rect.width),0,1);}
function compactPanels(w,h,mode){return mode==='minimal'||(mode==='auto'&&(w<650||h<530));}
let panelState={systems:false,map:false},controlPointers={stick:null,rudderLeft:null,rudderRight:null,brake:null,throttle:null},lastCompact=null;
function refreshInputLayout(){const root=document.documentElement;root.dataset.handed=prefs.handed;root.dataset.stickSize=prefs.stickSize;root.dataset.throttleAxis=prefs.throttleAxis;root.dataset.hudDetail=prefs.hudDetail;const compact=compactPanels(window.innerWidth,window.innerHeight,prefs.hudDetail);if(lastCompact!==compact){panelState.systems=!compact;panelState.map=!compact;lastCompact=compact;}for(const [key,id] of [['systems','systems'],['map','airportMap']]){const open=panelState[key];$(id).classList.toggle('folded',!open);$('toggle-'+key).setAttribute('aria-expanded',String(open));$('toggle-'+key).classList.toggle('active',open);}document.documentElement.classList.toggle('compactHud',compact);}
function syncControlSettings(){for(const key of ['handed','stickSize','stickCurve','throttleAxis','hudDetail'])$('control-'+key).value=prefs[key];$('control-stickDeadzone').value=Math.round(prefs.stickDeadzone*100);$('deadzoneRead').textContent=Math.round(prefs.stickDeadzone*100)+'%';$('control-invertPitch').checked=prefs.invertPitch;refreshInputLayout();}
function releaseAllTouches(){for(const [key,id] of [['stick','stick'],['rudderLeft','left'],['rudderRight','right'],['brake','brake'],['throttle','throttleTrack']]){const p=controlPointers[key];controlPointers[key]=null;if(p!==null){let el=$(id);try{if(el.hasPointerCapture(p))el.releasePointerCapture(p);}catch(e){}}}stickX=stickY=0;rudder=0;brakeHeld=false;$('knob').style.transform='translate(0px,0px)';}
function drawThrottle(){let amount=clamp(state.throttle,0,1);$('throttleTrack').style.setProperty('--throttle',String(amount));$('throttleTrack').setAttribute('aria-valuenow',String(Math.round(amount*100)));$('throttleTrack').setAttribute('aria-valuetext',Math.round(amount*100)+'%');}
function applyTouchThrottle(e){if(paused||replay||navOpen||crashed)return;ap.mode='off';state.throttle=throttleAt($('throttleTrack').getBoundingClientRect(),e.clientX,e.clientY,prefs.throttleAxis);drawThrottle();$('powerText').textContent=Math.round(state.throttle*100)+'%';}
function bindInput19(){
 const canUse=()=>!paused&&!replay&&!navOpen&&!crashed;
 function attach(id,key,onMove,onEnd){let el=$(id);el.addEventListener('pointerdown',e=>{if(!canUse()||controlPointers[key]!==null||e.button>0)return;e.preventDefault();controlPointers[key]=e.pointerId;el.setPointerCapture(e.pointerId);onMove(e);});el.addEventListener('pointermove',e=>{if(e.pointerId===controlPointers[key])onMove(e);});for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{if(e.pointerId===controlPointers[key]){controlPointers[key]=null;onEnd(e);}});}
 attach('stick','stick',e=>{let r=$('stick').getBoundingClientRect(),radius=Math.max(1,Math.min(r.width,r.height)*.37),v=stickResponse((e.clientX-r.left-r.width/2)/radius,-(e.clientY-r.top-r.height/2)/radius,prefs.stickDeadzone,prefs.stickCurve,prefs.invertPitch);stickX=v.x;stickY=v.y;$('knob').style.transform='translate('+v.visualX*radius+'px,'+(-v.visualY*radius)+'px)';},()=>{stickX=stickY=0;$('knob').style.transform='translate(0px,0px)';});
 const updateRudder=()=>{rudder=Number(controlPointers.rudderRight!==null)-Number(controlPointers.rudderLeft!==null);};
 attach('left','rudderLeft',updateRudder,updateRudder);attach('right','rudderRight',updateRudder,updateRudder);attach('brake','brake',()=>{brakeHeld=true;},()=>{brakeHeld=false;});
 attach('throttleTrack','throttle',applyTouchThrottle,()=>{});
 $('throttleTrack').addEventListener('keydown',e=>{if(!canUse()||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();ap.mode='off';state.throttle=e.key==='Home'?0:e.key==='End'?1:clamp(state.throttle+(['ArrowUp','ArrowRight'].includes(e.key)?.05:-.05),0,1);drawThrottle();});
 for(const key of ['systems','map'])$('toggle-'+key).onclick=()=>{panelState[key]=!panelState[key];if(compactPanels(window.innerWidth,window.innerHeight,prefs.hudDetail)&&panelState[key])panelState[key==='systems'?'map':'systems']=false;refreshInputLayout();};
 for(const key of ['handed','stickSize','stickCurve','throttleAxis','hudDetail'])$('control-'+key).addEventListener('change',e=>{prefs[key]=e.target.value;lastCompact=null;releaseAllTouches();syncControlSettings();savePrefs();});
 $('control-stickDeadzone').addEventListener('input',e=>{prefs.stickDeadzone=clamp(Number(e.target.value)/100,0,.25);$('deadzoneRead').textContent=Math.round(prefs.stickDeadzone*100)+'%';savePrefs();});
 $('control-invertPitch').addEventListener('change',e=>{prefs.invertPitch=e.target.checked;releaseAllTouches();savePrefs();});
 window.addEventListener('resize',()=>{releaseAllTouches();refreshInputLayout();});window.addEventListener('blur',releaseAllTouches);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAllTouches();});refreshInputLayout();
}

const defaultPrefs={quality:'medium',sensitivity:1,effects:true,traffic:true,...audioDefaults,...controlDefaults,adaptive:true,showFPS:false};
function loadPrefs(){try{let p=JSON.parse(localStorage.getItem('skyPrefs')||'{}');return {quality:['low','medium','high'].includes(p.quality)?p.quality:defaultPrefs.quality,sensitivity:[.7,1,1.3].includes(p.sensitivity)?p.sensitivity:1,effects:p.effects!==false,traffic:p.traffic!==false,...audioPreferences(p),...controlPreferences(p),adaptive:p.adaptive!==false,showFPS:p.showFPS===true};}catch(e){return {...defaultPrefs};}}
let prefs=loadPrefs(),settingsOpen=false,schoolOpen=false,homeVisible=true;
function savePrefs(){try{localStorage.setItem('skyPrefs',JSON.stringify(prefs));}catch(e){}}
function showSettings(){settingsOpen=true;keys.clear();releaseStick();$('qualitySelect').value=prefs.quality;$('sensitivitySelect').value=String(prefs.sensitivity);$('effectsToggle').checked=prefs.effects;$('trafficToggle').checked=prefs.traffic;syncSoundSettings();syncControlSettings();$('adaptiveToggle').checked=prefs.adaptive;$('fpsToggle').checked=prefs.showFPS;$('settingsPanel').classList.remove('hidden');}
function closeSettings(){settingsOpen=false;savePrefs();$('settingsPanel').classList.add('hidden');}
const lessons={takeoff:{name:'Взлёт',mode:'runway',desc:'Установи тягу 100%. При 101 км/ч плавно подними нос. Набери 150 м над поверхностью и удержи высоту 5 секунд.'},turn:{name:'Разворот',mode:'air',desc:'Накрени самолёт, измени курс минимум на 60°, затем выровняй крен до 8°. Оставайся выше 200 м и сохраняй скорость.'},landing:{name:'Посадка',mode:'approach',desc:'Удерживай направление ВПП, снижайся плавно, коснись полосы с оценкой от 55/100. Убери тягу и затормози до остановки.'}};
function loadLessons(){try{let v=JSON.parse(localStorage.getItem('skyLessons')||'{}');return Object.fromEntries(Object.keys(lessons).filter(k=>v?.[k]===true).map(k=>[k,true]));}catch(e){return {};}}
let lessonRecords=loadLessons(),lesson=null,lessonMessage='';
function renderSchool(){let k=$('lessonSelect').value;if(!lessons[k])k='takeoff';$('lessonInfo').textContent=lessons[k].desc;$('lessonStats').textContent=`Пройдено ${Object.keys(lessonRecords).length}/3`;$('schoolProgress').textContent=`Пройдено ${Object.keys(lessonRecords).length}/3 · практические уроки`;}
function openSchool(){if(mission||challenge)return;schoolOpen=true;$('schoolPanel').classList.remove('hidden');renderSchool();}
function closeSchool(){schoolOpen=false;$('schoolPanel').classList.add('hidden');}
function startLesson(k){if(!lessons[k]||mission||challenge)return false;selectAircraft('trainer');reset(lessons[k].mode,airports[0]);chooseWeather('clear',true);autoWeather=false;$('weatherAuto').checked=false;simHour=12;clockRuns=false;$('timeSelect').value='12';lesson={key:k,heading:state.heading,hold:0,turned:false};lessonMessage='';closeSchool();resume();updateHUD();return true;}
function updateLesson(dt){if(!lesson||crashed)return;let s=state,l=lesson,agl=s.y-floorAt(s.x,s.z),ok=false;if(l.key==='takeoff'){l.hold=!s.ground&&agl>=150&&s.speed>=aircraft().stall*1.2?l.hold+dt:0;ok=l.hold>=5;}else if(l.key==='turn'){if(Math.abs(wrapAngle(s.heading-l.heading))>=60*rad)l.turned=true;ok=l.turned&&!s.ground&&agl>=200&&Math.abs(s.roll)<=8*rad&&s.speed>=aircraft().stall*1.2;}else if(l.key==='landing'){ok=s.ground&&s.landing?.where==='runway'&&s.landing.score>=55&&s.speed<=2&&surface(s.x,s.z)!=='grass';}if(ok){lessonRecords[l.key]=true;try{localStorage.setItem('skyLessons',JSON.stringify(lessonRecords));}catch(e){}lessonMessage='Урок пройден · '+lessons[l.key].name;lesson=null;renderSchool();}}
function lessonStatus(){if(!lesson)return lessonMessage;let l=lesson;return 'УРОК · '+lessons[l.key].name+' · '+(l.key==='takeoff'?`150 м / ${Math.min(5,l.hold).toFixed(1)} с`:l.key==='turn'?(l.turned?'Выровняй крен':'Измени курс на 60°'):'Посадка ≥55 и остановка');}
function menuView(home){homeVisible=home;$('homeMenu').classList.toggle('hidden',!home);$('flightSetup').classList.toggle('hidden',home);}
function showHome(){if(mission||challenge){dialog('Пауза','Завершите или отмените активное задание перед выходом.','Продолжить',true);return;}lesson=null;lessonMessage='';paused=true;started=false;ap.mode='off';keys.clear();releaseStick();rudder=0;brakeHeld=false;closeNav();$('dialogTitle').textContent='MAKAK SKY';$('dialogText').textContent='Архипелаг открыт. Выберите режим полёта.';$('overlay').classList.remove('hidden');menuView(true);renderSchool();}
function openFree(){menuView(false);dialog('Свободный полёт','Выберите самолёт, аэродром и условия полёта.','Начать полёт на ВПП',false);}
let state,paused=true,started=false,crashed=false,camMode=0,camEye=null,keys=new Set(),stickX=0,stickY=0,rudder=0,propAngle=0,brakeHeld=false,spawnMode='runway',spawnAirport=airports[0],targetAirport=airports[1],mapMode='world';let last=0;
// Navigation, flight director and simulated traffic (game avionics).
let navOpen=false,ap={mode:'off',alt:900,heading:0,speed:45},route=[],routeIndex=0,routeVia='',radio='Диспетчер готов к связи.',trafficAlert='',trafficTime=0;
const traffic=Array.from({length:6},(_,i)=>({id:'MK'+(201+i),key:['trainer','twin','turbo','jet'][i%4],cx:i%2?2500:-500,cz:i%2?-3500:-2800,r:3100+i*440,alt:950+i*170,angle:i*1.07,speed:45+i*6,x:0,z:0,heading:0}));
function wrapAngle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
function planRoute(via=''){routeVia=via;const mid=airports.find(a=>a.id===via&&a!==targetAirport&&a!==spawnAirport);route=[...(mid?[mid]:[]),targetAirport];routeIndex=0;}
function navPoint(){return route[Math.min(routeIndex,route.length-1)]||targetAirport;}
function navSolution(s=state){let a=navPoint(),dx=a.x-s.x,dz=a.z-s.z;return {a,dist:Math.hypot(dx,dz),bearing:Math.atan2(dx,-dz)};}
function resetNavigation(){ap={mode:'off',alt:900,heading:state.heading,speed:aircraft().cruise};if(targetAirport===spawnAirport)targetAirport=airports[(airports.indexOf(spawnAirport)+1)%airports.length];planRoute();radio='Диспетчер готов к связи.';trafficAlert='';trafficTime=0;updateTraffic(0);}
function setAP(mode,alt=state.y,heading=state.heading/rad,speed=aircraft().cruise*3.6){if(mode==='off'){ap.mode='off';return true;}if(state.ground||!state.engine||state.speed<aircraft().stall*1.15||state.y-floorAt(state.x,state.z)<65){radio='AP недоступен: нужен устойчивый полёт выше 65 м.';return false;}if(!['hold','route'].includes(mode))return false;ap={mode,alt:clamp(Number.isFinite(+alt)?+alt:state.y,150,3000),heading:((Number.isFinite(+heading)?+heading:state.heading/rad)%360+360)%360*rad,speed:clamp((Number.isFinite(+speed)?+speed:aircraft().cruise*3.6)/3.6,aircraft().stall*1.25,aircraft().max*.9)};return true;}
function flightAero(s,cfg){
 const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const speed=Math.max(s.speed,0),gamma=Math.atan2(s.ground?0:s.climb,Math.max(speed,1)),alpha=s.pitch-gamma;
 const ref=cfg.stall*.91,q=(speed/ref)**2,density=Math.exp(-Math.max(0,s.y||0)/10500),flap=s.flaps/30;
 const trim=(ref/cfg.cruise)**2,slope=(1-trim)/(12*rad),peak=1+.32*flap,critical=14*rad-2*rad*flap;
 const linear=trim+.24*flap+slope*alpha;
 const cl=alpha>critical?Math.max(.24,Math.min(peak,trim+.24*flap+slope*critical)*Math.exp(-(alpha-critical)*4.2)):clamp(linear,-.55,peak);
 const lift=q*density*cl,stalled=alpha>critical+rad||(speed<cfg.stall*(.94-.12*flap)&&lift<.86&&!s.ground);
 const drag=(cfg.drag+.00035*flap+.00008*(s.gear-1))*speed*speed+.13*Math.min(4,Math.abs(lift)**2)*(cfg.cruise/Math.max(speed,ref))**2+Math.max(0,alpha-critical)*8;
 return {gamma,alpha,lift,drag,stalled,trim,slope,critical,q:q*density};
}
function flightEngine(s,cfg,dt){
 const command=s.engine?s.throttle:0,tau=cfg.engines===1?.38:cfg.max>140?1.8:cfg.max>115?1.1:.58;
 s.enginePower=(s.enginePower??command)+(command-(s.enginePower??command))*(1-Math.exp(-dt/tau));
 if(!s.engine)s.enginePower=0;
}
function flightAttitude(s,cfg,dt,pitch,bank,yaw,gust,clock){
 const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const a=flightAero(s,cfg),authority=clamp(s.speed/(cfg.rotate*1.1),.26,1.15)*(a.stalled?.76:1);
 const pitchTarget=clamp(pitch*25*rad,-25*rad,(13+12*clamp((s.speed/cfg.rotate-1)/.65,0,1))*rad),rollTarget=bank*58*rad;
 const pr=clamp((pitchTarget-s.pitch)*1.75*cfg.pitch*authority,-24*rad,24*rad),rr=clamp((rollTarget-s.roll)*2.5*cfg.roll*authority,-76*rad,76*rad);
 s.pitchRate=(s.pitchRate||0)+(pr-(s.pitchRate||0))*(1-Math.exp(-dt*5));
 s.rollRate=(s.rollRate||0)+(rr-(s.rollRate||0))*(1-Math.exp(-dt*4));
 s.pitch=clamp(s.pitch+(s.pitchRate+gust*Math.sin(clock*3.1)*.18)*dt,-26*rad,29*rad);
 s.roll=clamp(s.roll+(s.rollRate+gust*Math.sin(clock*2.4)*.38)*dt,-58*rad,58*rad);
 const lift=flightAero(s,cfg);
 const desiredYaw=9.81*Math.tan(s.roll)/Math.max(s.speed,20)*clamp(lift.lift,.15,1.15)+yaw*.17*authority;
 s.yawRate=(s.yawRate||0)+(desiredYaw-(s.yawRate||0))*(1-Math.exp(-dt*3));
 s.heading+=s.yawRate*dt;
 const vertical=9.81*(lift.lift*Math.cos(s.roll)*Math.cos(lift.gamma)-1)+gust*(Math.sin(clock*1.8)*2.4+Math.cos(clock*.53)*1.8);
 s.climb=clamp(s.climb+clamp(vertical,-14,18)*dt,-Math.max(12,s.speed*.7),Math.max(10,s.speed*.45));
 s.y+=s.climb*dt;
}
function flightAP(s,cfg,ap){
 const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const a=flightAero(s,cfg),error=Math.atan2(Math.sin(ap.heading-s.heading),Math.cos(ap.heading-s.heading));
 const desiredRoll=clamp(error*.85,-25*rad,25*rad),desiredClimb=clamp((ap.alt-s.y)*.055,-6,7);
 const requiredLift=clamp((1+clamp((desiredClimb-s.climb)*.8,-5,5)/9.81)/Math.max(.55,Math.cos(s.roll)*Math.cos(a.gamma)),.25,1.6);
 const alpha=clamp((requiredLift/Math.max(a.q,.1)-a.trim-.24*s.flaps/30)/a.slope,-9*rad,a.critical-2*rad);
 const desiredPitch=clamp(a.gamma+alpha,-18*rad,21*rad);
 return [clamp((desiredPitch+(desiredPitch-s.pitch)*.65-(s.pitchRate||0)*.24)/(25*rad),-1,1),clamp((desiredRoll+(desiredRoll-s.roll)*.35-(s.rollRate||0)*.15)/(58*rad),-1,1),clamp((a.drag+9.81*Math.sin(a.gamma)+(ap.speed-s.speed)*.40)/cfg.thrust,0,1)];
}
function apInputs(dt,pitch,bank,yaw){const s=state,cfg=aircraft();if(ap.mode==='off')return [pitch,bank,yaw];if(s.ground||!s.engine||(s.speed<cfg.stall*1.08||flightAero(s,cfg).stalled)||s.y-floorAt(s.x,s.z)<45||Math.max(Math.abs(pitch),Math.abs(bank),Math.abs(yaw))>.12||keys.has('KeyW')||keys.has('KeyS')){ap.mode='off';radio='AP отключён: ручное управление или небезопасный режим.';return [pitch,bank,yaw];}
if(ap.mode==='route'){let n=navSolution();if(n.dist<Math.max(300,s.speed*8)){if(routeIndex<route.length-1){routeIndex++;n=navSolution();radio='Следующая точка: '+n.a.short;}else{ap.mode='hold';ap.heading=s.heading;radio='Маршрут завершён. AP удерживает курс; посадка вручную.';}}if(ap.mode==='route'){let [wx,wz]=windVector(),crosswind=wx*Math.cos(n.bearing)+wz*Math.sin(n.bearing);ap.heading=n.bearing-Math.asin(clamp(crosswind/Math.max(s.speed,1),-.6,.6));}}
const [p,b,throttle]=flightAP(s,cfg,ap);s.throttle=mix(s.throttle,throttle,1-Math.exp(-dt*2));return [p,b,0];}
function updateTraffic(dt){trafficTime+=dt;trafficAlert='';let nearest=Infinity;for(const t of traffic){let a=t.angle+trafficTime*t.speed/t.r;t.x=t.cx+Math.cos(a)*t.r;t.z=t.cz+Math.sin(a)*t.r;t.heading=Math.atan2(-Math.sin(a),-Math.cos(a));let d=Math.hypot(t.x-state.x,t.z-state.z),v=Math.abs(t.alt-state.y);if(d<1400&&v<220&&d<nearest){nearest=d;trafficAlert=`Трафик ${t.id} · ${Math.round(d)} м · ${t.alt} м`;}if(dt>0&&!state.ground&&d<15&&v<8)fail('Столкновение с воздушным трафиком.');}}
function drawTraffic(eye){for(const t of traffic){if(eye&&Math.hypot(t.x-eye[0],t.alt-eye[1],t.z-eye[2])>Math.min(weather.vis*1.15,10500))continue;let h=t.heading,a={right:[Math.cos(h),0,Math.sin(h)],up:[0,1,0],f:[Math.sin(h),0,-Math.cos(h)]};draw(fleetModels[t.key].mesh,matrix(model(a,[t.x,t.alt,t.z]),scaling(fleet[t.key].scale)));}}
function atcRequest(kind){let a=closestAirport(state.x,state.z),n=navSolution();if(kind==='departure')radio=state.ground?`${a.short}: разрешён учебный вылет с ВПП ${a.rwy}. Контролируйте полосу.`:'Уже в воздухе. Следуйте плану полёта.';else if(kind==='arrival')radio=state.ground?'Запрос посадки доступен в воздухе.':`${n.a.short}: ожидайте ручной заход на ВПП ${n.a.rwy}. Ветер ${weather.wind.toFixed(1)} м/с; соблюдайте интервал.`;else radio=`${a.short}: ${trafficAlert||'Ближайший трафик вне зоны предупреждения'}; видимость ${(weather.vis/1000).toFixed(1)} км.`;updateNavigationHUD();}
function updateNavigationHUD(){let n=navSolution(),[x,y]=mapXY(state.x,state.z);let points=[[x,y],...route.slice(routeIndex).map(a=>mapXY(a.x,a.z))];$('routeLine').setAttribute('points',points.map(p=>p.join(',')).join(' '));for(let i=0;i<traffic.length;i++){let t=traffic[i],[tx,ty]=mapXY(t.x,t.z);$('traffic'+i).setAttribute('transform',`translate(${tx} ${ty}) rotate(${t.heading/rad})`);}let status=ap.mode==='off'?'AP OFF':`AP ${ap.mode==='route'?'NAV':'HDG'} · ${Math.round(ap.alt)} м`; $('navOpen').textContent=ap.mode==='off'?'NAV / AP':'AP '+(ap.mode==='route'?'NAV':'HDG');$('navOpen').classList.toggle('active',ap.mode!=='off');$('navText').textContent=`${n.a.short} · ${(n.dist/1000).toFixed(1)} км · ${String(Math.round((n.bearing/rad+360)%360)%360).padStart(3,'0')}°`; $('navStatus').textContent=trafficAlert||status;$('radioText').textContent=radio;$('navDetails').textContent=`${status} · ${route.map(a=>a.short).join(' → ')} · ${Math.round(ap.speed*3.6)} км/ч`;}
function openNav(){if(paused||crashed)return;navOpen=true;keys.clear();releaseStick();rudder=0;brakeHeld=false;$('navPanel').classList.remove('hidden');$('destination').value=targetAirport.id;$('via').value=routeVia;$('apAlt').value=Math.round(ap.mode==='off'?Math.max(900,state.y):ap.alt);$('apHdg').value=Math.round((ap.mode==='off'?state.heading:ap.heading)/rad+360)%360;$('apSpeed').value=Math.round((ap.mode==='off'?aircraft().cruise:ap.speed)*3.6);updateNavigationHUD();}
function closeNav(){navOpen=false;$('navPanel').classList.add('hidden');last=performance.now();}
function applyRoute(){if(challenge){targetAirport=airports.find(a=>a.id===(challenge.def.dest||challenge.def.air));$('destination').value=targetAirport.id;}if(mission){targetAirport=airports.find(a=>a.id===mission.contract.to);$('destination').value=targetAirport.id;}targetAirport=airports.find(a=>a.id===$('destination').value)||targetAirport;planRoute($('via').value);updateHUD();}
function applyAP(mode){if(mode==='route')applyRoute();setAP(mode,$('apAlt').value,$('apHdg').value,$('apSpeed').value);updateHUD();}

// Career economy. Free flight remains unrestricted; career flights use owned aircraft.
const planePrices={trainer:0,twin:1800,turbo:5700,jet:13500};
const contracts=[
 {id:'mail',name:'Островная почта',from:'central',to:'east',aircraft:'trainer',load:'80 кг почты',pay:950,cost:120,xp:100},
 {id:'survey',name:'Северная экспедиция',from:'north',to:'central',aircraft:'trainer',load:'2 исследователя',pay:1050,cost:140,xp:110},
 {id:'cargo',name:'Снабжение островов',from:'east',to:'north',aircraft:'twin',load:'520 кг груза',pay:2050,cost:290,xp:180},
 {id:'charter',name:'Региональный чартер',from:'central',to:'east',aircraft:'twin',load:'6 пассажиров',pay:1650,cost:240,xp:160},
 {id:'express',name:'Экспресс-перевозка',from:'north',to:'east',aircraft:'turbo',load:'24 пассажира',pay:3400,cost:600,xp:260},
 {id:'airline',name:'Регулярный рейс',from:'east',to:'central',aircraft:'jet',load:'48 пассажиров',pay:5200,cost:1000,xp:400}
];
function loadCareer(){let p={cash:1000,xp:0,done:0,failed:0,earned:0,owned:['trainer'],last:'Добро пожаловать в MAKAK SKY Airways.'};try{let v=JSON.parse(localStorage.getItem('skyCareerV1'));if(v&&typeof v==='object'){for(let k of ['cash','xp','done','failed','earned'])if(Number.isFinite(v[k])&&v[k]>=0)p[k]=Math.min(1e9,Math.floor(v[k]));if(Array.isArray(v.owned))p.owned=[...new Set(['trainer',...v.owned.filter(k=>Object.prototype.hasOwnProperty.call(planePrices,k))])];if(typeof v.last==='string')p.last=v.last.slice(0,240);}}catch(e){}return p;}
let career=loadCareer(),mission=null,careerOpen=false,careerSaved=true;
function saveCareer(){try{localStorage.setItem('skyCareerV1',JSON.stringify(career));careerSaved=true;}catch(e){careerSaved=false;}}
function careerRank(){return career.xp>=1800?'Командир авиакомпании':career.xp>=850?'Командир экипажа':career.xp>=300?'Коммерческий пилот':'Пилот-курсант';}
function credits(n){return Math.round(n).toLocaleString('ru-RU')+' CR';}
function buyPlane(key){if(!Object.hasOwn(planePrices,key)||career.owned.includes(key)||career.cash<planePrices[key])return false;career.cash-=planePrices[key];career.owned.push(key);career.last='В парк добавлен '+fleet[key].name;saveCareer();return true;}
function settleMission(success,reason){if(!mission)return false;const m=mission;mission=null;if(success){let bonus=Math.round(m.contract.pay*Math.max(0,m.score-70)/150);let net=m.contract.pay+bonus-m.contract.cost;career.cash+=net;career.earned+=net;career.xp+=m.contract.xp;career.done++;career.last=`Рейс выполнен: +${credits(net)} (бонус ${credits(bonus)}, посадка ${m.score}/100).`;}else{career.failed++;career.last='Рейс не выполнен: '+reason;}saveCareer();return true;}
function startContract(id){const c=contracts.find(c=>c.id===id);if(!c||mission||challenge||!career.owned.includes(c.aircraft))return false;selectAircraft(c.aircraft);reset('runway',airports.find(a=>a.id===c.from));targetAirport=airports.find(a=>a.id===c.to);planRoute();mission={contract:c,airSeconds:0,maxDistance:0,touched:false,score:0};careerOpen=false;$('careerPanel').classList.add('hidden');resume();updateHUD();return true;}
function careerTouchdown(s,where,airport,score){if(!mission)return;mission.touched=where==='runway'&&airport.id===mission.contract.to&&score>=55&&mission.airSeconds>=30&&mission.maxDistance>=1500;mission.score=score;}
function updateCareer(dt){if(!mission||crashed)return;let m=mission,s=state,a=airports.find(a=>a.id===m.contract.from);if(!s.ground){m.airSeconds+=dt;m.maxDistance=Math.max(m.maxDistance,Math.hypot(s.x-a.x,s.z-a.z));m.touched=false;}else if(m.touched){if(surface(s.x,s.z)==='grass'||closestAirport(s.x,s.z).id!==m.contract.to){m.touched=false;return;}if(s.speed<=2)settleMission(true,'');}}
function careerStatus(){if(!mission)return '';let c=mission.contract;return `${c.name} · ${airports.find(a=>a.id===c.to).short} · ${mission.touched?'Тормози до остановки':state.ground?'Взлёт / маршрут':'Лети к цели, посадка ≥55'}`;}
function renderCareer(){let c=contracts.find(c=>c.id===$('contractSelect').value)||contracts[0],k=$('shopSelect').value;if(!Object.prototype.hasOwnProperty.call(planePrices,k))k='twin';$('careerBalance').textContent=credits(career.cash);$('careerRank').textContent=careerRank()+' · '+career.xp+' XP';$('careerStats').textContent=`Рейсы: ${career.done} · Не выполнено: ${career.failed} · Доход: ${credits(career.earned)}`;$('careerFleet').textContent='Парк: '+career.owned.map(k=>fleet[k].name).join(', ');$('careerLast').textContent=career.last+(careerSaved?'':' · Сохранение недоступно');$('contractInfo').textContent=`${airports.find(a=>a.id===c.from).short} → ${airports.find(a=>a.id===c.to).short} · ${c.load} · ${fleet[c.aircraft].name}. Оплата ${credits(c.pay)}, расходы ${credits(c.cost)}, +${c.xp} XP.`;$('contractStart').disabled=!!mission||!career.owned.includes(c.aircraft);$('contractStart').textContent=mission?'Рейс уже активен':career.owned.includes(c.aircraft)?'Начать контракт':'Нужен самолёт из ангара';$('shopInfo').textContent=career.owned.includes(k)?'Уже в парке':fleet[k].name+' · '+credits(planePrices[k]);$('buyPlane').disabled=career.owned.includes(k)||career.cash<planePrices[k];$('missionInfo').textContent=mission?careerStatus():'Свободный полёт не влияет на карьеру.';$('cancelMission').disabled=!mission;}
function openCareer(){if(!paused||challenge)return;careerOpen=true;$('careerPanel').classList.remove('hidden');renderCareer();}
function closeCareer(){careerOpen=false;$('careerPanel').classList.add('hidden');}

// Independent challenge mode; no commercial rewards or purchases required.
const challenges=[
{id:'engine',name:'Отказ двигателя',air:'central',plane:'trainer',weather:'clear',hour:12,mode:'approach',limit:180,min:55,desc:'Двигатель отказал и не запускается. Выполни планирующую посадку на CTR, оценка ≥55, остановись на покрытии.'},
{id:'fog',name:'Посадка в тумане',air:'east',plane:'twin',weather:'fog',hour:6,mode:'approach',limit:180,min:65,desc:'Видимость 750 м. Посадка на EST с оценкой ≥65 и полной остановкой.'},
{id:'storm',name:'Грозовой заход',air:'central',plane:'turbo',weather:'storm',hour:17,mode:'approach',limit:200,min:55,desc:'Боковой ветер и турбулентность. Посади самолёт на CTR с оценкой ≥55 и остановись.'},
{id:'night',name:'Ночной медицинский рейс',air:'north',plane:'twin',weather:'cloudy',hour:0,mode:'air',limit:650,min:55,dest:'central',desc:'Доставь медицинский груз из района NTH в CTR. Ночной полёт, посадка ≥55 и остановка.'},
{id:'rescue',name:'Поиск у побережья',air:'central',plane:'trainer',weather:'cloudy',hour:12,mode:'air',limit:650,min:55,point:[3300,-1200],desc:'Найди сигнал SOS на карте. Проведи 5 секунд внутри зоны 450 м на высоте 80–300 м над морем и скорости ≤180 км/ч. Вернись на CTR, посадка ≥55 и остановка.'}
];
let challenge=null,challengeOpen=false,challengeWeather=null,challengeResult=false;
function loadChallenges(){let out={};try{let v=JSON.parse(localStorage.getItem('skyChallengesV1'));for(let c of challenges){let e=v?.[c.id];if(e&&Number.isFinite(e.score)&&Number.isFinite(e.time))out[c.id]={score:clamp(Math.round(e.score),0,100),time:Math.max(0,e.time)};}}catch(e){}return out;}
let challengeRecords=loadChallenges(),challengeSaved=true,challengeLast='Выбери испытание.';
function restoreChallengeWeather(){if(!challengeWeather)return;let w=challengeWeather;challengeWeather=null;chooseWeather(w.key,true);simHour=w.hour;clockRuns=w.clock;autoWeather=w.auto;$('weatherAuto').checked=w.auto;$('timeSelect').value=w.clock?'cycle':String(w.hour);}
function finishChallenge(ok,reason){if(!challenge)return false;let m=challenge;challenge=null;if(ok){let old=challengeRecords[m.def.id],time=Math.round(m.elapsed);if(!old||m.score>old.score||m.score===old.score&&time<old.time){challengeRecords[m.def.id]={score:m.score,time};try{localStorage.setItem('skyChallengesV1',JSON.stringify(challengeRecords));challengeSaved=true;}catch(e){challengeSaved=false;}}challengeLast=`Испытание пройдено: ${m.def.name} · ${m.score}/100 · ${time} с.`;}else challengeLast='Испытание не пройдено: '+reason;return true;}
function endChallenge(ok,reason){if(!finishChallenge(ok,reason))return;closeNav();ap.mode='off';dialog(ok?'Испытание пройдено':'Испытание не пройдено',challengeLast,'Свободный полёт',false);challengeResult=true;}
function startChallenge(id){let c=challenges.find(x=>x.id===id);if(!c||mission||challenge)return false;restoreChallengeWeather();let original={key:weatherKey,hour:simHour,clock:clockRuns,auto:autoWeather};selectAircraft(c.plane);reset(c.mode,airports.find(a=>a.id===c.air));challengeWeather=original;chooseWeather(c.weather,true);autoWeather=false;clockRuns=false;simHour=c.hour;$('weatherAuto').checked=false;$('timeSelect').value=String(c.hour);targetAirport=airports.find(a=>a.id===(c.dest||c.air));planRoute();challenge={def:c,elapsed:0,scan:0,found:!c.point,touched:false,score:0};if(c.id==='engine'){let [x,z]=global(spawnAirport,0,1100);Object.assign(state,{x,z,y:32,speed:aircraft().approach+7,pitch:-4*rad,engine:false,throttle:0,flaps:0,flapTarget:0});}if(c.point){if(mapMode!=='world')toggleMap();Object.assign(state,{x:c.point[0],z:c.point[1]+850,y:180,heading:0,speed:43,throttle:.48,gear:0,gearTarget:false});}closeChallenge();resume();updateHUD();return true;}
function challengeTouchdown(s,where,airport,score){if(!challenge)return;let m=challenge;m.touched=m.found&&where==='runway'&&airport.id===(m.def.dest||m.def.air)&&score>=m.def.min;m.score=score;}
function updateChallenge(dt){if(!challenge||crashed)return;let m=challenge,s=state,c=m.def;m.elapsed+=dt;if(m.elapsed>=c.limit){endChallenge(false,'истекло время');return;}if(!s.ground){m.touched=false;if(c.point&&!m.found){let dist=Math.hypot(s.x-c.point[0],s.z-c.point[1]);if(dist<=450&&s.y>=80&&s.y<=300&&s.speed<=50)m.scan+=dt;else m.scan=0;if(m.scan>=5)m.found=true;}}else if(m.touched){if(surface(s.x,s.z)==='grass'||closestAirport(s.x,s.z).id!==(c.dest||c.air)){m.touched=false;return;}if(s.speed<=2)endChallenge(true,'');}}
function challengeStatus(){if(!challenge)return '';let m=challenge,c=m.def,remaining=Math.max(0,Math.ceil(c.limit-m.elapsed));let stage=m.touched?'Тормози до остановки':!m.found?`SOS ${Math.round(Math.hypot(state.x-c.point[0],state.z-c.point[1]))} м · курс ${Math.round((Math.atan2(c.point[0]-state.x,state.z-c.point[1])/rad+360)%360)%360}° · ${Math.floor(m.scan)}/5 с`:c.point?'SOS найден · вернись в CTR':`Посадка ${targetAirport.short} ≥${c.min}`;return `${c.name} · ${stage} · ${remaining} с`;}
function updateChallengeHUD(){let m=challenge,point=m&&!m.found&&m.def.point;$('rescueMarker').setAttribute('visibility',point?'visible':'hidden');if(point){let [x,y]=mapXY(...point);$('rescueMarker').setAttribute('transform',`translate(${x} ${y})`);}for(let id of ['weatherSelect','weatherAuto','timeSelect'])$(id).disabled=!!m;$('challengeOpen').disabled=!!mission;$('careerOpen').disabled=!!m;$('engine').disabled=m?.def.id==='engine';}
function renderChallenge(){let c=challenges.find(x=>x.id===$('challengeSelect').value)||challenges[0],r=challengeRecords[c.id];$('challengeInfo').textContent=c.desc+' Лимит: '+c.limit+' с.';$('challengeRecord').textContent=r?`Рекорд: ${r.score}/100 · ${r.time} с`:'Рекорд: —';$('challengeStats').textContent=`Пройдено ${Object.keys(challengeRecords).length}/${challenges.length}`+(challengeSaved?'':' · сохранение недоступно');$('challengeLast').textContent=challengeLast;$('challengeStart').disabled=!!challenge||!!mission;$('challengeCancel').disabled=!challenge;}
function openChallenge(){if(!paused||mission)return;challengeOpen=true;$('challengePanel').classList.remove('hidden');renderChallenge();}
function closeChallenge(){challengeOpen=false;$('challengePanel').classList.add('hidden');}

let bestLanding=0;try{bestLanding=Number(localStorage.getItem('skyBestLanding'))||0;}catch(e){}
function reset(mode=spawnMode,air=spawnAirport){resetReplay();lesson=null;lessonMessage="";if(challenge)finishChallenge(false,"начат новый полёт");restoreChallengeWeather();challengeResult=false;if(mission)settleMission(false,"начат новый полёт");spawnMode=mode;spawnAirport=air;const cfg=fleet[selectedAircraft];$('airportSelect').value=air.id;const sp=mode==='apron'?{x:121,z:445,heading:Math.PI*1.5,speed:0,throttle:0,ground:true}:mode==='approach'?{x:0,z:1650,heading:0,speed:cfg.approach,throttle:.28,ground:false}:mode==='air'?{x:0,z:0,heading:0,speed:cfg.cruise,throttle:.48,ground:false}:{x:0,z:625,heading:0,speed:0,throttle:0,ground:true};[sp.x,sp.z]=global(air,sp.x,sp.z);sp.heading=(sp.heading+air.angle+Math.PI*2)%(Math.PI*2);state={aircraft:selectedAircraft};state={...sp,aircraft:selectedAircraft,y:sp.ground?floorAt(sp.x,sp.z):mode==='air'?650:65,pitch:sp.ground||mode==='air'?0:-3*rad,roll:0,climb:sp.ground||mode==='air'?0:-2,airTime:sp.ground?0:10,parking:mode==='apron',flapTarget:mode==='approach'?1:0,flaps:mode==='approach'?15:0,gearTarget:true,gear:1,engine:true,fuel:cfg.capacity,rpm:cfg.idle+sp.throttle*(cfg.rpm-cfg.idle),landing:null,enginePower:sp.throttle,pitchRate:0,rollRate:0,yawRate:0,visualControls:[0,0,0],wheelAngle:0,lastSurface:surface(sp.x,sp.z)};crashed=false;camEye=null;propAngle=0;keys.clear();releaseStick();rudder=0;brakeHeld=false;showAircraft();resetNavigation();updateHUD();}
const flapAngles=[0,15,30];
function cycleFlaps(){if(paused||crashed)return;state.flapTarget=(state.flapTarget+1)%flapAngles.length;updateHUD();}
function toggleGear(){if(paused||crashed)return;if(state.ground)return;state.gearTarget=!state.gearTarget;updateHUD();}
function toggleEngine(){if(paused||crashed||challenge?.def.id==='engine')return;state.engine=!state.engine&&state.fuel>0;updateHUD();}
function updateSystems(dt){const s=state,cfg=aircraft();s.flaps+=clamp(flapAngles[s.flapTarget]-s.flaps,-18*dt,18*dt);s.gear+=clamp(Number(s.gearTarget)-s.gear,-dt/2,dt/2);if(s.engine){s.fuel=Math.max(0,s.fuel-dt*(cfg.idleBurn+cfg.burn*s.throttle));if(s.fuel===0)s.engine=false;}s.rpm=mix(s.rpm,s.engine?cfg.idle+(cfg.rpm-cfg.idle)*(s.enginePower??s.throttle):0,1-Math.exp(-dt*3));}
function brakeActive(){return brakeHeld||keys.has('Space')||state.parking;}
function scoreLanding(s,where){let sink=Math.abs(s.climb),air=closestAirport(s.x,s.z),deviation=Math.abs(local(air,s.x,s.z)[0])*air.scale,headingError=Math.abs(Math.sin(s.heading-air.angle))*90;let score=Math.round(clamp(100-sink*9-deviation*.9-headingError*.8-Math.abs(s.roll/rad)*1.3-Math.max(0,s.speed-aircraft().land)*1.5,0,100));if(where!=='runway')score=Math.min(score,40);s.landing={score,sink,where,airport:air.name,speed:s.speed*3.6};careerTouchdown(s,where,air,score);challengeTouchdown(s,where,air,score);if(where==='runway'&&score>bestLanding){bestLanding=score;try{localStorage.setItem('skyBestLanding',String(score));}catch(e){}}}
function axes(s=state){let h=s.heading,p=s.pitch,r=s.roll;let f=[Math.sin(h)*Math.cos(p),Math.sin(p),-Math.cos(h)*Math.cos(p)],right=[Math.cos(h),0,Math.sin(h)],up=cross(right,f);return {f,right:add(mul(right,Math.cos(r)),mul(up,-Math.sin(r))),up:add(mul(right,Math.sin(r)),mul(up,Math.cos(r)))};}
function model(a,pos){return new Float32Array([...a.right,0,...a.up,0,...mul(a.f,-1),0,...pos,1]);}
function step(dt){const s=state,cfg=aircraft();if(keys.has('KeyW'))s.throttle=clamp(s.throttle+dt*.45,0,1);if(keys.has('KeyS'))s.throttle=clamp(s.throttle-dt*.45,0,1);let pitch=clamp(stickY+(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0),-1,1),bank=clamp(stickX+(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0),-1,1),yaw=clamp(rudder+(keys.has('KeyE')?1:0)-(keys.has('KeyQ')?1:0),-1,1);
pitch=clamp(pitch*prefs.sensitivity,-1,1);bank=clamp(bank*prefs.sensitivity,-1,1);yaw=clamp(yaw*prefs.sensitivity,-1,1);[pitch,bank,yaw]=apInputs(dt,pitch,bank,yaw);s.visualControls=(s.visualControls||[0,0,0]).map((v,i)=>mix(v,[pitch,bank,yaw][i],1-Math.exp(-dt*9)));if(s.ground)s.wheelAngle=((s.wheelAngle||0)+dt*s.speed/(.30*cfg.scale))%(Math.PI*2);updateWeather(dt);updateSystems(dt);const where=surface(s.x,s.z), paved=where!=='grass', braking=brakeActive();flightEngine(s,cfg,dt);let aero=flightAero(s,cfg),drag=aero.drag+(s.ground?(paved?.55:2.5):0);if(s.ground&&braking)drag+=(s.parking?9:5.8)*cfg.brake*(1-.32*weather.rain-.40*weather.snow);
s.speed=clamp(s.speed+(s.enginePower*cfg.thrust-drag-9.81*Math.sin(s.ground?0:aero.gamma))*dt,0,cfg.max);
if(s.ground){s.pitch=mix(s.pitch,clamp(pitch,0,1)*clamp((s.speed-cfg.rotate*.607)/(cfg.rotate*.429),0,1)*11*rad,1-Math.exp(-dt*3));s.roll=mix(s.roll,0,1-Math.exp(-dt*5));let steering=clamp(s.speed/2,0,1)*mix(.65,.13,clamp(s.speed/38,0,1));s.heading+=(yaw+bank*.65)*dt*steering*cfg.steer;if(!braking&&s.speed>=aircraft().rotate-s.flaps*.12&&s.pitch>5*rad&&flightAero(s,cfg).lift>1.02){s.ground=false;s.climb=.55;s.pitchRate=s.rollRate=s.yawRate=0;s.airTime=0;s.landing=null;}}
else{s.airTime+=dt;flightAttitude(s,cfg,dt,pitch,bank,yaw,weather.gust,flightClock);}
const horizontal=s.ground?s.speed:s.speed*Math.cos(Math.atan2(s.climb,Math.max(s.speed,1)));s.x+=Math.sin(s.heading)*horizontal*dt;s.z-=Math.cos(s.heading)*horizontal*dt;if(!s.ground){let [wx,wz]=windVector();s.x+=wx*dt;s.z+=wz*dt;}s.heading=(s.heading+Math.PI*2)%(Math.PI*2);let ground=Math.max(-3,terrainY(s.x,s.z)),floor=floorAt(s.x,s.z),touchSurface=surface(s.x,s.z);
if(s.ground){s.y=floor;s.climb=0;if(edge(s.x,s.z)>1.01&&s.speed>1)fail('Самолёт выехал в воду.');if(s.speed>cfg.land*.952&&touchSurface==='grass'&&where!=='grass')fail('Сход с покрытия на высокой скорости.');}
else if(s.y<=floor){if(s.airTime<.5&&s.climb>0){s.y=floor+.03;}else if(s.gear<.95){fail('Посадка с убранным или не полностью выпущенным шасси.');}else if(edge(s.x,s.z)>1||s.climb<-4.5||Math.abs(s.roll)>18*rad||s.pitch<-10*rad||s.speed>cfg.limit||ground>45){fail('Жёсткое столкновение с поверхностью.');}else{scoreLanding(s,touchSurface);s.ground=true;s.y=floor;s.climb=0;s.airTime=0;s.pitch=0;s.pitchRate=s.rollRate=s.yawRate=0;}}
for(const b of airportBuildings){let [x,z]=b.air?local(b.air,s.x,s.z):[s.x,s.z];if(s.y-1.6*cfg.scale<b.h&&inRect(x,z,b.x,b.z,b.w+5,b.d+5)){fail('Столкновение с сооружением.');break;}}
s.lastSurface=touchSurface;
if(![s.x,s.y,s.z,s.speed,s.heading,s.pitch,s.roll,s.climb].every(Number.isFinite)){fail('Ошибка состояния полёта. Начните новый полёт.');return;}if(Math.abs(s.x)>13500||Math.abs(s.z)>12500||s.y>3800)fail('Достигнута граница архипелага.');
propAngle=(propAngle+dt*(s.rpm/54))%(Math.PI*2);updateTraffic(dt);updateCareer(dt);updateChallenge(dt);updateLesson(dt);
}
// Release 2.0: adaptive GPU workload, no change to simulation timestep or flight envelope.
const perfState={scale:1,ema:16.7,frames:0,seconds:0,slow:0,fast:0,level:2,lastWidth:0,lastHeight:0,quality:'',fps:60};
function performanceStep(p,dt,quality,adaptive,active){
 if(!active||!Number.isFinite(dt)||dt<=0||dt>.15)return p;
 if(p.quality!==quality){p.quality=quality;p.scale=1;p.slow=p.fast=p.seconds=p.frames=0;p.ema=16.7;}
 p.ema=mix(p.ema,dt*1000,.065);p.seconds+=dt;p.frames++;
 if(p.seconds>=1){p.fps=Math.round(p.frames/p.seconds);p.frames=0;p.seconds=0;}
 if(!adaptive){p.scale=1;p.level=quality==='low'?0:quality==='medium'?1:2;return p;}
 const floor=quality==='low'?.75:quality==='medium'?.65:.60;
 if(p.ema>31){p.slow+=dt;p.fast=0;}else if(p.ema<20.5){p.fast+=dt;p.slow=0;}else{p.slow=Math.max(0,p.slow-dt);p.fast=Math.max(0,p.fast-dt);}
 if(p.slow>1.3){p.scale=Math.max(floor,p.scale-.12);p.slow=0;}if(p.fast>5){p.scale=Math.min(1,p.scale+.06);p.fast=0;}
 p.level=quality==='low'?0:quality==='medium'?(p.scale<.82?0:1):(p.scale<.72?0:p.scale<.88?1:2);
 return p;
}
function renderResolution(w,h,dpr,quality,scale){const cap={low:.85,medium:1.2,high:1.6}[quality]||1.2,d=Math.min(Math.max(.5,dpr||1),cap)*clamp(scale,.5,1),budget=quality==='high'?2300000:quality==='medium'?1500000:800000;let rw=Math.max(1,Math.floor(w*d)),rh=Math.max(1,Math.floor(h*d));if(rw*rh>budget){let k=Math.sqrt(budget/(rw*rh));rw=Math.max(1,Math.floor(rw*k));rh=Math.max(1,Math.floor(rh*k));}return [rw,rh];}
let graphicsLost=false;
function resize(){const [w,h]=renderResolution(canvas.clientWidth,canvas.clientHeight,devicePixelRatio||1,prefs.quality,prefs.adaptive?perfState.scale:1);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}if(perfState.lastWidth!==w||perfState.lastHeight!==h){gl.viewport(0,0,w,h);perfState.lastWidth=w;perfState.lastHeight=h;}}
function updatePerformanceHud(){const el=$('perfRead');el.classList.toggle('hidden',!prefs.showFPS);if(prefs.showFPS)el.textContent=perfState.fps+' FPS · '+Math.round((prefs.adaptive?perfState.scale:1)*100)+'%';}
function bindReleaseControls(){canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();graphicsLost=true;paused=true;keys.clear();releaseAllTouches();if(soundGraph)audioSet(soundGraph.master.gain,0,soundGraph.ctx,.025);$('graphicsNotice').classList.remove('hidden');});$('graphicsReload').onclick=()=>location.reload();
 $('adaptiveToggle').addEventListener('change',e=>{prefs.adaptive=e.target.checked;perfState.scale=1;savePrefs();});
 $('fpsToggle').addEventListener('change',e=>{prefs.showFPS=e.target.checked;savePrefs();updatePerformanceHud();});
}

// Camera 1.8: separate render-only camera and bounded, non-destructive flight replay.
const cameraNames=['Сзади','Кабина','Обзор','Крыло','Пассажир','Аэропорт','Кино'];
let orbitYaw=.7,orbitPitch=.30,orbitZoom=1,cameraDrag=new Map(),cameraPinch=0;
const replayLimit=180,replayInterval=.1,replayMax=1801;
let replayFrames=[],recordClock=0,recordAccum=0,replay=null,replayUiTime=0;
function snapshotFlight(s,t,prop){return {t,aircraft:s.aircraft,x:s.x,y:s.y,z:s.z,heading:s.heading,pitch:s.pitch,roll:s.roll,speed:s.speed,climb:s.climb,gear:s.gear,flaps:s.flaps,wheelAngle:s.wheelAngle||0,visualControls:(s.visualControls||[0,0,0]).slice(),propAngle:prop,ground:s.ground,rpm:s.rpm,engine:s.engine,gearTarget:s.gearTarget,flapTarget:s.flapTarget,fuel:s.fuel,throttle:s.throttle,parking:s.parking};}
function replayAngle(a,b,f){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;}
function sampleReplay(frames,t){
 if(!frames.length)return null;if(t<=frames[0].t)return {...frames[0],visualControls:frames[0].visualControls.slice()};if(t>=frames[frames.length-1].t)return {...frames[frames.length-1],visualControls:frames[frames.length-1].visualControls.slice()};
 let lo=0,hi=frames.length-1;while(hi-lo>1){let mid=(lo+hi)>>1;if(frames[mid].t<=t)lo=mid;else hi=mid;}let a=frames[lo],b=frames[hi],f=clamp((t-a.t)/Math.max(.0001,b.t-a.t),0,1),o={...(f<.5?a:b),t};
 for(const k of ['x','y','z','pitch','roll','speed','climb','gear','flaps','rpm','fuel','throttle'])o[k]=mix(a[k],b[k],f);
 for(const k of ['heading','wheelAngle','propAngle'])o[k]=replayAngle(a[k],b[k],f);o.visualControls=a.visualControls.map((v,i)=>mix(v,b.visualControls[i],f));return o;
}
function resetReplay(){replayFrames=[];recordClock=recordAccum=0;replay=null;replayUiTime=0;}
function recordReplay(dt){recordClock+=dt;recordAccum+=dt;if(!replayFrames.length||recordAccum>=replayInterval){recordAccum%=replayInterval;replayFrames.push(snapshotFlight(state,recordClock,propAngle));while(replayFrames.length>replayMax||recordClock-replayFrames[0].t>replayLimit)replayFrames.shift();}}
function cameraPose(s,cfg,mode,time,orbit,aspect,groundHeight,airfields){
 const a=axes(s),p=[s.x,s.y,s.z],f=[Math.sin(s.heading),0,-Math.cos(s.heading)],right=[Math.cos(s.heading),0,Math.sin(s.heading)],scale=cfg.scale;
 const pos=(x,y,z)=>add(add(add(p,mul(a.right,x*scale)),mul(a.up,y*scale)),mul(a.f,-z*scale));
 let eye,target,up=[0,1,0],fov=63*rad,follow=false;
 if(mode===1){eye=pos(0,1.32,1.42);target=add(eye,add(mul(a.f,120),mul(a.up,-12)));up=a.up;fov=clamp(2*Math.atan(Math.tan(36*rad)/Math.max(aspect,.38)),48*rad,105*rad);}
 else if(mode===2){let yaw=orbit.yaw,pitch=orbit.pitch,r=30*scale*orbit.zoom;eye=add(p,[Math.sin(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r,Math.cos(yaw)*Math.cos(pitch)*r]);target=add(p,[0,1.2*scale,0]);}
 else if(mode===3){eye=pos(-cfg.span/cfg.scale*.42,.85,-.35);target=pos(0,.15,-cfg.length/cfg.scale*.25);up=a.up;fov=73*rad;}
 else if(mode===4){eye=pos(.99,.52,.62);target=add(eye,add(mul(a.right,110),add(mul(a.f,40),mul(a.up,-23))));up=a.up;fov=68*rad;}
 else if(mode===5){let air=airfields.reduce((x,y)=>Math.hypot(s.x-x.x,s.z-x.z)<=Math.hypot(s.x-y.x,s.z-y.z)?x:y);let [x,z]=global(air,144,565);eye=[x,Math.max(28,groundHeight(x,z)+27),z];target=p;let dist=Math.hypot(...sub(target,eye));fov=clamp(2*Math.atan(55/Math.max(30,dist)),7*rad,55*rad);}
 else if(mode===6){let phase=time*.18,yaw=s.heading+phase,r=35*scale;eye=add(p,[Math.sin(yaw)*r,scale*(9+Math.sin(phase*.65)*5),Math.cos(yaw)*r]);target=add(p,mul(f,5*scale));follow=true;fov=54*rad;}
 else{eye=add(add(p,mul(f,-25*scale)),[0,9*scale,0]);target=add(p,mul(f,12));follow=true;}
 if(mode!==1&&mode!==3&&mode!==4)eye[1]=Math.max(eye[1],groundHeight(eye[0],eye[2])+2.6);
 if(Math.hypot(...sub(target,eye))<.5)target=add(eye,f);
 // Avoid a degenerate view basis when looking almost vertically.
 if(Math.abs(dot(unit(sub(target,eye)),unit(up)))>.995)up=right;
 return {eye,target,up,fov,follow};
}
function setCamera(mode){camMode=clamp(Math.round(Number(mode)||0),0,cameraNames.length-1);camEye=null;cameraDrag.clear();cameraPinch=0;
 $('camera').textContent=cameraNames[camMode];$('cameraSelect').value=String(camMode);$('reticle').classList.toggle('hidden',camMode!==1);$('flightDeck').classList.toggle('hidden',camMode!==1||!cockpitHud);$('cockpitHotspots').classList.toggle('hidden',camMode!==1||paused||!!replay);$('hud').classList.toggle('cockpitMode',camMode===1);$('orbitHint').classList.toggle('hidden',camMode!==2||!!replay);$('passengerFrame').classList.toggle('hidden',camMode!==4);$('replayCamera').value=String(camMode);
}
function switchCam(){setCamera((camMode+1)%cameraNames.length);}
function replayLabel(t){let n=Math.max(0,Math.floor(t));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function updateReplayUI(){if(!replay)return;let r=replay,elapsed=r.time-r.first; $('replaySeek').value=String(elapsed);$('replayClock').textContent=replayLabel(elapsed)+' / '+replayLabel(r.last-r.first);$('replayPlay').textContent=r.playing?'Ⅱ':'▶';$('replayPlay').setAttribute('aria-label',r.playing?'Пауза повтора':'Воспроизвести');}
function openReplay(){if(replay||navOpen||settingsOpen||careerOpen||challengeOpen||schoolOpen||replayFrames.length<2)return false;const frames=replayFrames.slice(),first=frames[0].t,lastT=frames[frames.length-1].t;replay={frames,first,last:lastT,time:first,playing:true,rate:1,priorPaused:paused,priorCamera:camMode,priorOverlay:!$('overlay').classList.contains('hidden')};paused=true;keys.clear();releaseStick();rudder=0;brakeHeld=false;$('overlay').classList.add('hidden');$('hud').classList.add('hidden');$('replayBar').classList.remove('hidden');$('replayQuick').classList.add('hidden');$('replaySeek').max=String(lastT-first);$('replaySpeed').value='1';setCamera(6);updateReplayUI();return true;}
function closeReplay(){if(!replay)return;const r=replay;replay=null;$('replayBar').classList.add('hidden');$('replayQuick').classList.remove('hidden');$('hud').classList.remove('hidden');paused=r.priorPaused;$('overlay').classList.toggle('hidden',!r.priorOverlay);setCamera(r.priorCamera);last=performance.now();}
function advanceReplay(dt){if(!replay)return;let r=replay;if(r.playing){r.time=Math.min(r.last,r.time+dt*r.rate);if(r.time>=r.last)r.playing=false;}replayUiTime+=dt;if(replayUiTime>.075){replayUiTime=0;updateReplayUI();}}
function bindCameraControls(){
 $('cameraSelect').addEventListener('change',e=>setCamera(e.target.value));$('replayCamera').addEventListener('change',e=>setCamera(e.target.value));
 $('replayOpen').onclick=openReplay;$('replayQuick').onclick=openReplay;$('replayExit').onclick=closeReplay;
 $('replayPlay').onclick=()=>{if(!replay)return;if(replay.time>=replay.last)replay.time=replay.first;replay.playing=!replay.playing;updateReplayUI();};
 $('replaySeek').addEventListener('input',e=>{if(!replay)return;replay.time=clamp(replay.first+Number(e.target.value),replay.first,replay.last);replay.playing=false;camEye=null;updateReplayUI();});
 $('replaySpeed').addEventListener('change',e=>{if(replay)replay.rate=[.5,1,2].includes(+e.target.value)?+e.target.value:1;});
 const distance=()=>{let p=[...cameraDrag.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;};
 canvas.addEventListener('pointerdown',e=>{if(camMode!==2||paused&&!replay||cameraDrag.size>=2)return;cameraDrag.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);cameraPinch=distance();});
 canvas.addEventListener('pointermove',e=>{if(!cameraDrag.has(e.pointerId))return;let p=cameraDrag.get(e.pointerId);cameraDrag.set(e.pointerId,{x:e.clientX,y:e.clientY});if(cameraDrag.size===2){let d=distance();if(cameraPinch>0&&d>0)orbitZoom=clamp(orbitZoom*cameraPinch/d,.48,3.8);cameraPinch=d;}else{orbitYaw-=(e.clientX-p.x)*.008;orbitPitch=clamp(orbitPitch+(e.clientY-p.y)*.006,-.12,1.40);}});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{cameraDrag.delete(e.pointerId);cameraPinch=distance();});
 canvas.addEventListener('wheel',e=>{if(camMode!==2||paused&&!replay)return;e.preventDefault();orbitZoom=clamp(orbitZoom*Math.exp(e.deltaY*.0012),.48,3.8);},{passive:false});
 $('orbitReset').onclick=()=>{orbitYaw=state.heading+.7;orbitPitch=.30;orbitZoom=1;};
}

function render(dt){resize();let s=replay?sampleReplay(replay.frames,replay.time):state,a=axes(s),p=[s.x,s.y,s.z],cfg=fleet[s.aircraft],aspect=canvas.width/canvas.height,visualTime=replay?replay.time:flightClock;
let pose=cameraPose(s,cfg,camMode,visualTime,{yaw:orbitYaw,pitch:orbitPitch,zoom:orbitZoom},aspect,(x,z)=>Math.max(-3,terrainY(x,z)),airports),{eye,target,up,fov}=pose;
if(pose.follow&&!replay){camEye=camEye?camEye.map((v,i)=>mix(v,eye[i],1-Math.exp(-dt*7))):eye;camEye[1]=Math.max(camEye[1],Math.max(-3,terrainY(camEye[0],camEye[2]))+2.6);eye=camEye;}
let light=daylight();gl.clearColor(...light.horizon,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const vp=matrix(perspective(fov,aspect,.25,26000),view(eye,target,up));drawAtmosphere(eye,target,up,fov,aspect,light);gl.uniformMatrix4fv(loc.uVP,false,vp);gl.uniform3fv(loc.uEye,eye.map(v=>v*.001));gl.uniform3fv(loc.uFog,light.horizon);gl.uniform3fv(loc.uSun,light.sun);gl.uniform3fv(loc.uLight,light.light);gl.uniform1f(loc.uFogDist,weather.vis*.001);gl.uniform1f(loc.uGroundFog,light.fog*.82);gl.uniform1f(loc.uDay,light.day);gl.uniform1f(loc.uEmit,0);gl.uniform1f(loc.uTime,flightClock%3600);gl.uniform1f(loc.uDetail,(prefs.adaptive?perfState.level===0:prefs.quality==='low')?0:1);gl.uniform1f(loc.uSurface,2);draw(ocean);gl.uniform1f(loc.uSurface,1);draw(terrain);gl.uniform1f(loc.uSurface,0);draw(world);drawAirportServices(s,visualTime);if(prefs.traffic)drawTraffic(eye);if(light.night||weather.vis<6000){gl.uniform1f(loc.uEmit,1);draw(nightLights);gl.uniform1f(loc.uEmit,0);}drawWeatherFX(dt,s);let m=matrix(model(a,p),scaling(cfg.scale));if(camMode!==1){drawAircraftDetails(fleetModels[s.aircraft],m,s,replay?s.propAngle:propAngle,visualTime);$('cockpitHotspots').classList.add('hidden');}else{let c=cockpitModels[s.aircraft];drawCockpit(c,m,s,cfg,targetAirport,replay?'off':ap.mode,visualTime);syncCockpitControls(c,vp,m);}}
function updateAvionics(){let s=state,hdg=(s.heading/rad+360)%360,alt=Math.max(0,s.y-1.63*aircraft().scale),stall=!s.ground&&flightAero(s,aircraft()).stalled;
$('attWorld').setAttribute('transform',`translate(80 52) rotate(${-s.roll/rad}) translate(0 ${s.pitch/rad*1.65})`);
$('pfdSpeed').textContent=Math.round(s.speed*3.6);$('pfdAlt').textContent=Math.round(alt);$('pfdVsi').textContent=(s.climb>0?'+':'')+s.climb.toFixed(1);$('pfdHdg').textContent=String(Math.round(hdg)%360).padStart(3,'0')+'°';$('pfdPitch').textContent=Math.round(s.pitch/rad)+'°';$('pfdRoll').textContent=Math.round(s.roll/rad)+'°';
$('vsiNeedle').setAttribute('transform',`translate(0 ${-clamp(s.climb,-12,12)*2.65})`);$('compassTape').setAttribute('transform',`translate(${-hdg*1.45} 0)`);$('rpmText').textContent=Math.round(s.rpm);$('fuelText').textContent=s.fuel.toFixed(1)+' л';
let gearTransit=Math.abs(s.gear-Number(s.gearTarget))>.025,flapTransit=Math.abs(s.flaps-flapAngles[s.flapTarget])>.4;
$('gear').textContent=gearTransit?'ШАССИ · ХОД':s.gearTarget?'ШАССИ · ВЫП':'ШАССИ · УБР';$('gear').classList.toggle('active',s.gearTarget&&!gearTransit);$('gear').setAttribute('aria-pressed',String(s.gearTarget));$('gear').disabled=s.ground;
$('flaps').textContent='ЗАКР · '+Math.round(s.flaps)+'°'+(flapTransit?' ↗':'');$('flaps').classList.toggle('active',s.flapTarget>0);$('engine').textContent=challenge?.def.id==='engine'?'ДВИГ · ОТКАЗ':s.engine?'ДВИГ · ВКЛ':'ДВИГ · ВЫКЛ';$('engine').classList.toggle('active',s.engine);$('engine').setAttribute('aria-pressed',String(s.engine));
let alerts=[];if(stall)alerts.push('СВАЛИВАНИЕ');if(!s.engine)alerts.push(challenge?.def.id==='engine'?'ОТКАЗ ДВИГАТЕЛЯ':'ДВИГАТЕЛЬ ВЫКЛ');if(!s.ground&&s.climb<-.5&&s.y-floorAt(s.x,s.z)<80&&s.gear<.95)alerts.push('ВЫПУСТИ ШАССИ');if(s.fuel<aircraft().capacity/9)alerts.push('МАЛО ТОПЛИВА');$('systemsAlert').textContent=alerts.join(' · ')||'СИСТЕМЫ В НОРМЕ';$('systemsAlert').classList.toggle('warning',alerts.length>0);
}
function updateHUD(){if(replay)return;updatePerformanceHud();$('replayOpen').disabled=replayFrames.length<2;$('replayQuick').disabled=replayFrames.length<2;let s=state;updateWeatherHUD();updateAvionics();$('speed').textContent=Math.round(s.speed*3.6);$('alt').textContent=Math.round(Math.max(0,s.y-floorAt(s.x,s.z)));$('heading').textContent=String(Math.round(s.heading/rad)%360).padStart(3,'0');$('roll').textContent=Math.round(s.roll/rad);$('powerText').textContent=Math.round(s.throttle*100)+'%';$('throttle').value=Math.round(s.throttle*100);drawThrottle();$('throttleBarRead').textContent=Math.round(s.throttle*100)+'%';$('parking').classList.toggle('active',s.parking);$('parking').setAttribute('aria-pressed',String(s.parking));$('brake').classList.toggle('active',brakeActive());let labels={runway:'ВПП '+closestAirport(s.x,s.z).rwy,taxi:'РУЛЁЖНАЯ',apron:'ПЕРРОН',grass:'ГРУНТ'};let phase=s.ground?(s.parking?'СТОЯНОЧНЫЙ ТОРМОЗ':s.speed>24?'РАЗБЕГ / ПРОБЕГ':labels[s.lastSurface]):flightAero(s,aircraft()).stalled?'СВАЛИВАНИЕ':'В ПОЛЁТЕ';$('phase').textContent=phase;$('phase').classList.toggle('warning',phase==='СВАЛИВАНИЕ'||s.ground&&s.lastSurface==='grass');$('hint').textContent=s.ground?(s.parking?'Сними стояночный тормоз.':s.landing?`Посадка (${s.landing.airport}) ${s.landing.score}/100 · ${s.landing.sink.toFixed(1)} м/с. Тяга 0%, тормози.`:s.lastSurface!=='runway'?'Рули с малой тягой; держись жёлтой линии.':s.speed<aircraft().rotate-s.flaps*.12?`Газ 100%. Взлёт около ${Math.round((aircraft().rotate-s.flaps*.12)*3.6)} км/ч.`:'Подними нос: джойстик вверх.'):(flightAero(s,aircraft()).stalled?'Опусти нос и добавь тягу.':`Вертикальная скорость ${s.climb>=0?'+':''}${s.climb.toFixed(1)} м/с`);$('best').textContent=lesson||lessonMessage?lessonStatus():challenge?challengeStatus():mission?careerStatus():bestLanding?`Рекорд посадки: ${bestLanding}/100`:'Посадка ещё не оценена';const n=$('navDot'),a=closestAirport(s.x,s.z),[lx,lz]=local(a,s.x,s.z);n.setAttribute('cx',String(clamp(48+lx/6.5,5,91)));n.setAttribute('cy',String(clamp(55+lz/23,5,105)));$('localRwy1').textContent=a.angle?'27':'18';$('localRwy2').textContent=a.angle?'09':'36';const w=$('worldDot'),[mx,mz]=mapXY(s.x,s.z);w.setAttribute('transform',`translate(${mx} ${mz}) rotate(${s.heading/rad})`);let dx=targetAirport.x-s.x,dz=targetAirport.z-s.z,dist=Math.hypot(dx,dz),bearing=(Math.atan2(dx,-dz)/rad+360)%360;$('navText').textContent=`${targetAirport.short} · ${(dist/1000).toFixed(1)} км · ${String(Math.round(bearing)%360).padStart(3,'0')}°`;$('navTarget').textContent='Цель: '+targetAirport.name;updateNavigationHUD();updateChallengeHUD();}
function mapXY(x,z){return [clamp(6+(x+13500)/27000*148,3,157),clamp(6+(z+12500)/25000*137,3,147)];}
function initMap(){let shapes=$('islandShapes');for(const i of islands){let points=[];for(let k=0;k<48;k++){let a=k*2*Math.PI/48,r=landRadius(a);points.push(mapXY(i.x+i.rx*r*Math.cos(a),i.z+i.rz*r*Math.sin(a)).join(','));}let poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');poly.setAttribute('points',points.join(' '));poly.setAttribute('fill',i.name==='Северный'?'#9aacaa':'#71976d');poly.setAttribute('stroke','#b1c8b0');poly.setAttribute('stroke-width','.5');shapes.appendChild(poly);}for(const a of airports){let [x,y]=mapXY(a.x,a.z),g=document.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('transform',`translate(${x} ${y})`);let path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',a.angle?'M-4 0H4':'M0 -4V4');path.setAttribute('stroke','#fff');path.setAttribute('stroke-width','2');g.appendChild(path);let t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x','5');t.setAttribute('y','-4');t.setAttribute('fill','#fff');t.setAttribute('font-size','7');t.textContent=a.short;g.appendChild(t);shapes.appendChild(g);}}
function toggleMap(){mapMode=mapMode==='world'?'local':'world';$('worldMap').classList.toggle('hidden',mapMode!=='world');$('localMap').classList.toggle('hidden',mapMode!=='local');$('mapToggle').textContent=mapMode==='world'?'Аэродром':'Мир';}
function cycleTarget(){if(mission||challenge)return;targetAirport=airports[(airports.indexOf(targetAirport)+1)%airports.length];planRoute();updateHUD();}

function dialog(title,text,button,showRestart){menuView(false);paused=true;keys.clear();releaseStick();rudder=0;brakeHeld=false;$('dialogTitle').textContent=title;$('dialogText').textContent=text;$('start').textContent=button;$('restartDialog').classList.toggle('hidden',!showRestart);$('keys').classList.toggle('hidden',crashed);$('spawnOptions').classList.toggle('hidden',showRestart&&!crashed);$('airportChoice').classList.toggle('hidden',showRestart&&!crashed);$('aircraftChoice').classList.remove('hidden');$('overlay').classList.remove('hidden');}
function fail(text){if(crashed)return;lesson=null;lessonMessage="";finishChallenge(false,text);settleMission(false,text);closeNav();ap.mode='off';crashed=true;dialog('Полёт завершён',text,'Повторить полёт',false);}
function resume(){unlockSound();menuView(false);closeCareer();closeChallenge();closeSchool();closeSettings();if(crashed)reset();started=true;paused=false;$('overlay').classList.add('hidden');last=performance.now();}
function pause(){if(!started||crashed||challengeResult)return;if(paused)resume();else dialog('Пауза','Самолёт остаётся в текущем положении.','Продолжить',true);}
function releaseStick(){releaseAllTouches();}
$('throttle').addEventListener('input',e=>{ap.mode='off';state.throttle=Number(e.target.value)/100;});$('camera').onclick=switchCam;$('cp-engine').onclick=toggleEngine;$('cp-gear').onclick=toggleGear;$('cp-flaps').onclick=cycleFlaps;$('cp-ap').onclick=()=>{if(!paused&&!crashed){setAP(ap.mode==='off'?'hold':'off');updateHUD();}};$('cp-park').onclick=()=>{if(!paused&&!crashed){state.parking=!state.parking;updateHUD();}};$('cp-hud').onclick=toggleCockpitHud;$('flaps').onclick=cycleFlaps;$('gear').onclick=toggleGear;$('engine').onclick=toggleEngine;$('pause').onclick=pause;$('reset').onclick=()=>{reset();resume();};$('start').onclick=()=>{if(!started||crashed||challengeResult)reset('runway',airports.find(a=>a.id===$('airportSelect').value)||airports[0]);resume();};$('mapToggle').onclick=toggleMap;$('navTarget').onclick=cycleTarget;for(const btn of document.querySelectorAll('[data-spawn]'))btn.onclick=()=>{reset(btn.dataset.spawn,airports.find(a=>a.id===$('airportSelect').value)||airports[0]);resume();};$('parking').onclick=()=>{state.parking=!state.parking;updateHUD();};$('restartDialog').onclick=()=>{reset();resume();};
const controlKeys=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyQ','KeyE','KeyC','KeyR','Escape','Space','KeyB','KeyM','KeyN','KeyF','KeyG','KeyI','KeyA','KeyV']);window.addEventListener('keydown',e=>{if(replay){if(e.code==='Escape'){e.preventDefault();closeReplay();}else if(e.code==='Space'){e.preventDefault();$('replayPlay').click();}else if(e.code==='KeyC'&&!e.repeat){e.preventDefault();switchCam();}return;}if(settingsOpen){if(e.code==='Escape'){e.preventDefault();closeSettings();}return;}if(schoolOpen){if(e.code==='Escape'){e.preventDefault();closeSchool();}return;}if(challengeOpen){if(e.code==='Escape'){e.preventDefault();closeChallenge();}return;}if(careerOpen){if(e.code==='Escape'){e.preventDefault();closeCareer();}return;}if(navOpen){if(e.code==='Escape'){e.preventDefault();closeNav();}return;}if(!controlKeys.has(e.code)||e.target.tagName==='SELECT')return;if(e.target.tagName==='INPUT'&&e.code.startsWith('Arrow'))e.target.blur();e.preventDefault();if(e.code==='Escape'&&!e.repeat)pause();else if(e.code==='KeyV'&&!e.repeat)openNav();else if(e.code==='KeyA'&&!e.repeat&&!paused){setAP(ap.mode==='off'?'hold':'off');updateHUD();}else if(e.code==='KeyM'&&!e.repeat)toggleMap();else if(e.code==='KeyN'&&!e.repeat)cycleTarget();else if(e.code==='KeyC'&&!e.repeat)switchCam();else if(e.code==='KeyR'&&!e.repeat)openReplay();else if(e.code==='KeyF'&&!e.repeat)cycleFlaps();else if(e.code==='KeyG'&&!e.repeat)toggleGear();else if(e.code==='KeyI'&&!e.repeat)toggleEngine();else if(e.code==='KeyB'&&!e.repeat&&!paused){state.parking=!state.parking;updateHUD();}else if(!paused)keys.add(e.code);});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();releaseStick();rudder=0;brakeHeld=false;});document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused){closeNav();pause();}});
$('aircraftSelect').addEventListener('change',e=>selectAircraft(e.target.value));$('weatherSelect').addEventListener('change',e=>{chooseWeather(e.target.value,!started);updateHUD();});$('weatherAuto').addEventListener('change',e=>{autoWeather=e.target.checked;weatherElapsed=0;});$('timeSelect').addEventListener('change',e=>{if(e.target.value!=='cycle'){clockRuns=false;simHour=Number(e.target.value);}else clockRuns=true;updateHUD();});
$('navOpen').onclick=openNav;$('navClose').onclick=closeNav;$('routeApply').onclick=applyRoute;$('apHold').onclick=()=>applyAP('hold');$('apRoute').onclick=()=>applyAP('route');$('apOff').onclick=()=>applyAP('off');$('atcDeparture').onclick=()=>atcRequest('departure');$('atcArrival').onclick=()=>atcRequest('arrival');$('atcTraffic').onclick=()=>atcRequest('traffic');$('careerOpen').onclick=openCareer;$('careerClose').onclick=closeCareer;$('contractSelect').addEventListener('change',renderCareer);$('shopSelect').addEventListener('change',renderCareer);$('contractStart').onclick=()=>startContract($('contractSelect').value);$('buyPlane').onclick=()=>{buyPlane($('shopSelect').value);renderCareer();};$('cancelMission').onclick=()=>{settleMission(false,'отменён пилотом');renderCareer();updateHUD();};$('challengeOpen').onclick=openChallenge;$('challengeClose').onclick=closeChallenge;$('challengeSelect').addEventListener('change',renderChallenge);$('challengeStart').onclick=()=>startChallenge($('challengeSelect').value);$('challengeCancel').onclick=()=>{finishChallenge(false,'отменено пилотом');reset('runway',spawnAirport);renderChallenge();};$('freeOpen').onclick=openFree;$('homeCareer').onclick=openCareer;$('homeChallenge').onclick=openChallenge;$('schoolOpen').onclick=openSchool;$('schoolClose').onclick=closeSchool;$('lessonSelect').addEventListener('change',renderSchool);$('lessonStart').onclick=()=>startLesson($('lessonSelect').value);$('settingsOpen').onclick=showSettings;$('pauseSettings').onclick=showSettings;$('settingsClose').onclick=closeSettings;$('homeBack').onclick=showHome;
$('qualitySelect').addEventListener('change',e=>{if(['low','medium','high'].includes(e.target.value))prefs.quality=e.target.value;savePrefs();});$('sensitivitySelect').addEventListener('change',e=>{if([.7,1,1.3].includes(+e.target.value))prefs.sensitivity=+e.target.value;savePrefs();});$('effectsToggle').addEventListener('change',e=>{prefs.effects=e.target.checked;savePrefs();});$('trafficToggle').addEventListener('change',e=>{prefs.traffic=e.target.checked;savePrefs();});
$('audio-enabled').addEventListener('change',e=>{prefs.sound=e.target.checked;if(prefs.sound)unlockSound();savePrefs();syncSoundSettings();});for(const k of ['volume','engineVolume','ambienceVolume','alertVolume'])$('audio-'+k).addEventListener('input',e=>{prefs[k]=clamp(Number(e.target.value)/100,0,1);if(prefs.sound)unlockSound();syncSoundSettings();savePrefs();});document.addEventListener('pointerdown',unlockSound,{passive:true});document.addEventListener('keydown',unlockSound);document.addEventListener('visibilitychange',()=>{if(document.hidden&&soundGraph){audioSet(soundGraph.master.gain,0,soundGraph.ctx,.025);soundLast=null;}});
bindCameraControls();bindInput19();bindReleaseControls();initMap();reset();setCamera(0);showHome();let hudTime=0,drawTime=0;function frame(t){let raw=(t-last)/1000||.016,dt=clamp(raw,0,.1);last=t;if(graphicsLost){requestAnimationFrame(frame);return;}performanceStep(perfState,raw,prefs.quality,prefs.adaptive,(!paused&&!navOpen||!!replay)&&!document.hidden);if(replay){advanceReplay(dt);}else if(!paused&&!navOpen){let n=Math.max(1,Math.ceil(dt/.015));for(let i=0;i<n&&!crashed&&!paused;i++){step(dt/n);recordReplay(dt/n);}}tickSound(dt);drawTime+=dt;if(replay||!paused||drawTime>=.25){render(drawTime);drawTime=0;}hudTime+=dt;if(hudTime>.09){updateHUD();hudTime=0;}requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
