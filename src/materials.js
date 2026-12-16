import {applySkin,skinShadows} from './skin.js';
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

export function createAcrylic(texture, lens = null) {
  return new THREE.ShaderMaterial({
    defines: lens ? { FIGURE_WINDOW: 1 } : {},
    uniforms: {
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
      uniform vec3 pigment;
      #ifdef FIGURE_WINDOW
        uniform sampler2D figureImage;
        #ifdef PORTRAIT
          uniform sampler2D portrait;
          uniform vec4 portraitFrame;
          uniform bool hasPortrait;
          uniform vec2 neckBlend;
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
        vec3 red = vec3(1.0, 0.0, 0.0);
        if (glass <= 0.0) {
          gl_FragColor = vec4(red, 1.0);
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
          vec3 through=texture2D(backdrop,uv+vec2(etching,high)*.34/resolution).rgb;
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
          acrylic=vec3(.003,.004,.007)+through*vec3(.076,.085,.107)
            +(.003+.012*rim+.004*upperGlow)*(.5+haze)+vec3(.016,.021,.024)*sheen;
        #else
          float ivory=dot(weights,vec3(.56,.91,.75))*(.91+.10*haze)+.06*upperGlow;
          float front=abs(cubePoint.x)/.585+.06*haze;
          float dye=smoothstep(1.08-1.35*contact,1.33-1.35*contact,front);
          acrylic=mix(vec3(ivory)+through*.085,acrylic,contact>=1.?1.:dye);
        #endif
        acrylic *= 1.0 + etching * .10 + high * .06;
        #ifdef FIGURE_WINDOW
          float edge=smoothstep(.68,1.0,max(abs(cubePoint.x)/.585,abs(cubePoint.y)/.625));
          float frost=surfaceGrain(cubePoint,54.0);
          vec2 diffusion=pixelScale*(.0019+.00085*edge+.00042*haze);
          vec4 figure=frosted(figureImage,uv,diffusion);
          #ifdef PORTRAIT
            if(hasPortrait) {
              vec2 q=(uv-portraitFrame.xy)*portraitFrame.zw+.5;
              vec4 bust=frosted(portrait,q,diffusion*portraitFrame.zw*.46);
              figure=mix(figure,bust,smoothstep(neckBlend.x,neckBlend.y,q.y));
            }
          #endif
          // Both render targets use premultiplied colour.
          vec3 glassColor = paneColor*(.58+.25*upperGlow+.092*haze+.063*frost);
          glassColor+=vec3(.0022+.0038*edge+.0014*haze+.0014*frost);
          glassColor*=1.0+.07*etching+.042*high;
          vec3 veil=glassColor*(.12+.06*edge)+vec3(.012+.008*upperGlow+.006*frost);
          vec3 lensColor=figure.rgb*vec3(.945,.84,.81)+veil*figure.a+glassColor*(1.-figure.a);
          #ifdef PORTRAIT
            if(hasPortrait){
              // Keep the red material at the perimeter and neutralise its
              // colour cast in the viewing area around the painted head.
              vec3 filtered=figure.rgb*vec3(.99,.975,.966)+veil*figure.a*.32+glassColor*(1.-figure.a);
              lensColor=mix(filtered,lensColor,.62*edge);
            }
          #endif
          lensColor+=vec3(.045,.026,.02)*smoothstep(.973,1.,edge)*(.44+.56*upperGlow);
          lensColor*=1.0+(.020*frost+.015*etching+.011*haze)*figure.a;
          acrylic = mix(acrylic, lensColor, reveal);
        #endif
        gl_FragColor = vec4(acrylic, 1.0);
        #include <tonemapping_fragment>
        gl_FragColor.rgb = mix(red, gl_FragColor.rgb, glass);
        #include <colorspace_fragment>
      }
    `,
  });
}
