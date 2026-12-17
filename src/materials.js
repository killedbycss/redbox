import {applySkin,skinShadows} from './skin.js?v=product-3';
import * as THREE from '../vendor/three.module.js';

const grain = `
  float hashGrain(vec3 p) {
    p = fract(p * .3183099 + vec3(.17, .31, .53));
    p *= 19.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float surfaceGrain(vec3 point, float frequency) {
    vec3 p = point * frequency;
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float low = mix(
      mix(hashGrain(i), hashGrain(i + vec3(1, 0, 0)), u.x),
      mix(hashGrain(i + vec3(0, 1, 0)), hashGrain(i + vec3(1, 1, 0)), u.x), u.y);
    float high = mix(
      mix(hashGrain(i + vec3(0, 0, 1)), hashGrain(i + vec3(1, 0, 1)), u.x),
      mix(hashGrain(i + vec3(0, 1, 1)), hashGrain(i + vec3(1, 1, 1)), u.x), u.y);
    float pixelWidth = max(length(dFdx(p)), length(dFdy(p)));
    return (mix(low, high, u.z) - .5) * (1.0 - smoothstep(.65, 1.8, pixelWidth));
  }
`;

export function textureClay(sculpture, glass, cubeCenter) {
  const materials = new Set();
  sculpture.traverse(object => {
    if(object.isSkinnedMesh) skinShadows(object);
    if (object.isMesh && ['Warm grey clay', 'Portrait clay'].includes(object.material.name)) {
      materials.add(object.material);
    }
  });
  for (const material of materials) {
    material.onBeforeCompile = shader => {
      material.userData.headMotion?.(shader);
      applySkin(shader);
      shader.uniforms.acrylicAmount = glass;
      shader.uniforms.cubeCenter = { value: cubeCenter };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 clayPoint, clayWorld;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nclayPoint = position; clayWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 clayPoint, clayWorld;\nuniform float acrylicAmount; uniform vec3 cubeCenter;\n${grain}`)
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          diffuseColor.rgb=mix(vec3(.322,.279,.263),diffuseColor.rgb,.89);
          float clayMottle = surfaceGrain(clayPoint, 8.0);
          float clayFlecks = surfaceGrain(clayPoint, 76.0);
          diffuseColor.rgb *= 1.0 + .065 * clayMottle + .095 * clayFlecks;
          diffuseColor.rgb += clayMottle * vec3(.017, .006, .002);
        `)
        .replace('#include <opaque_fragment>', `
          // Soft transmitted shadow of the acrylic on the neck and clavicles.
          float drop = cubeCenter.y - .625 - clayWorld.y;
          vec2 hit = clayWorld.xz - cubeCenter.xz + vec2(-.20, .34)*drop;
          float edge = max(abs(hit.x), abs(hit.y));
          float penumbra = .035 + .22*max(drop, 0.0);
          float underBox = (1.0 - smoothstep(.56-penumbra, .56+penumbra, edge))
                         * smoothstep(-.03,.09,drop) * (1.0-smoothstep(.40,.76,drop));
          outgoingLight *= mix(vec3(1.0), vec3(.55,.30,.30), underBox*acrylicAmount);
          #include <opaque_fragment>
        `)
        .replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + clayMottle * .11 + clayFlecks * .20, .48, .96);
        `)
        .replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          vec3 poreX = cross(dFdy(-vViewPosition), normal);
          vec3 poreY = cross(normal, dFdx(-vViewPosition));
          float area = dot(dFdx(-vViewPosition), poreX);
          vec3 grainSlope = dFdx(clayFlecks) * poreX + dFdy(clayFlecks) * poreY;
          normal = normalize(normal - .00015 * sign(area) * grainSlope / max(abs(area), 1e-7));
        `);
    };
  }
}

let lettering;
export async function prepareLettering(){
  await document.fonts.load('120px Bebas','КРАСНАЯ КОРОБКА');
  if(!lettering){
    const surface=document.createElement('canvas');
    surface.width=1024;surface.height=192;
    lettering=new THREE.CanvasTexture(surface);
  }
  const context=lettering.image.getContext('2d');
  context.clearRect(0,0,1024,192);
  context.font='166px Bebas';context.textAlign='center';context.textBaseline='middle';
  context.fillStyle='white';
  context.fillText(document.documentElement.lang==='en'?'RED BOX':'КРАСНАЯ КОРОБКА',512,109,990);
  lettering.needsUpdate=true;
}
export function createAcrylic(texture, lens = null) {
  return new THREE.ShaderMaterial({
    defines: lens ? { FIGURE_WINDOW: 1 } : {},
    uniforms: {
      label: {get value(){return lettering??null;}},
      glass: { value: 0 },
      contact: { value: 1 },
      ...lens,
      pigment: { value: new THREE.Color(0x9a0000) },
      backdrop: { value: texture },
      resolution: { value: new THREE.Vector2() },
    },
    vertexShader: `
      varying vec3 cubePoint, localNormal;
      void main() {
        cubePoint = position;
        #ifdef FIGURE_WINDOW
          localNormal = mat3(modelMatrix) * normal;
        #else
          localNormal = normal;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float glass,contact;
      uniform sampler2D label;
      uniform vec3 pigment;
      #ifdef FIGURE_WINDOW
        uniform sampler2D figureImage;
        uniform vec4 figureFrame;
        #ifdef PORTRAIT
          uniform sampler2D portrait;
          uniform vec4 portraitFrame;
          uniform bool hasPortrait;
          #ifdef BEARD
            uniform vec2 beardDirection;
          #endif
        #endif
        uniform vec3 paneColor;
        uniform float reveal;
      #endif
      uniform sampler2D backdrop;
      uniform vec2 resolution;
      varying vec3 cubePoint, localNormal;
      ${grain}

      #ifdef FIGURE_WINDOW
        // Small isotropic diffusion, in screen pixels even on oblique panes.
        vec4 frosted(sampler2D imageMap, vec2 uv, vec2 stepUV) {
          vec4 centre=texture2D(imageMap,uv);
          vec4 sides=texture2D(imageMap,uv+vec2(stepUV.x,0.0))
                    +texture2D(imageMap,uv-vec2(stepUV.x,0.0))
                    +texture2D(imageMap,uv+vec2(0.0,stepUV.y))
                    +texture2D(imageMap,uv-vec2(0.0,stepUV.y));
          return .54*centre+.115*sides;
        }

        #ifdef PORTRAIT
          // Distance to the silhouette along a horizontal scan line. Only
          // used between the two outlines, within a narrow band at the neck.
          float contour(sampler2D imageMap, vec2 at, float dx, float alpha) {
            // Search at most 7.5% of the cropped portrait width. Retain the
            // bracketing alpha values for subpixel interpolation on HiDPI.
            vec2 inside=alpha>.5 ? vec2(0.,alpha) : vec2(-.075,1.);
            vec2 outside=alpha>.5 ? vec2(.075,0.) : vec2(0.,alpha);
            for(int i=0;i<5;i++){
              float mid=(inside.x+outside.x)*.5;
              float a=texture2D(imageMap,at+vec2(mid*dx,0.)).a;
              if(a>.5)inside=vec2(mid,a);
              else outside=vec2(mid,a);
            }
            return mix(inside.x,outside.x,(inside.y-.5)/(inside.y-outside.y));
          }

          vec4 joinNeck(vec2 uv, vec2 q, vec4 body, vec4 head) {
            // Use the actual lower edge of the pane, including foreshortening.
            // The first few pixels always belong to the continuous figure.
            if(q.y>=.345)return head;
            float rim=cubePoint.y+.625;
            float sideRoom=.585-abs(cubePoint.x);
            // A vertical edge can cross the nape before the lower rim.
            // Extend the join there only across the silhouette difference,
            // leaving the hard cut through the face and jaw intact.
            float sideFade=smoothstep(.024,.144,sideRoom);
            float outline=smoothstep(0.,.7,abs(body.a-head.a));
            float top=mix(.263,.345,outline);
            float t=smoothstep(.008,.173,rim);
            t*=mix(sideFade,1.,smoothstep(top-.078,top,q.y));
            #ifdef BEARD
              float front=smoothstep(.1,.95,beardDirection.y);
              float side=(q.x-.5)*clamp(2.6*beardDirection.x,-1.,1.);
              float beard=smoothstep(.01,.088,side+.126*front);
              t=mix(t,1.,beard);
            #endif
            if(t<=0.)return body;
            if(t>=1.)return head;
            vec4 result=mix(body,head,t);
            if(abs(body.a-head.a)>.035){
              float dx=q.x<.5 ? -1. : 1.;
              float d0=contour(figureImage,(uv-figureFrame.xy)*figureFrame.zw+.5,dx/portraitFrame.z*figureFrame.z,body.a);
              float d1=contour(portrait,q,dx,head.a);
              float pixel=portraitFrame.z/resolution.x;
              float signedDistance=mix(d0,d1,t);
              float coverage=smoothstep(-1.25*pixel,1.25*pixel,signedDistance);
              // Keep the original subpixel coverage at both ends of the join.
              coverage=mix(result.a,coverage,smoothstep(0.,.12,min(t,1.-t)));
              // Reassociate the premultiplied colour with the single
              // interpolated contour so a second translucent edge cannot form.
              result*=coverage/max(result.a,.001);
            }
            return result;
          }
        #endif
      #endif
      vec3 scatter(vec2 uv, vec2 blur) {
        vec3 color = texture2D(backdrop, uv).rgb * .36;
        color += texture2D(backdrop, uv + vec2(blur.x, 0.0)).rgb * .08;
        color += texture2D(backdrop, uv - vec2(blur.x, 0.0)).rgb * .08;
        color += texture2D(backdrop, uv + vec2(0.0, blur.y)).rgb * .08;
        color += texture2D(backdrop, uv - vec2(0.0, blur.y)).rgb * .08;
        vec2 diagonal = blur * .70710678;
        color += texture2D(backdrop, uv + diagonal).rgb * .08;
        color += texture2D(backdrop, uv - diagonal).rgb * .08;
        color += texture2D(backdrop, uv + diagonal * vec2(1.0, -1.0)).rgb * .08;
        color += texture2D(backdrop, uv + diagonal * vec2(-1.0, 1.0)).rgb * .08;
        return color;
      }

      void main() {
        vec3 red = mix(vec3(.468,.0027,.0319),vec3(.672,.0887,.082),clamp(.5+.4*(cubePoint.z-cubePoint.x)/.625,0.,1.));
        if (glass <= 0.0) {
          gl_FragColor = vec4(red, 1.0);
          #include <colorspace_fragment>
          return;
        }
        vec3 facets = normalize(localNormal);
        vec3 weights = facets * facets;
        float haze = surfaceGrain(cubePoint, 11.0);
        float etching = surfaceGrain(cubePoint, 130.0);
        float high = surfaceGrain(cubePoint, 215.0);
        vec2 pixelScale = vec2(resolution.y / resolution.x, 1.0);
        vec2 uv = gl_FragCoord.xy / resolution;
        // Sample around one screen position so the same contour crosses both faces.
        #ifdef SMOKED
          // A single attenuated ray through smoked glass. Broad taps on
          // the silhouette produced a second outline on the bright sky.
          vec2 smokeStep=vec2(1.7+.8*haze)/resolution;
          vec3 through=scatter(uv+vec2(etching,high)*.45/resolution,smokeStep);
          through=mix(through,sqrt(max(through,vec3(0.))),.43);
        #else
          #ifdef FIGURE_WINDOW
            vec3 through=reveal>=1.?vec3(0.):scatter(uv,pixelScale*.0048);
          #else
            vec3 through=scatter(uv,pixelScale*.0048);
          #endif
        #endif
        vec3 tint = weights.z * (pigment * .51 + vec3(0.0, .014, .009))
          + weights.x * (pigment * .29 + vec3(0.0, .014, .013))
          + weights.y * (pigment * .36 + vec3(0.0, .058, .046));
        float studioGlow = smoothstep(-.75, .75, cubePoint.y + .3 * cubePoint.x);
        float sheen = studioGlow * (.004 + .015 * weights.y);
        float upperGlow = smoothstep(-.26, .53, cubePoint.y);
        vec3 scatterLight = weights.z * (vec3(.043,.016,.014) + upperGlow*vec3(.108,.012,.007))
          + weights.x * (vec3(.110,.040,.034) + upperGlow*vec3(.055,.010,.007))
          + weights.y * vec3(.144,.053,.045);
        scatterLight *= 1.0 + haze * .12;
        vec3 acrylic = through * tint * (.82 + .16 * haze)
          + scatterLight + vec3(.83, .51, .45) * sheen;
        #ifdef SMOKED
          float rim=pow(clamp(max(abs(cubePoint.y)/.625,abs(cubePoint.z)/.585),0.,1.),12.);
          acrylic=vec3(.003,.004,.007)+through*vec3(.058,.067,.088)
            +(.004+.009*rim+.005*upperGlow)*(.5+haze)+vec3(.016,.021,.024)*sheen;
        #else
          float ivory=dot(weights,vec3(.56,.91,.75))*(.91+.10*haze)+.06*upperGlow;
          vec2 faceUV=weights.z>.5?cubePoint.xy:weights.x>.5?cubePoint.zy:cubePoint.xz;
          faceUV=clamp(faceUV/1.25+.5,0.,.9999);
          vec2 cell=floor(vec2(faceUV.x,1.-faceUV.y)*12.);
          float order=(cell.x+cell.y)/22.;
          float dye=smoothstep(order,order+.025,contact*1.08-.025);
          acrylic=mix(vec3(ivory)+through*.085,acrylic,contact>=1.?1.:dye);
        #endif
        acrylic *= 1.0 + etching * .10 + high * .06;
        #ifdef FIGURE_WINDOW
          float edge=smoothstep(.68,1.0,max(abs(cubePoint.x)/.585,abs(cubePoint.y)/.625));
          float frost=surfaceGrain(cubePoint,54.0);
          vec2 diffusion=pixelScale*(.0019+.00085*edge+.00042*haze);
          // The hero stays sharp behind his black lens.
          vec2 figureUV=(uv-figureFrame.xy)*figureFrame.zw+.5;
          vec4 figure=any(lessThan(figureUV,vec2(0.)))||any(greaterThan(figureUV,vec2(1.)))?vec4(0.):texture2D(figureImage,figureUV);
          #ifdef PORTRAIT
            if(hasPortrait) {
              vec2 q=(uv-portraitFrame.xy)*portraitFrame.zw+.5;
              vec4 bust=frosted(portrait,q,diffusion*portraitFrame.zw*1.15);
              figure=joinNeck(uv,q,figure,bust);
            }
          #endif
          // Both render targets use premultiplied colour.
          vec3 glassColor = paneColor*(.58+.25*upperGlow+.092*haze+.063*frost);
          glassColor+=vec3(.0022+.0038*edge+.0014*haze+.0014*frost);
          glassColor*=1.0+.07*etching+.042*high;
          vec3 veil=glassColor*(.12+.06*edge)+vec3(.012+.008*upperGlow+.006*frost);
          vec3 lensColor=figure.rgb*vec3(.945,.84,.81)+veil*figure.a+glassColor*(1.-figure.a);
          bool blackLens=dot(paneColor,paneColor)<.00001;
          if(blackLens)lensColor=figure.rgb+glassColor*(1.-figure.a);
          #ifdef PORTRAIT
            if(hasPortrait){
              // Keep the red material at the perimeter and neutralise its
              // colour cast in the viewing area around the painted head.
              vec3 filtered=figure.rgb*mix(vec3(.99,.975,.966),paneColor*.38+vec3(.69),.32)+veil*figure.a*.54+glassColor*(1.-figure.a);
              lensColor=mix(filtered,lensColor,.62*edge);
            }
          #endif
          lensColor+=vec3(.045,.026,.02)*smoothstep(.973,1.,edge)*(.44+.56*upperGlow);
          if(!blackLens)lensColor*=1.0+(.020*frost+.015*etching+.011*haze)*figure.a;
          #ifdef PORTRAIT
            if(hasPortrait && cubePoint.y<-.545){
              // Under the neck the lit rim would read as a horizontal seam.
              float collar=(1.-smoothstep(-.625,-.545,cubePoint.y))*smoothstep(.8,1.,figure.a);
              lensColor=mix(lensColor,figure.rgb,collar);
            }
          #endif
          acrylic = mix(acrylic, lensColor, reveal);
        #endif
        gl_FragColor = vec4(acrylic, 1.0);
        #include <tonemapping_fragment>
        gl_FragColor.rgb = mix(red, gl_FragColor.rgb, glass);
        #if !defined(FIGURE_WINDOW) && !defined(SMOKED)
          vec2 stamp=vec2(faceUV.x,(faceUV.y-.795)*5.);
          float ink=texture2D(label,stamp).a;
          float visibleInk=smoothstep(.7,.98,glass*contact)*smoothstep(.70,.96,max(facets.x,facets.z));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.84,.73),ink*visibleInk*clamp(.1+.53*stamp.y,0.,.58));
        #endif
        #include <colorspace_fragment>
      }
    `,
  });
}
