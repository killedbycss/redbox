import * as T from '../vendor/three.module.js';

export function city(m){
  const {w,h,portrait:p,point,depth,place,batch,ball,rod,path,box,solid,floor,random}=m;
  // Close the gaps between girders, spires and wires all the way to the sky.
  const backdrop=new T.PlaneGeometry(w*8,h*8);
  place(backdrop,point(w*.5,h*.5,8));batch('Far skyline');
  const curb=p?843:991;
  floor(()=>curb,1.4);
  const x0=p?47:780,x1=p?210:1100,x2=p?408:1548,x3=p?533:1806;
  const top=p?136:65,base=p?731:837;
  for(let i=0;i<32;i++){
    const x=x3+random()*(w-x3),y=curb-random()*117-25;
    box(x,(y+curb)/2,6.65,32+random()*84,curb-y+23,58);
  }
  for(const [x,y,r] of p?[[638,571,26],[717,604,24],[690,677,21]]:[[2132,600,52],[2351,605,58],[2304,714,45]]){
    box(x,curb-59,5.92,r*2.35,145,98);
    box(x,(y+curb+108)/2,5.89,r*1.35,curb-y-95,54);
    rod([x,y+121,5.84],[x,y,5.84],r*.72,.4,8);
  }
  for(const [x,y] of p?[[635,581],[716,605]]:[[2132,600],[2351,605]]){
    rod([x,y-8,5.75],[x,y+95,5.75],2,5);
    ball(x,y,5.75,4);
  }
  batch('Distant towers');
  const end=p?210:947;
  box((end-200)/2,(curb+257)/2,4.27,end+300,curb-212,260);
  for(let x=-100;x<end;x+=p?97:157){
    box(x,base-307,4.07,13,599,33);
    for(let i=0;i<7;i++)box(x+i*18,base-243,4.12,2,334,14);
  }
  if(!p){
    for(const [x,y,b] of [[81,308,216],[454,193,350],[697,222,167]]){
      box(x,y,4.11,b,97,163,17,0,.2);
      box(x,y+47,4.06,b+67,17,183,4);
      for(const sign of [-1,1])box(x+sign*b*.32,y+87,4.10,23,106,42);
    }
    box(112,111,3.8,335,48,88,11);
    box(455,0,4.04,166,27,83,10);
  }
  const mid=(x1+x2)/2,roof=p?157:34;
  box(mid+22,roof,3.91,p?34:87,69,55,6);
  for(let i=0;i<5;i++)ball(mid+i*10,roof-23,3.89,8,17,8);
  box(mid,(base+roof+143)/2,4.33,x2-x1+70,base-roof-130,190);
  for(const [x,b,y] of [[x0,x1,top],[x2,x3,p?281:173]]){
    const c=(x+b)/2;
    solid([[x,y+43],[c,y],[b,y+51],[b,curb],[x,curb]],3.62,302,4);
    for(let row=0;row<9;row++)for(let col=0;col<7;col++){
      const ww=(b-x)/8,hh=(base-y-211)/9;
      box(x+(col+1)*ww,y+153+row*hh+Math.abs(col-3)*3,3.61,ww*.64,hh*.64,13);
    }
    for(const level of [y+124,base-108,base])box(c,level,3.595,b-x+8,10,26,2);
  }
  box((x0+x3)/2,(base+curb)/2,3.59,x3-x0,curb-base+10,84);
  const arch=(left,right,y,rise,z,t)=>{
    const pts=Array.from({length:25},(_,i)=>[T.MathUtils.lerp(left,right,i/24),y-rise*Math.sin(Math.PI*i/24),z]);
    path(pts,t,32);
    for(let i=1;i<24;i+=2)rod(pts[i],[pts[i][0],y+46,z],t*.22);
    return pts;
  };
  const arc=arch(x1-25,x2+47,roof+165,165,3.95,9);
  solid([...arc.map(([x,y])=>[x,y]),[x2+47,roof+182],[x1-25,roof+182]],4.15,250);
  for(let i=0;i<3;i++){
    const left=x1+i*(x2-x1)/3,right=left+(x2-x1)/3;
    arch(left,right,base-196,45,4.07,6);
    box(left,base-137,4.05,15,274,34);
    for(let j=1;j<=7;j++)box(left+(right-left)*j/8,base-99,4.06,2,151,9);
  }
  for(let x=x0+21;x<x3;x+=p?28:51)box(x,curb-44,3.571,p?15:31,85,11,5);
  batch('Station hall and window mullions');
  const routes=p?[
    [[194,318],[412,217],[620,84],[710,-33]],
    [[200,349],[416,285],[636,212],[808,108]],
    [[200,373],[431,333],[630,259],[815,219]],
    [[200,394],[470,350],[650,317],[820,260]],
    [[200,415],[439,386],[642,365],[824,352]],
    [[200,443],[470,427],[690,421],[828,428]]
  ]:[
    [[1090,285],[1448,175],[1708,73],[1971,-36]],
    [[1090,326],[1480,248],[1985,117],[2352,-42]],
    [[1090,353],[1565,261],[2144,163],[2692,-59]],
    [[1090,381],[1715,279],[2132,229],[2764,85]],
    [[1090,409],[1625,334],[2164,262],[2765,196]],
    [[1090,428],[1683,347],[2264,311],[2759,310]],
    [[1090,452],[1821,410],[2491,407],[2654,465],[2509,524],[1743,634]]
  ];
  routes.forEach((route,i)=>{
    const pts=route.map(([x,y],j)=>[x,y,3.48-.23*j-.012*i]);
    const gap=p?4:7;
    for(const sign of [-1,1])path(pts.map(([x,y,z])=>[x,y+sign*gap,z]),gap*.46);
    const curve=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(x,y,z)));
    for(let k=0;k<48;k++){
      const a=curve.getPoint(k/48),b=curve.getPoint((k+1)/48);
      rod([a.x,a.y-gap,a.z],[b.x,b.y+gap,b.z],1.4);
    }
    if(i===1||i===3)for(let k=0;k<4;k++){
      const a=curve.getPoint(k/4),b=curve.getPoint((k+1)/4);
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      const len=Math.hypot(b.x-a.x,b.y-a.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2-(p?14:23);
      box(x,y,a.z-.13,len-4,p?27:45,55,5,angle);
    }
  });
  if(p){
    path([[205,329,3.2],[392,237,2.89],[598,91,2.62],[681,-8,2.49]],15);
    path([[205,352,3.25],[431,271,2.84],[657,204,2.55],[787,102,2.31]],13);
    path([[208,388,3.2],[443,335,2.86],[677,279,2.59],[778,261,2.48]],11);
    path([[521,602,4],[658,552,4.1],[786,493,4.2]],4);
  }else{
    path([[1090,309,3.15],[1480,184,3],[1714,84,2.9],[1981,-40,2.64]],18);
    path([[1110,345,3.27],[1590,230,2.94],[2110,189,2.63],[2710,115,2.31]],19);
    for(const x of [2196,2644])rod([x,636,4.2],[x,451,4.2],9);
  }
  batch('Suspended railway and carriages');
  for(const dx of [-1,1]){
    const track=p?[[630,867],[524,966],[631,1089],[846,1194]]:[[1980,1074],[1874,1171],[2079,1290],[2810,1486]];
    path(track.map(([x,y],i)=>[x+dx*(i+1)*(p?14:29),y,depth(y)-.001]),p?2:4);
  }
  function tram(x,y,b,a,angle){
    const d=depth(y);
    box(x,y-a*.56,d,b,a*.84,a*.62,10,angle,.24);
    box(x,y-a,d,b+11,a*.09,a*.72,6,angle,.24);
    for(let i=-4;i<=4;i++)box(x+i*b*.103,y-a*.74+i*b*.103*angle,d-.051,b*.078,a*.31,8,2,angle);
    for(const s of [-1,1])ball(x+s*b*.32,y-a*.10,d-.04,a*.10);
  }
  if(p){tram(727,1048,203,160,.12);tram(548,932,117,87,-.08);}
  else{tram(2424,1289,716,323,.10);tram(1824,1096,275,138,-.07);tram(517,1053,351,113,.03);}
  batch('Trams and tracks');
  function wheel(x,y,d,r,yaw){
    const center=point(x,y,d);
    place(new T.TorusGeometry(r*d*.8,r*d*.2,10,32).rotateY(yaw),center);
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5;
      rod([x,y,d],[x+r*.75*Math.cos(yaw)*Math.cos(a),y+r*.75*Math.sin(a),d*(1+.75*r*Math.sin(yaw)*Math.cos(a)/m.f)],r*.036);
    }
    ball(x,y,d,r*.19);
  }
  function car(x,y,b,a,front=false,truck=false){
    const d=depth(y),r=a*.197;
    box(x,y-a*.37,d,b*.89,a*.32,b*.49,a*.09,0,front?-.41:.24);
    box(x-b*.135,y-a*.67,d,b*.60,a*.49,b*.43,a*.055,0,front?-.41:.24);
    box(x+(front?-.11:.24)*b,y-a*.47,d*.942,b*.38,a*.28,a*.36,a*.062);
    for(const sign of [-1,1]){
      const xx=x+sign*b*.33;
      wheel(xx,y-r,d*.925,r,front?1.13:.46);
      ball(x+(front?-.11:.31)*b+sign*b*.17,y-a*.49,d*.87,a*.061);
    }
    const hood=x+(front?-.11:.24)*b;
    box(hood,y-a*.43,d*.90,b*.29,a*.32,a*.17,a*.038,0,front?-.18:.16);
    for(let i=-6;i<=6;i++)box(hood+i*b*.018,y-a*.43,d*.87,1.4,a*.23,4);
    for(const s of [-1,1]){
      const wx=x+s*b*.33;
      const arch=new T.TorusGeometry(r*d*.98,r*d*.09,8,24,Math.PI);
      place(arch.scale(1,1,3).rotateY(front?1.13:.46),point(wx,y-r,d*.925));
      rod([x+s*b*.236,y-a*.57,d*.93],[x+s*b*.238,y-a*.89,d*.975],b*.008);
      if(front)ball(x+s*b*.142,y-a*.88,d*.965,a*.064,a*.083,a*.068);
    }
    if(truck)for(let i=0;i<10;i++)box(x-b*.42+random()*b*.55,y-a*(.83+random()*.2),d-.06,b*.19,a*.24,64,3,random()-.5);
  }
  if(p){
    car(163,1110,237,148);car(106,967,170,114,false,true);car(408,1278,301,283,true);
  }else{
    car(448,1317,597,343);car(902,1168,401,210,false,true);car(1406,1470,591,418,true);
  }
  for(let i=0;i<6;i++)car((p?231:1170)+i*(p?44:86),curb+64+random()*32,p?87:168,p?74:109);
  batch('Motorcars, parcels and spoked wheels');
  for(let i=0;i<30;i++){
    const x=random()*w,y=curb+random()*(p?105:145),d=depth(y),a=(p?44:67)*(1+random()*.52);
    ball(x,y-a*.89,d,a*.096);
    rod([x,y-a*.36,d],[x,y-a*.78,d],a*.163,a*.107);
    for(const s of [-1,1])rod([x,y-a*.45,d],[x+a*s*.10,y,d],a*.052);
  }
  for(let i=0;i<4;i++){
    const x=(p?519:1830)+i*(p?86:233);
    rod([x,curb,4],[x,curb-337,4],3);
    rod([x,curb-319,4],[x+(p?86:233),curb-336,4],1);
  }
  if(p){
    path([[529,592,4],[682,551,3.8],[765,527,3.7]],3);
    rod([577,532,4.2],[577,808,4.2],3);
    rod([636,569,4],[636,647,4],2);
  }else{
    rod([2650,441,4],[2650,694,4],10);
    rod([2195,552,4],[2195,959,4],5);
    for(const [x,y,z] of [[2646,438,4.2],[2144,608,4.4],[2610,370,4.7]]){
      rod([x,y,z],[x-1080,y+165,z+.3],1);
    }
  }
  const dog=p?[576,1247,1.11]:[1710,1434,1.05];
  const [dx,dy,dz]=dog;
  ball(dx,dy,dz,p?31:53,p?15:24,p?14:22,.39);
  ball(dx+(p?28:51),dy+8,dz,p?10:17);
  for(const s of [-1,1]){
    rod([dx+s*18,dy,dz],[dx+s*39,dy+24,dz],6,2);
  }
  batch('Pedestrians and overhead wires');
}
