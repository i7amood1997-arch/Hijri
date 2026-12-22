// ===== noise =====
function hash(x,y,z){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647-1274126177);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function vn(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let u=x-X,v=y-Y,w=z-Z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const l=(a,b,t)=>a+(b-a)*t;return l(l(l(hash(X,Y,Z),hash(X+1,Y,Z),u),l(hash(X,Y+1,Z),hash(X+1,Y+1,Z),u),v),l(l(hash(X,Y,Z+1),hash(X+1,Y,Z+1),u),l(hash(X,Y+1,Z+1),hash(X+1,Y+1,Z+1),u),v),w);}
function fbm(x,y,z,o){let s=0,a=.5,t=0;for(let i=0;i<o;i++){s+=a*vn(x,y,z);t+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03;}return s/t;}
const sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);};
// ===== realistic moon =====
const craters=[];(function(){let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<150;i++){const a=r()*6.283,z=r()*2-1,q=Math.sqrt(1-z*z);craters.push([q*Math.cos(a),q*Math.sin(a),z,.018+Math.pow(r(),3.2)*.13]);}})();
function moon(cv,px,day,o){o=o||{};const S=px*2;cv.width=cv.height=S;cv.style.width=cv.style.height=px+'px';const g=cv.getContext('2d'),im=g.createImageData(S,S),D=im.data;
 const D0=Math.min(27.4,Math.max(2,day)),ph=2*Math.PI*(D0-.5)/29.53,lx=Math.sin(ph),lz=-Math.cos(ph),ly=-.12;const R=S/2-1.5;const det=px>44;const tint=o.tint||[255,246,228],dark=o.dark||[40,48,78],ea=o.earth==null?.10:o.earth;
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=(i-S/2+.5)/R,y=(j-S/2+.5)/R,r2=x*x+y*y;if(r2>1.03)continue;const z=Math.sqrt(Math.max(0,1-r2));let nx=x,ny=y,nz=z,alb=.94;
  if(det){const m=fbm(x*1.7+4,y*1.7+1,z*1.7+7,4);alb-=.36*sm(.47,.64,m);alb-=.12*(fbm(x*9,y*9,z*9,3)-.5);
   const e=.012,k=px>120?20:13;const b0=fbm(x*k,y*k,z*k,3);nx+=(b0-fbm((x+e)*k,y*k,z*k,3))*.9;ny+=(b0-fbm(x*k,(y+e)*k,z*k,3))*.9;
   for(const c of craters){const dx=x-c[0],dy=y-c[1],dz=z-c[2],d=Math.sqrt(dx*dx+dy*dy+dz*dz)/c[3];if(d<1.35){const s=d<1?-.55*d*d*d:.75*(1.35-d);const l=Math.max(.001,Math.hypot(dx,dy));nx+=dx/l*s*.8;ny+=dy/l*s*.8;if(d<.8)alb-=.05;}}}
  const nl=Math.hypot(nx,ny,nz),df=(nx*lx+ny*ly+nz*lz)/nl;const geo=x*lx+y*ly+z*lz;let L=Math.pow(Math.max(0,df),.62)*sm(-.05,.16,geo);L=L*alb*(.9+.1*z)*1.16;
  const a=Math.max(0,Math.min(1,(1-Math.sqrt(r2))*R+.5));const k=(j*S+i)*4;const lit=sm(0,.25,L);
  for(let q=0;q<3;q++)D[k+q]=Math.min(255,tint[q]*L*1.08+dark[q]*(1-lit));D[k+3]=255*a*(o.dim==null?Math.max(lit,ea*1.0+lit):Math.max(lit,o.dim));}
 g.putImageData(im,0,0);}
// ===== helpers =====
function setup(cv,w,h){const k=2;cv.width=w*k;cv.height=h*k;cv.style.width=w+'px';cv.style.height=h+'px';const g=cv.getContext('2d');g.scale(k,k);return g;}
function grain(cv,amt){const g=cv.getContext('2d'),w=cv.width,h=cv.height,im=g.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*amt;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}g.putImageData(im,0,0);}
function lin(g,x0,y0,x1,y1,st){const G=g.createLinearGradient(x0,y0,x1,y1);st.forEach(s=>G.addColorStop(s[0],s[1]));return G;}
function rad(g,x,y,r,st){const G=g.createRadialGradient(x,y,0,x,y,r);st.forEach(s=>G.addColorStop(s[0],s[1]));return G;}
function stars(g,w,h,n,seed,al){let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){const x=r()*w,y=Math.pow(r(),1.5)*h,q=.35+Math.pow(r(),4)*1.1;g.fillStyle='rgba(255,255,255,'+(al*(.25+r()*.75)*(1-y/h))+')';g.beginPath();g.arc(x,y,q,0,7);g.fill();}}
// ===== skies =====
function sky(cv,w,h,kind){const g=setup(cv,w,h),hz=h*(kind==='night'?1:.665);
 const K={dusk:[[0,'#141b45'],[.32,'#2f2c66'],[.6,'#633f7a'],[.8,'#b25f7b'],[.92,'#eb9a7c'],[1,'#fbcf9b']],dawn:[[0,'#0a1a3c'],[.36,'#143362'],[.64,'#2f5f88'],[.83,'#7ba3ab'],[.94,'#e2c5a4'],[1,'#f6dcae']],day:[[0,'#154a8c'],[.4,'#2463a4'],[.72,'#3f82b8'],[.9,'#86b6d2'],[1,'#d3e4ea']],night:[[0,'#050817'],[.45,'#0b1230'],[1,'#1a2450']]}[kind];
 g.fillStyle=lin(g,0,0,0,hz,K);g.fillRect(0,0,w,hz+1);if(kind!=='day')stars(g,w,hz*.62,kind==='night'?210:80,kind==='dawn'?77:5,kind==='night'?.8:.7);
 if(kind!=='night'){const sx=kind==='dusk'?w*.2:kind==='day'?w*.5:w*.78;
  g.fillStyle=rad(g,sx,hz,w*.85,kind==='dusk'?[[0,'rgba(255,226,170,.85)'],[.25,'rgba(255,178,120,.4)'],[1,'rgba(255,140,110,0)']]:[[0,'rgba(255,240,205,.85)'],[.3,'rgba(255,214,160,.35)'],[1,'rgba(255,210,170,0)']]);if(kind==='day')g.fillStyle=rad(g,sx,hz,w*.9,[[0,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);g.fillRect(0,0,w,hz);
  // soft cloud bands
  g.save();g.filter='blur(7px)';let s=kind==='dusk'?31:91;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<13;i++){const y=hz*(.68+r()*.29),x=r()*w,ww=70+r()*200,hh=1.5+r()*5;g.fillStyle=kind==='dusk'?(i%2?'rgba(255,190,150,.30)':'rgba(96,50,100,.30)'):kind==='day'?'rgba(255,255,255,.28)':(i%2?'rgba(255,238,214,.32)':'rgba(40,82,116,.26)');g.beginPath();g.ellipse(x,y,ww,hh,0,0,7);g.fill();}g.restore();
  // sea
  const S=kind==='dusk'?[[0,'#d98f7c'],[.05,'#8c5475'],[.26,'#3d2f61'],[1,'#12143a']]:kind==='day'?[[0,'#9cc3d4'],[.06,'#4f93b6'],[.3,'#256a9b'],[1,'#0f3f74']]:[[0,'#dcc7a8'],[.05,'#7f9ea6'],[.26,'#2a5779'],[1,'#0a1c3e']];
  g.fillStyle=lin(g,0,hz,0,h,S);g.fillRect(0,hz,w,h-hz);
  g.save();g.beginPath();g.rect(0,hz,w,h-hz);g.clip();for(let i=0;i<150;i++){const t=Math.pow(r(),1.7),y=hz+1+t*(h-hz)*.62,sp=8+t*60;const x=sx+(r()+r()-1)*sp*1.6;g.fillStyle=(kind==='dusk'?'rgba(255,214,164,':'rgba(255,240,214,')+(.42*(1-t)+.03)+')';g.beginPath();g.ellipse(x,y,5+t*26*r()+4,.5+t*1.1,0,0,7);g.fill();}g.restore();
  g.fillStyle='rgba(255,240,215,.45)';g.fillRect(0,hz-.5,w,.8);}
 grain(cv,7);}
// ===== orb (soft gradient sphere) =====
function orb(cv,d,c,o){o=o||{};const p=d*.5,w=d+p*2,g=setup(cv,w,w),r=d/2,m=w/2;cv.style.margin=(-p)+'px';
 if(o.glow!==0){g.fillStyle=rad(g,m,m+r*.12,r*1.95,[[0,c[1]+(o.glow||'55')],[.5,c[1]+'22'],[1,c[1]+'00']]);g.fillRect(0,0,w,w);}
 g.save();g.beginPath();g.arc(m,m,r,0,7);g.clip();g.fillStyle=lin(g,m+r*.7,m-r,m-r*.7,m+r,[[0,c[0]],[.52,c[1]],[1,c[2]]]);g.fillRect(0,0,w,w);
 g.filter='blur('+r*.24+'px)';g.fillStyle=c[3]||c[0];g.beginPath();g.ellipse(m+r*.42,m-r*.5,r*.62,r*.42,.6,0,7);g.fill();g.globalAlpha=.75;g.fillStyle=c[2];g.beginPath();g.ellipse(m-r*.6,m+r*.62,r*.8,r*.46,.6,0,7);g.fill();g.restore();
 const im=g.getImageData(0,0,w*2,w*2),q=im.data;for(let i=0;i<q.length;i+=4)if(q[i+3]>200){const n=(Math.random()-.5)*9;q[i]+=n;q[i+1]+=n;q[i+2]+=n;}g.putImageData(im,0,0);}
// ===== occasion art =====
function arch(g,cx,b,w,h){const x=w/2,t=b-h,s=t+w*.62;g.beginPath();g.moveTo(cx-x,b+4);g.lineTo(cx-x,s);g.bezierCurveTo(cx-x,s-w*.34,cx-x*.42,t+w*.13,cx,t);g.bezierCurveTo(cx+x*.42,t+w*.13,cx+x,s-w*.34,cx+x,s);g.lineTo(cx+x,b+4);g.closePath();}
function dome(g,cx,b,r){g.beginPath();g.moveTo(cx-r*.86,b);g.bezierCurveTo(cx-r*1.22,b-r*.62,cx-r*.72,b-r*1.28,cx,b-r*1.62);g.bezierCurveTo(cx+r*.72,b-r*1.28,cx+r*1.22,b-r*.62,cx+r*.86,b);g.closePath();}
function art(cv,w,h,k){const g=setup(cv,w,h);const sh=(c,b,x,y)=>{g.shadowColor=c;g.shadowBlur=b*2;g.shadowOffsetX=x*2;g.shadowOffsetY=y*2;};
 if(k==='ali'){ // باب من نور
  g.fillStyle=lin(g,0,0,w*.4,h,[[0,'#0d4a3e'],[1,'#052721']]);g.fillRect(0,0,w,h);const C=[['#125b4b','#0a3a31'],['#1c7460','#0f4b3d'],['#3a9276','#1a6350'],['#7fb488','#3f8268'],['#cfd79a','#8bb07a'],['#f8e9b4','#e9c876']];const n=C.length;
  for(let i=0;i<n;i++){const t=i/(n-1),aw=w*(1.12-.86*Math.pow(t,.86)),ah=h*(1.0-.52*t);sh('rgba(2,24,19,.5)',15-9*t,0,-2);arch(g,w/2,h,aw,ah);g.fillStyle=lin(g,0,h-ah,0,h,[[0,C[i][0]],[1,C[i][1]]]);g.fill();}
  sh('transparent',0,0,0);g.globalCompositeOperation='screen';g.fillStyle=rad(g,w/2,h*.8,w*.72,[[0,'rgba(255,238,180,.75)'],[.35,'rgba(255,220,140,.25)'],[1,'rgba(255,220,140,0)']]);g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';}
 if(k==='zaynab'){ // قبة وستر الليل
  g.fillStyle=lin(g,0,0,0,h,[[0,'#1a0d1c'],[.6,'#4b1a30'],[1,'#8a3340']]);g.fillRect(0,0,w,h);g.fillStyle=rad(g,w*.5,h*.86,w*.75,[[0,'rgba(244,150,110,.75)'],[.45,'rgba(200,80,80,.28)'],[1,'rgba(200,80,80,0)']]);g.fillRect(0,0,w,h);
  sh('rgba(20,4,14,.6)',14,0,0);g.fillStyle=lin(g,w*.25,h*.4,w*.8,h,[[0,'#5b2238'],[1,'#240c1d']]);dome(g,w*.5,h*.88,w*.27);g.fill();g.fillRect(w*.5-.8,h*.88-w*.27*1.62-w*.07,1.6,w*.08);
  g.fillStyle='#1c0918';g.fillRect(0,h*.88,w,h);sh('rgba(10,2,8,.7)',18,0,0);
  for(let s=-1;s<=1;s+=2)for(let i=0;i<4;i++){const x=s<0?0:w,q=w*(.44-.1*i)*-s;g.fillStyle=lin(g,x,0,x+q,0,[[0,['#2c1024','#371329','#42162d','#4d1a31'][3-i]],[1,['#3a142a','#471830','#561d36','#66233d'][3-i]]]);g.beginPath();g.moveTo(x,-20);g.lineTo(x+q*1.25,-20);g.bezierCurveTo(x+q*1.2,h*.3,x+q*.55,h*.55,x+q*.42,h+20);g.lineTo(x,h+20);g.closePath();g.fill();}}
 if(k==='mabath'){ // جبل النور
  g.fillStyle=lin(g,0,0,0,h,[[0,'#101a4a'],[.42,'#3e4597'],[.72,'#c98bb0'],[1,'#ffd9a0']]);g.fillRect(0,0,w,h);stars(g,w,h*.45,60,9,.9);g.fillStyle=rad(g,w*.56,h*.55,w*.62,[[0,'rgba(255,247,214,1)'],[.1,'rgba(255,232,176,.85)'],[.42,'rgba(255,200,150,.3)'],[1,'rgba(255,200,150,0)']]);g.fillRect(0,0,w,h);
  const M=[['#8a7ab8','#d6a0b4',.60,.30,3],['#5a5aa3','#8f74a8',.70,.24,8],['#33397c','#544f8e',.80,.20,5],['#141b4b','#242a63',.90,.15,2]];M.forEach((m,i)=>{sh('rgba(255,220,190,.18)',10,0,-2);g.beginPath();g.moveTo(-10,h+10);for(let x=-10;x<=w+10;x+=2){const u=x/w;let y=h*m[2]-h*m[3]*.62*Math.exp(-Math.pow((u-[.56,.2,.86,.36][i])/[.2,.3,.3,.42][i],2))-h*.05*(fbm(u*4+m[4]*7,m[4],1,4)-.5);g.lineTo(x,y);}g.lineTo(w+10,h+10);g.closePath();g.fillStyle=lin(g,0,h*(m[2]-.25),0,h*(m[2]+.2),[[0,m[0]],[1,m[1]]]);g.fill();});}
 if(k==='kadhim'){ // قبتا الكاظمية
  g.fillStyle=lin(g,0,0,0,h,[[0,'#0c1220'],[.65,'#22324c'],[1,'#52627a']]);g.fillRect(0,0,w,h);stars(g,w,h*.6,50,21,.7);g.fillStyle=rad(g,w*.5,h*.9,w*.8,[[0,'rgba(226,190,130,.6)'],[1,'rgba(226,190,130,0)']]);g.fillRect(0,0,w,h);
  [[.3,.9,.25,'#a98a55','#3c3a42'],[.68,.95,.31,'#d9b06a','#5a4a40']].forEach(q=>{sh('rgba(5,8,18,.7)',14,0,0);g.fillStyle=lin(g,w*(q[0]-q[2]),0,w*(q[0]+q[2]),0,[[0,q[4]],[.62,q[3]],[1,q[4]]]);dome(g,w*q[0],h*q[1],w*q[2]);g.fill();});g.fillStyle='#0a101d';g.fillRect(0,h*.92,w,h);}
 if(k==='husayn'){g.fillStyle=lin(g,0,0,w,h,[[0,'#f3b45f'],[.5,'#e3745a'],[1,'#8d2b4c']]);g.fillRect(0,0,w,h);for(let i=0;i<6;i++){const r=w*(.62-.09*i);sh('rgba(110,24,40,.32)',12,0,2);g.fillStyle=['#d4615a','#de7a5b','#e9955f','#f1b06a','#f8cb82','#fff0c2'][i];g.beginPath();g.arc(w*.5,h*.98,r,0,7);g.fill();}}
 sh('transparent',0,0,0);grain(cv,10);}
