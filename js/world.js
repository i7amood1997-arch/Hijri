// عالم الهادي: سماء وبحر وقمر محسوبة لحظياً على معالج الرسوم (WebGL2).
// الضوء محاكاة لتشتت الغلاف الجوي، والقمر من خرائط USGS (ملكية عامة)، ودرب التبانة لـ Axel Mellinger.
(function (root) {
  'use strict';
  const VS = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

  // ١) جدول لون السماء لكل زاوية، يُعاد حسابه عند تحرك الشمس
  const LUT = `#version 300 es
  precision highp float;out vec4 o;uniform float uE;
  const float PI=3.14159265,Rg=6360e3,Ra=6460e3;const vec3 bR=vec3(5.8,13.5,33.1)*1e-6,bO=vec3(.65,1.88,.085)*1e-6;const float bM=6.5e-6;
  vec2 isph(vec3 p,vec3 d,float r){float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c;if(h<0.)return vec2(-1.);h=sqrt(h);return vec2(-b-h,-b+h);}
  vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25000.)/15000.));}
  vec3 ext(vec3 d){return exp(-(bR*d.x+bM*vec3(.95,1.25,1.65)*d.y+bO*d.z));}
  void main(){vec2 uv=gl_FragCoord.xy/128.;float az=uv.x*PI,el=uv.y*uv.y*PI*.5;vec3 rd=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),sd=vec3(0.,sin(uE),cos(uE)),ro=vec3(0.,Rg+300.,0.);
   float t1=isph(ro,rd,Ra).y;const int N=26,M=8;vec3 od=vec3(0.),sR=vec3(0.),sM=vec3(0.),ms=vec3(0.);float pt=0.;
   for(int i=0;i<N;i++){float f=(float(i)+1.)/float(N),t=t1*f*f,ds=t-pt,tm=pt+ds*.5;pt=t;vec3 p=ro+rd*tm;float h=length(p)-Rg;vec3 d=dens(h)*ds;od+=d;
    vec3 T=ext(od);vec2 g=isph(p,sd,Rg-600.);float up=dot(normalize(p),sd);
    if(!(g.x>0.)){float l1=isph(p,sd,Ra).y,dl=l1/float(M);vec3 ol=vec3(0.);for(int j=0;j<M;j++){float hh=length(p+sd*dl*(float(j)+.5))-Rg;ol+=dens(max(hh,0.))*dl;}vec3 L=ext(ol)*T;sR+=L*d.x;sM+=L*d.y;}
    ms+=T*d.x*smoothstep(-.16,.35,up)*vec3(.9,1.,1.15);}
   float mu=dot(rd,sd),g=.78,g2=g*g,pR=3./(16.*PI)*(1.+mu*mu),pM=3./(8.*PI)*((1.-g2)*(1.+mu*mu))/((2.+g2)*pow(1.+g2-2.*g*mu,1.5));
   o=vec4(22.*(sR*bR*pR+sM*bM*pM)+22.*ms*bR*.045,1.);}`;

  const COMMON = `
  const float PI=3.14159265;uniform vec2 uR;uniform float uSpec,uMI,uT,uPitch,uYaw,uF,uExp,uNight,uCover;uniform float uDay,uCT;uniform vec3 uSun,uSunC,uMoon,uAmb,uGl,uTop,uHor;uniform sampler2D uLut,uNoise;
  vec3 ray(vec2 fc){vec2 p=(fc-.5*uR)/uR.y;vec3 d=normalize(vec3(p,uF));float c=cos(uPitch),s=sin(uPitch);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);c=cos(uYaw);s=sin(uYaw);return vec3(d.x*c+d.z*s,d.y,d.z*c-d.x*s);}
  vec3 night(vec3 d){float e=max(d.y,0.);vec3 c=mix(vec3(.021,.040,.092),vec3(.0028,.0046,.016),1.-exp(-e*4.2));float m=max(dot(d,uMoon),0.);return c+vec3(.10,.125,.19)*pow(m,60.)*.55+vec3(.05,.07,.13)*pow(m,8.)*.35;}
  vec3 sky(vec3 d){float e=asin(clamp(d.y,0.,1.));float az=acos(clamp(dot(normalize(d.xz+1e-5),normalize(uSun.xz)),-1.,1.));vec3 c=texture(uLut,vec2(az/PI,sqrt(e/(PI*.5)))*.984+.008).rgb*uExp;return c*mix(uHor,uTop,smoothstep(0.,.42,d.y))+night(d)*uNight;}
  float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uNoise,(i+f+.5)/256.).r;}`;

  // ٢) السماء والغيوم والبحر
  const WORLD = `#version 300 es
  precision highp float;out vec4 o;` + COMMON + `
  const mat2 R2=mat2(.8,.6,-.6,.8);
  float fbm(vec2 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*nz(p);p=R2*p*2.07+17.3;a*=.5;}return s;}
  float cl(vec2 p,int n){vec2 w=vec2(uCT*.011,uCT*.004);float b=fbm(p*.55+w,2);vec2 q=p+vec2(fbm(p*1.4-w*2.,3),fbm(p*1.4+9.,3))*.55;float d=fbm(q*1.15+w*3.,n);float x=d+b*.72;return smoothstep(1.03-uCover,1.34-uCover,x)*(.72+.56*(fbm(q*4.6-w*4.,n>4?4:2)-.2));}
  vec4 clouds(vec3 rd,bool hi){if(rd.y<.012)return vec4(0.);vec2 p=rd.xz/(rd.y+.055)*.62;float up=smoothstep(.10,.30,rd.y)*smoothstep(.10,.30,uDay)*.55,nr=1.-.72*exp(-pow(acos(clamp(dot(rd,uSun),-1.,1.))/.085,2.))*step(0.,uSun.y);float d=cl(p,hi?6:4)*(1.-up)*nr;if(d<.004)return vec4(0.);
   vec2 sd=normalize(uSun.xz)*mix(.10,.035,clamp(uSun.y*2.,0.,1.)),md=normalize(uMoon.xz)*.07;float s=0.,m=0.;
   if(hi){for(int i=1;i<=3;i++){s+=cl(p+sd*float(i)*(.7+.33*float(i)),4);}s*=.333;m=uNight>.01?cl(p+md,4):0.;}else s=d;
   float mu=max(dot(rd,uSun),0.),lit=exp(-s*2.6),pow1=.35+1.1*pow(mu,5.)+3.2*pow(mu,48.)*(1.-d*.6);
   vec3 c=uSunC*uExp*lit*pow1*.115*mix(uHor,vec3(1.),.4)+uAmb*(.62-.22*d)*mix(uTop,vec3(1.),.5)+uSunC*uExp*lit*.055*smoothstep(.12,.35,uDay);
   float mm=max(dot(rd,uMoon),0.);c+=uNight*(vec3(.030,.042,.085)*(1.1-d*.5)+vec3(.30,.35,.47)*exp(-m*2.4)*(.05+.5*pow(mm,26.)+1.1*pow(mm,220.)));
   float fade=smoothstep(.012,.15,rd.y);vec3 hz=sky(rd);c=mix(hz,c,fade*.93+.0);float a=1.-exp(-d*3.1);return vec4(c,a*smoothstep(.012,.075,rd.y)*.94);}
  // أمواج: مجموع أمواج أسية بمشتقاتها
  vec3 waves(vec2 p,float t,int n){float fr=1.,ts=1.7,w=1.,sw=0.,it=0.;vec2 dx=vec2(0.);for(int i=0;i<n;i++){vec2 d=vec2(sin(it),cos(it));float x=dot(d,p)*fr+t*ts,v=exp(sin(x)-1.),dv=-v*cos(x);p+=d*dv*w*.32;dx+=d*dv*fr*w;sw+=w;w*=.81;fr*=1.19;ts*=1.07;it+=1232.399963;}return vec3(dx/sw,0.);}
  void main(){vec3 rd=ray(gl_FragCoord.xy);float px=1./(uR.y*uF);
   if(rd.y>0.){vec3 c=sky(rd);vec4 k=clouds(rd,true);c=mix(c,k.rgb,k.a);o=vec4(c,k.a);return;}
   float dist=2.4/max(-rd.y,.0004);vec2 p=rd.xz*dist;vec2 g=waves(p*.62+3.,uT*.95,dist<60.?24:14).xy;float lod=1./(1.+dist*.013);g*=.30*lod;
   float micro=1.;vec3 n=normalize(vec3(g.x,1.,g.y));vec3 r=reflect(rd,n);r.y=abs(r.y)+.004;r=normalize(r);
   float fres=.03+.97*pow(1.-max(dot(n,-rd),0.),5.);fres=mix(fres,.62,smoothstep(60.,900.,dist)*.55);
   vec3 rc=sky(r);vec4 k=clouds(r,false);rc=mix(rc,k.rgb,k.a*.85);
   float rough=mix(520.,90.,smoothstep(8.,260.,dist));vec3 rs=r;float mg=pow(max(dot(rs,uMoon),0.),rough*.8);
   float stretch=smoothstep(-.012,.03,uSun.y);
   vec3 deep=(uAmb*vec3(.05,.16,.22)+uNight*vec3(.0025,.006,.018))*(.55+1.4*max(0.,g.x+g.y+.12));
   vec3 c=rc*fres+deep*(1.-fres);c+=uNight*vec3(.80,.88,1.)*mg*uMI*mix(.85,.34,smoothstep(8.,260.,dist));
   vec3 hz=sky(normalize(vec3(rd.x,.004,rd.z)));c=mix(c,hz*.80,smoothstep(140.,2600.,dist)*.86);vec3 hs=normalize(uGl-rd);float ha=max(dot(n,hs),0.);float gz=pow(ha,mix(760.,230.,smoothstep(5.,160.,dist)))*uSpec*stretch;o=vec4(c,gz*mix(1.25,.85,smoothstep(6.,120.,dist)));}`;

  // ٣) التركيب بدقة الشاشة: النجوم والقمر والشمس، ثم معالجة اللون
  const FINAL = `#version 300 es
  precision highp float;out vec4 o;` + COMMON + `
  uniform sampler2D uW,uMap,uNrm,uMilky;uniform vec4 uMP;uniform vec4 uZ[6];uniform float uZa[6];uniform float uDisc,uPhase,uSpin,uEarth,uGlow,uVeil,uStars,uScrim;uniform vec2 uShoot;uniform float uShootT;uniform float uBeam;uniform vec3 uBeamD;
  vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
  vec3 stars(vec3 d,float px){vec3 c=vec3(0.);for(int L=0;L<2;L++){float S=L==0?46.:105.;vec2 q=vec2(atan(d.x,d.z)*S,d.y*S),i=floor(q);{vec3 h=h3(vec3(i,float(L)*7.+3.));if(h.x>(L==0?.72:.62)){vec2 sp=(i+.04+.92*h3(vec3(i,41.)).xy)/S;float cy=sqrt(max(.02,1.-sp.y*sp.y));vec2 df=vec2((q.x/S-sp.x)*cy,(d.y-sp.y)/cy);float a=length(df)/px;float m=pow(h.y,L==0?7.:9.)*(L==0?2.6:.9)+(L==0?.16:.07);float r=.46+m*.50;float tw=.72+.28*sin(uT*(1.3+h.z*3.4)+h.x*90.);vec3 tint=mix(vec3(.72,.82,1.),vec3(1.,.86,.70),h.z*h.z);c+=tint*m*tw*exp(-a*a/(r*r));if(m>1.1)c+=tint*(m-1.1)*.10*exp(-a*.45);}}}return c;}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 fc=gl_FragCoord.xy;vec3 rd=ray(fc);float px=1./(uR.y*uF);vec4 w=texture(uW,fc/uR);vec3 c=w.rgb;float open=rd.y>0.?1.-w.a:0.;
   vec2 m=(fc-uMP.xy)/uMP.z;float r2=dot(m,m),mr=sqrt(r2);
   if(rd.y>0.){float ns=uStars*open;if(ns>.002&&mr>1.){vec3 sd=d_rot(rd);vec3 mw=texture(uMilky,vec2(atan(sd.x,sd.z)/(2.*PI)+.5,asin(clamp(sd.y,-1.,1.))/PI+.5)).rgb;mw=vec3(pow(dot(mw,vec3(.4,.4,.2))*2.2,1.8));c+=(stars(sd,px)*smoothstep(0.,.22,rd.y)+mw*vec3(.50,.55,.75)*.62*smoothstep(0.,.35,rd.y))*ns*smoothstep(.9,2.6,mr+(1.-uGlow));}
    if(uShootT>0.&&uShootT<1.){vec2 q=fc/uR.y-uShoot;vec2 dir=normalize(vec2(-.86,-.5));float along=dot(q,dir)-uShootT*.42,ac=abs(dot(q,vec2(-dir.y,dir.x)));float tr=smoothstep(-.16,0.,along)*step(along,0.);c+=vec3(.85,.92,1.)*tr*tr*exp(-ac*ac*2.6e6)*1.6*sin(uShootT*PI)*open*uStars;}}
   // القمر
   if(uMP.w>.001){float a=uPhase;vec3 L=normalize(vec3(sin(a),.09*abs(sin(a)),-cos(a)));float ill=.5-.5*cos(a);
    c+=uMP.w*vec3(.80,.86,1.)*uGlow*ill*(.12+.88*uNight)*(.20*exp(-max(mr-1.,0.)*3.4)+.055*exp(-max(mr-1.,0.)*.85))*step(1.,mr)*(rd.y>0.?mix(1.,open,.3):0.);
    float aa=1.5/uMP.z;if(mr<1.+aa){float z=sqrt(max(0.,1.-r2));vec3 N=vec3(m,z);float lon=atan(N.x,N.z)+uSpin,lat=asin(clamp(N.y,-1.,1.));vec2 uv=vec2(lon/PI+.5,lat/PI+.5);
     vec3 al=pow(texture(uMap,uv).rgb,vec3(3.2))*3.0;vec3 tn=texture(uNrm,uv).xyz*2.-1.;vec3 E=normalize(vec3(z,0.,-m.x)+1e-4),U=cross(N,E);vec3 nn=normalize(N*max(tn.z,.2)+(E*tn.x+U*tn.y)*1.55);
     float g=dot(N,L),df=max(dot(nn,L),0.)*smoothstep(-.03,.10,g);float lit=df/(df+max(z,.12))*1.75;lit=mix(df*1.15,lit,.75);
     vec3 mc=al*lit*vec3(1.07,1.0,.91)*1.45+al*vec3(.20,.29,.52)*uEarth*(1.-smoothstep(-.1,.2,g));float cov=1.-smoothstep(1.-aa,1.+aa,mr);
     float day=1.-uNight;vec3 under=mix(c,vec3(0.),cov*min(uMP.w,1.)*max(uNight*.985,min(1.,uVeil*1.12)*.985));float thr=rd.y>0.?mix(1.,open,.62*(1.-uGlow*0.)):0.;c=under+mc*cov*uMP.w*mix(.92,mix(.36,.95,uVeil),day)*(rd.y>0.?max(thr,uVeil):uVeil);}}
   float wm=exp(-pow((uDay-.02)/.16,2.));c*=mix(vec3(1.),vec3(1.06,.93,.90),wm);c=aces(c*1.05);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.13);
   vec2 u=fc/uR;c*=1.-uScrim*.36*smoothstep(.62,1.08,u.y);c*=1.-uScrim*mix(.34,.56,smoothstep(.2,.6,dot(c,vec3(.33))))*smoothstep(.345,.20,u.y);c*=1.-uScrim*.16*smoothstep(.16,0.,abs(u.y-.47));
   
   // نطاقات أفقية خلف النص: نضغط ألمع الدرجات بنعومة على كامل العرض حتى يبقى الأبيض واضحاً نهاراً، ومن غير بقع
   float zm=0.;for(int i=0;i<6;i++){if(uZa[i]<=0.)continue;zm=max(zm,uZa[i]*smoothstep(uZ[i].x-uZ[i].z,uZ[i].x,1.-u.y)*(1.-smoothstep(uZ[i].y,uZ[i].y+uZ[i].w,1.-u.y)));}
   if(mr<=1.)zm*=1.-smoothstep(.2,.7,uMP.w);if(zm>0.){float Y=dot(pow(c,vec3(2.2)),vec3(.2126,.7152,.0722)),t=.080;if(Y>t){float n=t+(Y-t)/(1.+(Y-t)*7.5),q=n/Y;vec3 k=c*pow(q,1./2.2);k*=mix(vec3(1.),vec3(1.10,.86,.84),smoothstep(.04,.34,c.r-c.b)*(1.-q));c=mix(c,k,zm);}
    float dy=smoothstep(.035,.19,uDay)*(rd.y>0.?mix(.15,1.,smoothstep(.03,.20,rd.y)):.8),mx=max(c.r,max(c.g,c.b)),gy=1.-smoothstep(.15,.62,(mx-min(c.r,min(c.g,c.b)))/max(mx,.01));c=mix(c,vec3(dot(c,vec3(.30,.59,.11)))*vec3(.52,1.0,1.66),zm*dy*(.30+.58*gy));}
   // الشمس ولمعتها على الماء تُركّب في الآخر حتى تبقى صافية ولا يطفيها تعتيم النص
   float up=smoothstep(-.085,.012,uSun.y),lo=smoothstep(.15,.0,uSun.y);
   if(up>.001){vec3 hal=mix(vec3(1.,.93,.78),vec3(1.,.62,.28),lo);
    if(rd.y>0.){float SR=.0225,sa=acos(clamp(dot(rd,uSun),-1.,1.)),q=max(sa-SR,0.),ow=mix(1.,open,.08)*up*uDisc*(1.-uVeil);
     float h=.62*exp(-q*42.)+.26*exp(-q*13.)+.10*exp(-q*4.5);c=1.-(1.-c)*(1.-hal*h*ow);
     float disc=1.-smoothstep(SR-px*1.2,SR+px*1.2,sa);c=mix(c,mix(vec3(1.,.99,.95),vec3(1.,.965,.80),lo),disc*uDisc*up);}
    else c=1.-(1.-c)*(1.-hal*min(w.a,1.)*up*uDisc*mix(.66,.24,smoothstep(.015,.11,-rd.y)));}
   // نور القبلة: ذهبي واضح في كل الأوقات
   if(uBeam>.001){float k=min(uBeam*.5,1.),az=abs(rd.x*uBeamD.z-rd.z*uBeamD.x);vec3 B=vec3(1.,.80,.42);
    if(rd.y>0.){float sd=acos(clamp(dot(rd,uBeamD),-1.,1.));float h=.80*exp(-sd*30.)+.34*exp(-sd*8.)+.50*exp(-az*230.)*exp(-abs(rd.y-uBeamD.y)*5.)+.35*exp(-abs(rd.y-uBeamD.y)*330.)*exp(-az*20.);c=1.-(1.-c)*(1.-B*min(h,1.)*mix(.45,1.,k));c=mix(c,vec3(1.,.97,.86),(1.-smoothstep(.010,.0135,sd))*mix(.55,1.,k));}
    else{float sp=exp(-az*az*mix(700.,110.,smoothstep(0.,.35,-rd.y)));c=1.-(1.-c)*(1.-B*sp*k*(.10+.62*smoothstep(.012,.11,dot(w.rgb,vec3(.33))))*mix(.85,.5,smoothstep(0.,.4,-rd.y)));}}
   float gr=fract(sin(dot(fc+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;o=vec4(c+gr*.014,1.);}`.replace('void main(){vec2 fc=gl_FragCoord.xy;vec3 rd=ray(fc);float px=', 'vec3 d_rot(vec3 d){float a=uT*.0016+.9,c=cos(a),s=sin(a);d=vec3(d.x*c-d.y*s,d.x*s+d.y*c,d.z);return vec3(d.x,d.y*.42-d.z*.907,d.z*.42+d.y*.907);}\n  void main(){vec2 fc=gl_FragCoord.xy;vec3 rd=ray(fc);float px=');

  function transmit(el, alt) {           // نفاذ ضوء الشمس حتى ارتفاع الغيوم
    const Rg = 6360e3, Ra = 6460e3, y0 = Rg + alt, sy = Math.sin(el), cy = Math.cos(el), b = y0 * sy, c = y0 * y0 - Ra * Ra, L = -b + Math.sqrt(b * b - c), n = 40; let r = 0, m = 0, oz = 0;
    for (let i = 0; i < n; i++) { const t = L * (i + 0.5) / n, h = Math.max(-2000, Math.hypot(t * cy, y0 + t * sy) - Rg); if (h < -1500) return [0, 0, 0]; const d = L / n; r += Math.exp(-h / 8000) * d; m += Math.exp(-h / 1300) * d; oz += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * d; }
    return [[5.8, .65, 6.2], [13.5, 1.88, 8.1], [33.1, .085, 10.7]].map(function (k) { return 20 * Math.exp(-(k[0] * r + k[2] * m + k[1] * oz) * 1e-6); });
  }
  const lerpT = function (T, x) { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i], t = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t; } return T[T.length - 1][1]; };
  const D = Math.PI / 180;
  // تلوين السماء حسب الوقت: [ارتفاع الضوء، الأعلى، الأفق]. الصباح وردي وبارد، والعصر ذهبي ودافئ
  const AM = [[-18, 1, 1, 1, 1, 1, 1], [-10, .84, .92, 1.24, 1.16, .82, 1.16], [-4, .92, .86, 1.18, 1.16, .82, 1.08], [0, .80, .84, 1.34, 1.20, .84, .92], [4, .62, .92, 1.42, 1.12, .93, .90], [12, .60, 1.02, 1.30, .96, .96, 1.18], [24, .66, .95, 1.20, .76, .92, 1.36], [90, .62, .92, 1.24, .74, .92, 1.38]];
  const PM = [[-18, 1, 1, 1, 1, 1, 1], [-10, .90, .84, 1.24, 1.02, .82, 1.12], [-5, 1.0, .74, 1.20, 1.24, .72, .92], [-1, .98, .76, 1.20, 1.28, .76, .62], [3, .78, .82, 1.30, 1.24, .88, .66], [9, .66, .92, 1.34, 1.16, .99, .80], [17, .64, .95, 1.24, 1.10, .95, 1.04], [26, .66, .95, 1.20, .76, .92, 1.36], [90, .62, .92, 1.24, .74, .92, 1.38]];
  function grade(el, pm) {
    const at = function (T) { let i = 1; while (i < T.length - 1 && el > T[i][0]) i++; const a = T[i - 1], b = T[i], t = Math.max(0, Math.min(1, (el - a[0]) / (b[0] - a[0]))); return a.map(function (v, k) { return v + (b[k] - v) * t; }); };
    const a = at(AM), b = at(PM), m = pm || 0, v = a.map(function (x, i) { return x + (b[i] - x) * m; }); return [v.slice(1, 4), v.slice(4, 7)];
  }

  function World(cv, base) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    const prog = function (fs) {
      const p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { const h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: u };
    };
    const pL = prog(LUT), pW = prog(WORLD), pF = prog(FINAL); gl.bindVertexArray(gl.createVertexArray());
    const tex = function (wrap, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    const target = function () { return { t: tex(gl.CLAMP_TO_EDGE), f: gl.createFramebuffer(), w: 0, h: 0 }; };
    const size = function (T, w, h) { if (T.w === w && T.h === h) return; T.w = w; T.h = h; gl.bindTexture(gl.TEXTURE_2D, T.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.t, 0); };
    const tL = target(), tW = target(); size(tL, 128, 128);
    const nT = tex(gl.REPEAT), nd = new Uint8Array(256 * 256 * 4); let s = 7; for (let i = 0; i < nd.length; i++) nd[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 256;
    gl.bindTexture(gl.TEXTURE_2D, nT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, nd);
    const load = function (f, wrap) { const t = tex(wrap || gl.CLAMP_TO_EDGE, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255, 255])); return { t: t, ok: new Promise(function (res) { const i = new Image(); i.onload = function () { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); res(); }; i.onerror = res; i.src = (base || '') + f; }) }; };
    const map = load('moon.jpg'), nrm = load('moon-n.jpg'), mil = load('milky.jpg', gl.REPEAT);
    const W = {
      ready: Promise.all([map.ok, nrm.ok, mil.ok]), scale: 1.45, quality: 1, F: 0.95,
      // حالة المشهد: sunEl/sunAz بالدرجات، moon بإحداثيات الشاشة (نسبة من العرض والارتفاع)
      s: { sunEl: 30, sunAz: 0, pitch: 0.172, yaw: 0, cover: 0.40, moon: { x: 0.25, y: 0.18, r: 0.068, a: 1 }, phase: 0.4, spin: 0, glow: 1, scrim: 1, beam: 0, beamAz: 0, shoot: [0.3, 0.9], shootT: 0 },
      resize: function (w, h, dpr) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); this.w = w; this.h = h; },
      dir: function (x, y) { const X = (x - 0.5) * cv.width / cv.height, Y = 0.5 - y, l = Math.hypot(X, Y, W.F), c = Math.cos(W.s.pitch), sn = Math.sin(W.s.pitch), d = [X / l, (Y * c + W.F * sn) / l, (W.F * c - Y * sn) / l], cy = Math.cos(W.s.yaw), sy = Math.sin(W.s.yaw); return [d[0] * cy + d[2] * sy, d[1], d[2] * cy - d[0] * sy]; },
      render: function (time) {
        const S = W.s, cw = cv.width, ch = cv.height, LE = S.lightEl == null ? S.sunEl : S.lightEl, ll = LE * D, el = S.sunEl * D, az = S.sunAz * D, sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
        const exp = Math.pow(2, lerpT([[-20, 3.6], [-12, 4.1], [-7, 3.35], [-4, 2.05], [-1.5, 0.6], [1, -0.85], [5, -2.0], [12, -2.8], [24, -3.05], [90, -3.1]], LE));
        const ng = lerpT([[-15, 1], [-10, 0.78], [-5, 0.22], [-1.5, 0.03], [0, 0]], LE), stars = lerpT([[-14, 1], [-8, 0.55], [-3.5, 0.06], [-1, 0]], LE);
        const sc = transmit(Math.max(ll, -4 * D), 5200), k = lerpT([[-5, 0], [-2.5, 0.5], [0, 1]], LE), gs = transmit(Math.max(ll, -0.3 * D), 200), amb = lerpT([[-13, 0], [-8, 0.012], [-4, 0.05], [0, 0.12], [6, 0.24], [20, 0.44], [90, 0.56]], LE);
        const warm = lerpT([[-6, 0.2], [0, 1], [9, 0.25], [25, 0]], LE), am = [amb * (0.62 + 0.5 * warm), amb * (0.78 + 0.02 * warm), amb * (1.05 - 0.12 * warm)];
        const G = grade(LE, S.pm), ge = Math.min(Math.max(el, el > -1 * D ? 2.6 * D : el), 8.5 * D), gd = [Math.sin(az) * Math.cos(ge), Math.sin(ge), Math.cos(az) * Math.cos(ge)];
        S.moon.ly = S.moon.ly || 0.5; const md = W.dir(S.moon.lx == null ? S.moon.x : S.moon.lx, S.moon.ly == null ? S.moon.y : S.moon.ly);
        gl.disable(gl.BLEND);
        gl.useProgram(pL.p); gl.bindFramebuffer(gl.FRAMEBUFFER, tL.f); gl.viewport(0, 0, 128, 128); gl.uniform1f(pL.u.uE, ll); gl.drawArrays(gl.TRIANGLES, 0, 3);
        const q = W.scale * W.quality, ww = Math.max(2, Math.round(W.w * q)), wh = Math.max(2, Math.round(W.h * q)); size(tW, ww, wh);
        const set = function (P, w, h, sunC) {
          const u = P.u; gl.useProgram(P.p); gl.uniform2f(u.uR, w, h); gl.uniform1f(u.uT, time); gl.uniform1f(u.uPitch, S.pitch); gl.uniform1f(u.uYaw, S.yaw); gl.uniform1f(u.uF, W.F); gl.uniform1f(u.uExp, exp); gl.uniform1f(u.uNight, ng); if (u.uCover) gl.uniform1f(u.uCover, S.cover); if (u.uSpec) gl.uniform1f(u.uSpec, S.spec == null ? 1 : S.spec); if (u.uMI) gl.uniform1f(u.uMI, (S.mi == null ? 1 : S.mi) * (0.1 + 0.9 * (0.5 - 0.5 * Math.cos(S.phase * 2 * Math.PI))));
          gl.uniform3fv(u.uSun, sun); gl.uniform1f(u.uDay, Math.sin(ll)); if (u.uGl) gl.uniform3fv(u.uGl, gd); if (u.uTop) { gl.uniform3fv(u.uTop, G[0]); gl.uniform3fv(u.uHor, G[1]); } if (u.uCT) gl.uniform1f(u.uCT, time + (S.drift || 0)); gl.uniform3fv(u.uSunC, sunC); gl.uniform3fv(u.uMoon, md); if (u.uAmb) gl.uniform3fv(u.uAmb, am); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tL.t); gl.uniform1i(u.uLut, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nT); if (u.uNoise) gl.uniform1i(u.uNoise, 1);
        };
        set(pW, ww, wh, sc.map(function (v) { return v * k; })); gl.bindFramebuffer(gl.FRAMEBUFFER, tW.f); gl.viewport(0, 0, ww, wh); gl.drawArrays(gl.TRIANGLES, 0, 3);
        set(pF, cw, ch, gs); const u = pF.u, M = S.moon;
        [[tW.t, 'uW'], [map.t, 'uMap'], [nrm.t, 'uNrm'], [mil.t, 'uMilky']].forEach(function (x, i) { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, x[0]); gl.uniform1i(u[x[1]], 2 + i); });
        gl.uniform4f(u.uMP, M.x * cw, (1 - M.y) * ch, M.r * ch, M.a); const zz = new Float32Array(24), za = new Float32Array(6); (S.zones || []).slice(0, 6).forEach(function (z, i) { zz.set(z.slice(0, 4), i * 4); za[i] = z[4]; }); gl.uniform4fv(u['uZ[0]'], zz); gl.uniform1fv(u['uZa[0]'], za);
        gl.uniform1f(u.uDisc, S.disc == null ? 1 : S.disc); gl.uniform1f(u.uPhase, S.phase * 2 * Math.PI); gl.uniform1f(u.uSpin, S.spin); gl.uniform1f(u.uEarth, 0.10 + 0.05 * ng); gl.uniform1f(u.uGlow, S.glow); gl.uniform1f(u.uVeil, S.solid || 0); gl.uniform1f(u.uStars, stars); gl.uniform1f(u.uScrim, S.scrim);
        gl.uniform2f(u.uShoot, S.shoot[0], S.shoot[1]); gl.uniform1f(u.uShootT, S.shootT); gl.uniform1f(u.uBeam, S.beam); const be = 0.075, bl = Math.sqrt(1 + be * be); gl.uniform3f(u.uBeamD, Math.sin(S.beamAz) / bl, be / bl, Math.cos(S.beamAz) / bl);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.drawArrays(gl.TRIANGLES, 0, 3);
        return { sun: sun, night: ng, exp: exp };
      }
    };
    return W;
  }
  // ارتفاع الشمس الحقيقي (بالدرجات) لساعة معيّنة
  World.sunElevation = function (hour, noon, lat, doy) { const dec = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365.25) * D, H = (hour - noon) * 15 * D, p = lat * D; return Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H)) / D; };
  root.World = World;
})(window);
