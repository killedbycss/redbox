// Keep a continuous foreground across the viewport, including the chair's shadow.
// Sample bare snow and regolith outside the moving subjects in both layouts.
export const foreground = `
  vec2 mirror(vec2 v){return 1.-abs(mod(v,2.)-1.);}
  vec3 landscape(sampler2D frame,float id){
    if(id>.5&&id<1.5)return texture2D(frame,p).rgb;
    float town=step(1.5,id);
    float margin=mix(.095,.205,town);
    vec2 uv=vec2(p.x,(p.y-margin)/(1.-margin));
    vec3 image=texture2D(frame,uv).rgb;
    float ridge=.009*sin(11.*p.x)+.003*sin(53.*p.x)+.002*sin(89.*p.x);
    float y=p.y+ridge*(1.-.76*town);
    float width=aspect<.94?756.:2688.;
    float height=aspect<.94?1344.:1512.;
    float vh=min(height,width/aspect);
    float top=(height-vh)*(aspect<.94?.48:.64);
    float edge=1.-.795*((aspect<.94?812.:915.)-top)/vh;
    float level=(edge-p.y)/min(1.,1.5*aspect);
    if(town<.5&&y>margin+.075)return image;
    if(town>.5&&level<-.02)return image;
    vec2 coord=vec2(p.x*aspect,p.y);
    vec2 tile=mirror(coord*vec2(2.44,6.)+vec2(.42,.2)+.065*sin(coord.yx*9.));
    vec3 ground;
    if(town<.5){
      vec2 a=aspect<.94?vec2(.24,.016):vec2(.25,.012);
      ground=texture2D(rock,a+tile*vec2(.34,.115)).rgb;
      ground=mix(ground,texture2D(rock,a+mirror(coord*vec2(4.,8.)+.3)*vec2(.32,.116)).rgb,.33);
    }else{
      vec2 a=aspect<.94?vec2(.008,.008):vec2(.28,.014);
      ground=texture2D(snowfield,a+tile*vec2(aspect<.94?.236:.095,.105)).rgb;
      ground=mix(ground,texture2D(snowfield,a+mirror(coord*vec2(3.8,9.5)+.57)*vec2(.09,.094)).rgb,.43);
      ground=mix(ground,vec3(.68,.72,.77),.32);
      float shade=1.-.24*exp(-max(level,0.)*16.);
      float tram=min(abs(abs(level-.108)-.011),abs(abs(level-.058)-.009));
      shade-=.26*(1.-smoothstep(.0005,.003,tram));
      float road=level-.046*sin(2.4*p.x-.39)-.001*sin(71.*p.x);
      float track=min(abs(abs(road-.327)-.019),abs(abs(level-.014*sin(2.1*p.x)-.228)-.013));
      shade-=.28*exp(-track*85.);
      shade-=.095*exp(-abs(road-.327)*19.);
      shade-=.125*exp(-abs(level-.107)*26.);
      ground*=shade;
      return mix(image,ground,smoothstep(-.016,.006,level));
    }
    ground*=.88+.12*smoothstep(.0,.23,y)+.025*sin(p.x*17.+p.y*34.);
    return mix(ground,image,smoothstep(margin-.016,margin+mix(.049,.013,town),y));
  }
`;
