export const optics=`
  // Use a fixed fine grain so pausing and resuming cannot leave a trail.
  float emulsion(){
    vec3 v=fract(gl_FragCoord.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yxz+33.33);
    return fract((v.x+v.y)*v.z)-.5;
  }
`;
