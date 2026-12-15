// Only the lunar plate needs a foreground extension. Both interior sets
// render the entire frame through their own perspective cameras.
export const foreground = `
  vec2 mirror(vec2 v){return 1.-abs(mod(v,2.)-1.);}
  vec3 landscape(sampler2D frame,float id){
    if(id>.5)return texture2D(frame,p).rgb;
    float margin=.025;
    vec2 uv=vec2(p.x,(p.y-margin)/(1.-margin));
    vec3 image=texture2D(frame,uv).rgb;
    float y=p.y+.009*sin(11.*p.x)+.003*sin(53.*p.x)+.002*sin(89.*p.x);
    if(y>margin+.075)return image;
    vec2 coord=vec2(p.x*aspect,p.y);
    vec2 tile=mirror(coord*vec2(2.44,6.)+vec2(.42,.2)+.065*sin(coord.yx*9.));
    vec3 ground;
      vec2 a=aspect<.94?vec2(.24,.016):vec2(.25,.012);
      ground=texture2D(rock,a+tile*vec2(.34,.115)).rgb;
      ground=mix(ground,texture2D(rock,a+mirror(coord*vec2(4.,8.)+.3)*vec2(.32,.116)).rgb,.33);
    ground*=.88+.12*smoothstep(.0,.23,y)+.025*sin(p.x*17.+p.y*34.);
    return mix(ground,image,smoothstep(margin-.016,margin+.049,y));
  }
`;
