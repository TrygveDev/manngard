// Shared shader state + patches on top of three's physically based material.
import * as THREE from 'three';
export const U = {
  uSheet: { value: [0, 1].map(() => new THREE.Vector4(0, -999, 0, 1)) }, // the two sheets of paper on the ground (sheet.js): x, z, and which way they lie. The ground is pressed flat under them
  uTime: { value: 0 }, uFogK: { value: .16 }, uWind: { value: .6 },
  uIt: { value: new THREE.Vector4(0, 0, 0, 2.2) },          // where something is moving: x, z, strength, radius
  uBeast: { value: new THREE.Vector4(0, 0, 0, 1.6) },       // the same for an animal going through (beasts.js)
  uLampPos: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, 0, -1) }, uLamp: { value: 0 },
  uShade: { value: new THREE.Vector4(0, 0, 0, 0) },         // something soft in the way of the light: x, y, z, radius. Radius 0 is nothing. It has no edge, so it never has a shape. Below 0 it is upright like a trunk, with no top, and y is how dark.
};
// How much fog there is between you and something d metres away. Thin round your feet, closing fast after five metres: near things keep their detail, at eight there is nothing left.
export const FOG = `float fogTau(float d){ return d < 7. ? d * (.42 + .18 * d) : 11.76 + (d - 7.) * 2.94; }
  float shadeAt(vec4 s, vec3 a, vec3 b){ if (s.w == 0.) return 1.; vec3 d = b - a; if (s.w < 0.) { d.y = 0.; vec3 q = s.xyz - a; q.y = 0.; return 1. - s.y * (1. - smoothstep(-s.w * .15, -s.w, length(d * clamp(dot(q, d) / dot(d, d), 0., 1.) - q))); } return smoothstep(s.w * .15, s.w, length(a + d * clamp(dot(s.xyz - a, d) / dot(d, d), 0., 1.) - s.xyz)); }\n`;
// Light loses strength travelling through fog on the way to a surface, not only on the way back.
// The hemisphere light is what eyes used to the dark can still make out. It reaches no further than your arms do.
const C = THREE.ShaderChunk, THIN = 'exp( - uFogK * fogTau( lightDistance ) )';
C.lights_pars_begin = 'uniform float uFogK; uniform vec4 uShade;\n' + FOG + C.lights_pars_begin
  .replace(/(void getSpotLightInfo[\s\S]*?light\.color \*= getDistanceAttenuation\([^;]*;)/, `$1 light.color *= ${THIN} * lightDistance * lightDistance / ( lightDistance * lightDistance + 5. ) * ( uShade.w < 0. ? shadeAt( uShade, ( spotLight.position - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix ), ( geometryPosition - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix ) ) : shadeAt( vec4( ( viewMatrix * vec4( uShade.xyz, 1. ) ).xyz, uShade.w ), spotLight.position, geometryPosition ) );`)
  .replace(/(void getPointLightInfo[\s\S]*?light\.color \*= getDistanceAttenuation\([^;]*;)/, `$1 light.color *= ${THIN};`)
  .replace(/(mix\( hemiLight\.groundColor[^;]*)(?=;)/g, 'exp( - dot( vViewPosition, vViewPosition ) * .62 ) * $1');
if (C.lights_pars_begin.split('fogTau( lightDistance )').length !== 3 || C.lights_pars_begin.split('* .62 )').length !== 3) console.error('fog light patch did not apply');

const WIND = `
  vec3 ip = vec3(0.); 
  #ifdef USE_INSTANCING
    ip = instanceMatrix[3].xyz;
  #endif
  #ifdef WIND_ATTR
    float fl = _wind.x, ph = _wind.y * 6.28 + ip.x * .7 + ip.z * .9;
  #else
    float fl = clamp(position.y * 1.1, 0., 1.) * .8, ph = ip.x * 3.1 + ip.z * 2.3;
  #endif
  float gust = uWind * (.45 + .55 * sin(uTime * .55 + ip.x * .12 + ip.z * .09));
  vec3 off = vec3(sin(uTime * 1.3 + ph), sin(uTime * 1.9 + ph * 1.7) * .5, cos(uTime * 1.1 + ph)) * fl * gust * .06;
  vec2 dl = ip.xz - uIt.xy; float q = exp(-dot(dl, dl) / (uIt.w * uIt.w)) * uIt.z; dl = ip.xz - uBeast.xy; q += exp(-dot(dl, dl) / (uBeast.w * uBeast.w)) * uBeast.z;
  off += vec3(sin(uTime * 8. + ph), .35 * sin(uTime * 10. + ph), cos(uTime * 7. + ph)) * q * fl * .2;
  transformed += off;`;

export function patch(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    if (o.wind) { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uWind; uniform vec4 uIt, uBeast;\n${o.wind === 'attr' ? '#define WIND_ATTR\nattribute vec4 _wind; varying float vAo;' : ''}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.wind === 'attr' ? 'vAo = _wind.z;' : '') + WIND); }
    if (o.wind === 'attr') s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(.4, 1., clamp(vAo, 0., 1.));');
    if (o.leaf) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `diffuseColor.a = (diffuseColor.a - .42) / max(fwidth(diffuseColor.a), 1e-4) + .5;\n#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vViewPosition), .4));'); // thin needles scatter light: soften the hard card shading
    if (o.damp) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * ${o.damp.toFixed(2)}, .08, 1.);\ndiffuseColor.rgb *= ${(o.dark ?? .8).toFixed(2)};`);
    if (o.skin) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', C.lights_physical_pars_fragment.replace(/(void RE_Direct_Physical\([^{]*\{)/, `$1\n\tfloat sN = dot(geometryNormal, directLight.direction); float sW = max(0., (sN + .45) / 1.45); reflectedLight.directDiffuse += directLight.color * vec3(.5, .13, .07) * (sW * sW - max(sN, 0.) * .8) * material.diffuseColor * .32;`)); // light bleeding through skin
    if (o.retro) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLampPos, uLampDir; uniform float uLamp; varying vec3 vWp;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 L = vWp - uLampPos; float d = length(L); float c = smoothstep(.86, .97, dot(L / d, uLampDir)); totalEmissiveRadiance += diffuseColor.rgb * uLamp * c * ${o.retro.toFixed(1)} * d * d / (d * d + 14.) * exp(-pow(d / 8., 2.4)) * shadeAt(uShade, uLampPos, vWp); }`).replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = 1. - clamp(dot(totalEmissiveRadiance, vec3(1.)) / max(dot(outgoingLight, vec3(1.)), 1e-5), 0., 1.); // how much of this the fog may take: read in post.js`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= .35;'); // it needs a beam to shine
    if (o.retro) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    o.extra?.(s);
  };
  mat.customProgramCacheKey = () => JSON.stringify([o.wind, o.leaf, o.damp, o.dark, o.skin, o.retro, o.key]); return mat;
}

// Forest floor: three scanned grounds blended by height, with real parallax depth close to the camera.
export function groundMaterial(tex, pom) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), un = {}; tex.forEach((t, i) => { un['gD' + i] = { value: t.d }; un['gN' + i] = { value: t.n }; un['gH' + i] = { value: t.h }; });
  return patch(m, { key: 'ground' + pom, uniforms: un, extra: s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mixw; varying vec2 vMix; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = mixw; vWp = position; vWn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D gD0, gD1, gD2, gN0, gN1, gN2, gH0, gH1, gH2; varying vec2 vMix; varying vec3 vWp; varying vec3 vWn;
      const float S0 = 1./2.3, S1 = 1./2.7, S2 = 1./2.1;
      float gh(vec2 p, vec3 w) { float h = 0.; if (w.x > .02) h += w.x * texture2D(gH0, p * S0).b; if (w.y > .02) h += w.y * texture2D(gH1, p * S1).b; if (w.z > .02) h += w.z * texture2D(gH2, p * S2).b; return h; }
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hsh(i), hsh(i+vec2(1,0)), f.x), mix(hsh(i+vec2(0,1)), hsh(i+vec2(1,1)), f.x), f.y); }
      uniform vec4 uSheet[2]; float sheetAt(vec4 s, vec2 p) { vec2 d = p - s.xy; return length(max(abs(vec2(d.x * s.w - d.y * s.z, d.x * s.z + d.y * s.w)) - vec2(.203, .142), 0.)); }
      vec3 gNrm; float gRough, gAo;`)
      .replace('#include <map_fragment>', `
      vec2 P = vWp.xz; float dist = length(vWp - cameraPosition), sheet = min(sheetAt(uSheet[0], P), sheetAt(uSheet[1], P));
      vec3 w = vec3(1. - vMix.y, vMix.y, 0.) * (1. - vMix.x); w.z = vMix.x;
      { vec3 hh = vec3(texture2D(gH0, P*S0).b, texture2D(gH1, P*S1).b, texture2D(gH2, P*S2).b); vec3 b = w * (hh + .25); float mx = max(b.x, max(b.y, b.z)); b = max(b - mx + .16, 0.) * step(.001, w); w = b / (b.x + b.y + b.z); }
      #if ${pom} > 0
      { float fade = (1. - smoothstep(3., 6.5, dist)) * smoothstep(.0, .32, sheet); if (fade > 0.) { vec3 V = normalize(cameraPosition - vWp); vec2 D = -V.xz / max(V.y, .22) * .075 * fade; float st = 1. / float(${pom || 1}), t = 0., ph = 1., h = gh(P, w), pd = 0.;
          for (int i = 0; i < ${pom || 1}; i++) { if (1. - t <= h) break; pd = (1. - t) - h; t += st; h = gh(P + D * t, w); } float a = h - (1. - t); t -= st * clamp(a / max(a + pd, 1e-4), 0., 1.); P += D * t; } }
      #endif
      vec3 alb = w.x * texture2D(gD0, P*S0).rgb + w.y * texture2D(gD1, P*S1).rgb + w.z * texture2D(gD2, P*S2).rgb;
      vec3 orh = w.x * texture2D(gH0, P*S0).rgb + w.y * texture2D(gH1, P*S1).rgb + w.z * texture2D(gH2, P*S2).rgb;
      vec3 tn = w.x * texture2D(gN0, P*S0).xyz + w.y * texture2D(gN1, P*S1).xyz + w.z * texture2D(gN2, P*S2).xyz; tn = tn * 2. - 1.;
      float macro = vn(P * .35) * .6 + vn(P * 1.3) * .4;
      float wet = smoothstep(.52, .2, orh.b + macro * .55 - vMix.x * .42);        // water sits in the hollows, mostly on the track
      alb *= mix(.55, 1.05, macro) * mix(1., .42, wet) * mix(.5, 1., orh.b) * mix(.3, 1., smoothstep(0., .05, sheet));
      gRough = mix(orh.g * .86, .06, wet); gAo = orh.r * mix(.55, 1., smoothstep(.0, .5, orh.b));
      gNrm = normalize(vWn + vec3(tn.x, 0., tn.y) * mix(1.25, .12, wet));
      diffuseColor.rgb = alb * vec3(.86, .9, .84);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gNrm, 0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.directDiffuse *= mix(1., gAo, .55);');
  } });
}
