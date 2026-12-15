import * as T from '../vendor/three.module.js';

// Local +Z follows the walk. Keep the final exchange in a clearing.
export function createForest(){
  const root=new T.Group();
  let seed=213;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  // The plaster grain and pools of light stay fixed in the clearing
  // while the camera moves from the long shot into the close-up.
  const grain=`
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float plaster(vec2 p){
      vec2 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y)-.5;
    }`;
  const fadeIn={value:0};
  const ground=new T.Mesh(new T.PlaneGeometry(220,220),new T.ShaderMaterial({
    uniforms:{fadeIn},toneMapped:false,
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xy*vec2(1.,-1.)+vec2(0.,24.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;uniform float fadeIn;
      ${grain}
      void main(){
        float dist=length(vec2(p.x,max(0.,abs(p.y-24.)-24.)));
        float light=exp(-.016*p.x*p.x);
        float stripe=p.y-.63*p.x;
        float windowLight=.5+.5*cos(stripe*.82+.4*sin(stripe*.3));
        float tooth=plaster(p*3.)*.035+plaster(p*21.)*.041;
        vec3 c=mix(vec3(.34,.455,.61),vec3(1.16,1.025,.83),light*(.55+.45*windowLight));
        c+=tooth+.045*plaster(p*.46);
        float arch=abs(fract(stripe/7.66)-.5);
        float pane=1.-smoothstep(.009,.031,abs(arch-.249));
        c+=vec3(.46,.38,.21)*pow(windowLight,5.)*light;
        c*=1.-.13*pane*light;
        c+=vec3(.19,.18,.16)*exp(-.062*abs(p.x))*smoothstep(28.,42.,p.y);
        c=mix(c,vec3(.89,.918,.946),smoothstep(14.,48.,dist));
        gl_FragColor=vec4(mix(vec3(1.),c,fadeIn),1.);
        #include <colorspace_fragment>
      }`
  }));
  ground.position.z=24;
  ground.rotation.x=-Math.PI/2;
  root.add(ground);
  const sky=new T.Mesh(new T.SphereGeometry(160,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{fadeIn},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=mat3(modelMatrix)*position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+ray,1.);
      }`,
    fragmentShader:`varying vec3 ray;uniform float fadeIn;
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(vec3(.89,.918,.946),vec3(.245,.375,.56),smoothstep(0.,.51,d.y));
        // A distant clerestory dissolved into the fog above the grove.
        float angle=atan(d.x,d.z);
        vec2 bay=vec2(fract(angle*7.639437)-.5,d.y*5.);
        float radius=length(vec2(bay.x,max(0.,bay.y-.89)));
        float light=1.-smoothstep(.375,.49,radius);
        float frame=1.-smoothstep(.002,.022,abs(bay.x));
        float sill=smoothstep(.008,.18,d.y);
        c+=vec3(.35,.31,.217)*light*sill*(1.-.43*frame);
        c-=vec3(.096,.09,.078)*sill*(1.-smoothstep(.004,.046,abs(radius-.48)));
        float rays=pow(.5+.5*cos(48.*angle-18.*d.y),4.);
        c+=vec3(.22,.17,.10)*rays*smoothstep(-.025,.18,d.y);
        float glow=pow(max(0.,dot(d,normalize(vec3(.9,.31,-.24)))),5.);
        gl_FragColor=vec4(mix(vec3(1.),c+glow*smoothstep(0.,.23,d.y)*vec3(.72,.54,.30),fadeIn),1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-5;root.add(sky);
  const bark=new T.MeshStandardMaterial({color:0xebeae6,roughness:.88,transparent:true});
  bark.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 grove;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      grove=(instanceMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='varying vec3 grove;\n'+grain+'\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uv=vec2(grove.x+.82*grove.z,grove.y);
        float fibre=plaster(uv*vec2(11.,1.5))+.45*plaster(uv*vec2(43.,6.));
        diffuseColor.rgb*=.96+.14*fibre+.07*plaster(uv*5.);
        diffuseColor.rgb*=.72+.28*smoothstep(0.,1.7,grove.y);`)
      .replace('#include <opaque_fragment>',`
        float distanceToTree=length(vViewPosition);
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);
        float shaft=pow(.5+.5*cos((grove.z-.63*grove.x+grove.y*.37)*.82),5.);
        outgoingLight=mix(outgoingLight*vec3(.68,.76,.94),vec3(1.5,1.38,1.17),.17+.38*shaft);
        outgoingLight+=vec3(1.6,1.38,1.)*(.17+shaft*.83+edge*1.6);
        diffuseColor.a*=smoothstep(5.,14.,distanceToTree)*(1.-smoothstep(25.,46.,distanceToTree));
        #include <opaque_fragment>`);
  };
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{fadeIn},
    vertexShader:`varying vec2 p;varying float depth;
      void main(){
        p=uv-.5;
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=-eye.z;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec2 p;varying float depth;uniform float fadeIn;
      void main(){
        float a=exp(-dot(p,p)*20.)*(1.-smoothstep(23.,43.,depth));
        gl_FragColor=vec4(.13,.21,.32,.30*a*fadeIn);
        #include <colorspace_fragment>
      }`
  });
  const pads=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade,120);
  root.add(pads);
  // Thin illuminated haze between the trunks. Each sheet falls off
  // towards the floor and is stationary in the grove during the camera arc.
  const haze=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{fadeIn},
    vertexShader:`varying vec2 p; varying float dist,altitude;
      void main(){
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        altitude=(instanceMatrix*vec4(position,1.)).y;
        p=uv;dist=-v.z; gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec2 p; varying float dist,altitude; uniform float fadeIn;
      void main(){
        float x=p.x-.5;
        float shaft=exp(-24.*x*x)*(.48+.23*cos(x*36.)+.20*cos(x*67.));
        float airborne=smoothstep(0.,3.,altitude)*smoothstep(0.,.29,p.y)*(1.-smoothstep(.57,1.,p.y));
        float alpha=fadeIn*shaft*airborne*smoothstep(6.,16.,dist)*(1.-smoothstep(28.,52.,dist));
        gl_FragColor=vec4(1.,.82,.53,alpha*.153);
      }`
  });
  const shafts=new T.InstancedMesh(new T.PlaneGeometry(1,1),haze,16);
  const beam=new T.Object3D();
  for(let i=0;i<16;i++){
    beam.position.set(i%2?-8:5,9,-9+6*i);
    beam.rotation.set(.21,.66,-.61);
    beam.scale.set(9+2*Math.cos(i),29,1);beam.updateMatrix();
    shafts.setMatrixAt(i,beam.matrix);
  }
  shafts.renderOrder=2;root.add(shafts);
  const trunk=new T.CylinderGeometry(.74,1,1,18,16,true);
  const a=trunk.attributes.position;
  for(let i=0;i<a.count;i++){
    const swell=1+.018*Math.sin(a.getX(i)*15);
    a.setXYZ(i,a.getX(i)*swell,a.getY(i),a.getZ(i)*swell);
  }
  trunk.computeVertexNormals();
  const trees=new T.InstancedMesh(trunk,bark,120);
  // Camera-facing falloff around each lit column, occluded by solid geometry.
  const halo=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{fadeIn},
    vertexShader:`varying vec2 uv0;varying float depth;
      void main(){
        uv0=uv;
        vec4 axis=modelViewMatrix*instanceMatrix*vec4(0.,position.y,0.,1.);
        axis.x+=position.x*length(instanceMatrix[0].xyz)*9.;
        depth=-axis.z;
        gl_Position=projectionMatrix*axis;
      }`,
    fragmentShader:`varying vec2 uv0;varying float depth;uniform float fadeIn;
      void main(){
        float x=abs(uv0.x-.5);
        float glow=exp(-x*x*26.)+.66*exp(-x*x*110.);
        float v=smoothstep(0.,.025,uv0.y)*smoothstep(6.,13.,depth)*(1.-smoothstep(18.,38.,depth));
        gl_FragColor=vec4(1.,.92,.72,.17*fadeIn*glow*v);
      }`
  });
  const bloom=new T.InstancedMesh(new T.PlaneGeometry(1,1),halo,120);
  bloom.instanceMatrix=trees.instanceMatrix;
  bloom.renderOrder=1;
  root.add(trees,bloom);
  // Protect the whole fan of sightlines, including the longest portrait
  // camera radius. Each segment starts at the walker and ends at the camera.
  const corridor=[];
  for(let i=0;i<=100;i++){
    const u=i/100,route=.62+.38*u;
    const angle=1.43*u*u*u*(10+u*(-15+6*u));
    const z=45*(1-((1-route)*2)**1.17);
    corridor.push([z,Math.sin(angle),-Math.cos(angle)]);
  }
  function inShot(x,z){
    if(x<0)return false;
    if(z>=37&&z<=71&&x<44)return true;
    return corridor.some(([start,s,c])=>{
      const d=T.MathUtils.clamp(x*s+(z-start)*c,0,39);
      return (x-s*d)**2+(z-start-c*d)**2<30;
    });
  }
  const m=new T.Object3D();
  for(let i=0;i<120;i++){
    const z=rand()*94-18,r=.28+rand()*.58;
    const x=(i%2?1:-1)*(6+rand()*39);
    if(inShot(x,z)){i--;continue;}
    m.position.set(x,.012,z);m.scale.set(9*r,1,7*r);
    m.rotation.set(0,.57,0);m.updateMatrix();pads.setMatrixAt(i,m.matrix);
    m.position.set(x,29.9,z);m.scale.set(r,60,r);m.rotation.set(0,i,0);
    m.updateMatrix();trees.setMatrixAt(i,m.matrix);
  }
  root.visible=false;
  return {root,update(start,dir,fade){
    root.visible=fade>0;
    root.position.copy(start);root.rotation.y=Math.atan2(dir.x,dir.z);
    fadeIn.value=bark.opacity=fade;
  }};
}
