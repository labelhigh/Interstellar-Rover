
import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SOLAR_SYSTEM_DATA } from '../constants';
import { Viewpoint } from '../types';

// ... (shaders remain the same) ...
const sunVertexShader = `
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const sunFragmentShader = `
  // Simplex Noise by Stefan Gustavson
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 6; i++) {
      value += amplitude * snoise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    float time = uTime * 0.05;
    vec3 noiseCoord1 = vNormal * 3.0;
    float noise1 = fbm(noiseCoord1 + time);
    vec3 noiseCoord2 = vNormal * 7.0;
    float noise2 = fbm(noiseCoord2 - time * 1.2);
    float displacement = (noise1 + noise2);
    displacement = displacement * 0.5 + 0.5;

    vec3 colorCore = vec3(1.0, 1.0, 0.9);
    vec3 colorMid = vec3(1.0, 0.6, 0.0);
    vec3 colorEdge = vec3(0.8, 0.2, 0.0);

    vec3 color = mix(colorEdge, colorMid, smoothstep(0.35, 0.6, displacement));
    color = mix(color, colorCore, smoothstep(0.5, 0.7, displacement));

    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = 1.0 - dot(normal, viewDir);
    fresnel = pow(fresnel, 3.5);
    
    color = mix(color, colorEdge * 0.5, fresnel);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const planetVertexShader = `
  varying vec3 vNormal_world;
  varying vec3 vPosition_world;
  varying vec3 vNormal;
  varying vec3 vNormal_view;
  varying vec3 vViewPosition;

  void main() {
    vNormal = normal;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vPosition_world = worldPosition.xyz;
    vNormal_world = normalize(mat3(modelMatrix) * normal);
    
    vec4 mvPosition = viewMatrix * worldPosition;
    vViewPosition = -mvPosition.xyz;
    vNormal_view = normalize(normalMatrix * normal);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const noiseFunctions = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < octaves; i++) {
      value += amplitude * snoise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }
`;

const lightingFragment = `
  uniform vec3 uLightPosition;
  varying vec3 vNormal_world;
  varying vec3 vPosition_world;
  
  vec3 getLighting(vec3 color) {
    vec3 normal = normalize(vNormal_world);
    vec3 lightDir = normalize(uLightPosition - vPosition_world);
    float diffuse = max(dot(normal, lightDir), 0.0);
    float ambientStrength = 0.1;
    vec3 ambient = ambientStrength * vec3(1.0);
    return color * (ambient + diffuse);
  }
`;

const jupiterFragmentShader = `
  ${noiseFunctions}
  
  uniform float uTime;
  varying vec3 vNormal;
  
  mat2 rotate(float angle) {
    return mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  }

  vec3 getJupiterColor() {
    float time = uTime * 0.02;

    float turbulence = snoise(vNormal * 10.0 + time) * 0.05;

    float bandY = vNormal.y + turbulence;
    float bandPattern = sin(bandY * 20.0);
    
    vec3 color1 = vec3(0.83, 0.71, 0.53); // Beige
    vec3 color2 = vec3(0.60, 0.45, 0.33); // Brown
    vec3 color3 = vec3(0.95, 0.6, 0.2);   // Orange

    vec3 bandColor = mix(color1, color2, smoothstep(-0.2, 0.2, bandPattern));
    
    float equatorialStripe = smoothstep(0.1, 0.15, abs(vNormal.y)) - smoothstep(0.2, 0.25, abs(vNormal.y));
    bandColor = mix(bandColor, color3, equatorialStripe);

    // Great Red Spot
    vec3 spotPosition = normalize(vec3(0.5, -0.4, 0.5));
    float spotRadius = 0.25;
    float spotFeather = 0.1;

    float distToSpot = distance(vNormal, spotPosition);
    float spotMask = 1.0 - smoothstep(spotRadius, spotRadius + spotFeather, distToSpot);

    if (spotMask > 0.0) {
      vec2 spotUV = vec2(vNormal.x - spotPosition.x, vNormal.z - spotPosition.z);
      spotUV *= 15.0;
      spotUV = rotate(-time * 5.0) * spotUV;

      float swirlNoise = fbm(vec3(spotUV, time * 0.5), 4);

      vec3 spotColorBase = vec3(0.7, 0.25, 0.15);
      vec3 spotColorHighlight = vec3(0.9, 0.6, 0.4);
      vec3 spotColor = mix(spotColorBase, spotColorHighlight, swirlNoise);

      bandColor = mix(bandColor, spotColor, spotMask);
    }
    return bandColor;
  }
  
  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getJupiterColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const marsFragmentShader = `
  ${noiseFunctions}

  uniform float uTime;
  varying vec3 vNormal;
  
  vec3 getMarsColor() {
    float terrain = fbm(vNormal * 8.0, 5);
    
    vec3 lowColor = vec3(0.6, 0.25, 0.1);
    vec3 highColor = vec3(0.9, 0.45, 0.2);
    vec3 terrainColor = mix(lowColor, highColor, smoothstep(0.4, 0.6, terrain));

    float polarNoise = snoise(vNormal * 30.0) * 0.05;
    float polarMix = smoothstep(0.75 - polarNoise, 0.8 - polarNoise, abs(vNormal.y));
    vec3 iceColor = vec3(0.9, 0.95, 1.0);
    return mix(terrainColor, iceColor, polarMix);
  }

  ${lightingFragment}
  
  void main() {
    vec3 surfaceColor = getMarsColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const earthFragmentShader = `
  ${noiseFunctions}

  mat2 rotate(float angle) {
    return mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  }

  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vNormal_view;
  
  vec3 getEarthColor() {
    float continentNoise = fbm(vNormal * 3.0, 5);
    float landMask = smoothstep(0.48, 0.5, continentNoise);

    vec3 shallowOceanColor = vec3(0.2, 0.4, 0.7);
    vec3 deepOceanColor = vec3(0.05, 0.15, 0.4);
    vec3 oceanColor = mix(deepOceanColor, shallowOceanColor, smoothstep(0.4, 0.48, continentNoise));

    vec3 grassColor = vec3(0.2, 0.5, 0.15);
    vec3 dirtColor = vec3(0.6, 0.5, 0.3);
    
    float landElevation = smoothstep(0.5, 0.8, continentNoise);
    vec3 landColor = mix(grassColor, dirtColor, landElevation);
    
    float mountainNoise = fbm(vNormal * 12.0, 4);
    float snowLine = smoothstep(0.65, 0.75, continentNoise + mountainNoise * 0.1);
    landColor = mix(landColor, vec3(1.0), snowLine);
    
    vec3 surfaceColor = mix(oceanColor, landColor, landMask);

    vec2 cloudUV = vNormal.xz;
    cloudUV = rotate(uTime * -0.015) * cloudUV;
    float cloudNoise = fbm(vec3(cloudUV * 5.0, uTime * 0.03), 6);
    float cloudMask = smoothstep(0.5, 0.65, cloudNoise);
    
    return mix(surfaceColor, vec3(1.0), cloudMask * 0.8);
  }

  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getEarthColor();
    vec3 litColor = getLighting(surfaceColor);

    vec3 viewDir = normalize(vViewPosition);
    float atmosphereFactor = 1.0 - dot(vNormal_view, viewDir);
    atmosphereFactor = pow(atmosphereFactor, 4.0);
    vec3 atmosphereColor = vec3(0.3, 0.6, 1.0) * atmosphereFactor * 0.8;

    vec3 finalColor = litColor + atmosphereColor;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const saturnFragmentShader = `
  ${noiseFunctions}

  uniform float uTime;
  varying vec3 vNormal;

  vec3 getSaturnColor() {
    float bands = sin(vNormal.y * 10.0) * 0.5 + 0.5;
    bands = smoothstep(0.4, 0.6, bands);

    vec3 color1 = vec3(0.86, 0.8, 0.66);
    vec3 color2 = vec3(0.77, 0.68, 0.54);
    vec3 bandColor = mix(color1, color2, bands);

    float mist = fbm(vNormal * 30.0 + uTime * 0.02, 3);
    mist = smoothstep(0.45, 0.55, mist);
    return mix(bandColor, bandColor * 1.1, mist * 0.1);
  }
  
  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getSaturnColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const mercuryFragmentShader = `
  ${noiseFunctions}
  
  varying vec3 vNormal;
  
  vec3 getMercuryColor() {
    float terrain = fbm(vNormal * 12.0, 6);
    
    vec3 lowColor = vec3(0.4, 0.4, 0.4);
    vec3 highColor = vec3(0.6, 0.6, 0.6);
    return mix(lowColor, highColor, smoothstep(0.4, 0.6, terrain));
  }

  ${lightingFragment}
  
  void main() {
    vec3 surfaceColor = getMercuryColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const venusFragmentShader = `
  ${noiseFunctions}

  uniform float uTime;
  varying vec3 vNormal;

  vec3 getVenusColor() {
    float bands = sin(vNormal.y * 8.0 + snoise(vNormal * 5.0 + uTime * 0.05) * 2.0) * 0.5 + 0.5;
    
    vec3 color1 = vec3(0.9, 0.85, 0.7);
    vec3 color2 = vec3(0.95, 0.8, 0.65);
    vec3 bandColor = mix(color1, color2, smoothstep(0.45, 0.55, bands));

    float mist = fbm(vNormal * 20.0 + uTime * 0.04, 4);
    mist = smoothstep(0.48, 0.52, mist);
    return mix(bandColor, bandColor * 0.9, mist * 0.3);
  }
  
  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getVenusColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const uranusFragmentShader = `
  ${noiseFunctions}

  uniform float uTime;
  varying vec3 vNormal;

  vec3 getUranusColor() {
    vec3 baseColor = vec3(0.7, 0.9, 0.95);
    float mist = snoise(vNormal * 50.0 + uTime * 0.01);
    mist = smoothstep(0.4, 0.6, mist);
    return mix(baseColor, baseColor * 1.1, mist * 0.1);
  }
  
  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getUranusColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;

const neptuneFragmentShader = `
  ${noiseFunctions}
  
  uniform float uTime;
  varying vec3 vNormal;
  
  vec3 getNeptuneColor() {
    float time = uTime * 0.02;

    float turbulence = snoise(vNormal * 15.0 + time) * 0.03;
    float bandY = vNormal.y + turbulence;
    float bandPattern = sin(bandY * 12.0);
    
    vec3 color1 = vec3(0.1, 0.2, 0.5);
    vec3 color2 = vec3(0.2, 0.3, 0.6);
    vec3 bandColor = mix(color1, color2, smoothstep(-0.3, 0.3, bandPattern));

    // Fast moving white cloud bands
    float stormTime = uTime * 0.4;
    float cloudNoise = snoise(vec3(vNormal.x, vNormal.y * 3.0, stormTime));
    float cloudBand = smoothstep(0.6, 0.7, cloudNoise);
    
    float bandMask1 = smoothstep(0.4, 0.42, vNormal.y) - smoothstep(0.42, 0.44, vNormal.y);
    float bandMask2 = smoothstep(-0.6, -0.58, vNormal.y) - smoothstep(-0.58, -0.56, vNormal.y);
    float cloudMask = max(bandMask1, bandMask2);
    
    vec3 stormColor = vec3(0.9, 0.95, 1.0);
    bandColor = mix(bandColor, stormColor, cloudBand * cloudMask);
    
    return bandColor;
  }
  
  ${lightingFragment}

  void main() {
    vec3 surfaceColor = getNeptuneColor();
    gl_FragColor = vec4(getLighting(surfaceColor), 1.0);
  }
`;


const ringVertexShader = `
  attribute float aRandom;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vDiffuse;

  uniform float uPixelRatio;
  uniform vec3 uLightPosition;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vec3 objectNormal = vec3(0.0, 1.0, 0.0); 
    vec3 worldNormal = normalize(mat3(modelMatrix) * objectNormal);
    vec3 lightDir = normalize(uLightPosition - worldPosition.xyz);
    vDiffuse = max(dot(worldNormal, lightDir), 0.0);
    
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    
    gl_PointSize = (120.0 * uPixelRatio) / -mvPosition.z;

    vAlpha = aRandom * 0.6 + 0.1;
    vColor = mix(vec3(0.65, 0.6, 0.5), vec3(0.95, 0.9, 0.8), aRandom);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ringFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;
  varying float vDiffuse;

  void main() {
    float distanceToCenter = distance(gl_PointCoord, vec2(0.5));
    if (distanceToCenter > 0.5) {
        discard;
    }
    
    float strength = 1.0 - (distanceToCenter * 2.0);
    
    float ambient = 0.1;
    vec3 litColor = vColor * (ambient + vDiffuse);
    
    gl_FragColor = vec4(litColor, vAlpha * strength);
  }
`;

const flareVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const flareFragmentShader = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < octaves; i++) {
      value += amplitude * snoise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  uniform float uTime;
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    // Fade in and out smoothly over the duration using a sine curve
    float opacity = sin(uProgress * 3.14159);

    // Create a flowing, fiery texture with noise
    float noise = fbm(vec3(vUv.x * 4.0, vUv.y * 15.0 - uTime * 1.2, uTime * 0.2), 4);
    noise = smoothstep(0.45, 0.55, noise);

    // Make the tube's edges soft
    float tubeEdge = 1.0 - abs(vUv.y - 0.5) * 2.0;
    tubeEdge = pow(tubeEdge, 2.5);

    // Base color gradient along the flare's length
    vec3 color = mix(vec3(1.0, 0.6, 0.2), vec3(1.0, 1.0, 0.8), vUv.x);
    
    // Combine effects for the final color and alpha
    gl_FragColor = vec4(color, opacity * tubeEdge * noise);
  }
`;

interface SolarSystemProps {
  targetBodyName: string | null;
  viewpoint: Viewpoint | null;
  onManualCameraMove: () => void;
}

const SolarSystem: React.FC<SolarSystemProps> = ({ targetBodyName, viewpoint, onManualCameraMove }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const celestialBodiesRef = useRef<{ mesh: THREE.Mesh, data: (typeof SOLAR_SYSTEM_DATA)[0] }[]>([]);
  const flareRef = useRef<{
    mesh: THREE.Mesh | null;
    startTime: number;
    duration: number;
  }>({ mesh: null, startTime: 0, duration: 0 });
  const nextFlareTimeRef = useRef<number>(5); // Start first flare after 5s
  
  const propsRef = useRef({ targetBodyName, viewpoint, onManualCameraMove });
  useEffect(() => {
    propsRef.current = { targetBodyName, viewpoint, onManualCameraMove };
  }, [targetBodyName, viewpoint, onManualCameraMove]);

  useEffect(() => {
    if (!mountRef.current) return;

    const currentMount = mountRef.current;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000011);
    scene.fog = new THREE.FogExp2(0x000011, 0.001);

    // Camera
    const camera = new THREE.PerspectiveCamera(75, currentMount.clientWidth / currentMount.clientHeight, 0.1, 2000);
    camera.position.set(0, 150, 280);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    currentMount.appendChild(renderer.domElement);

    // Post-processing
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(currentMount.clientWidth, currentMount.clientHeight),
      1.2,
      0.6,
      0.88
    );
    composer.addPass(bloomPass);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 20;
    controls.maxDistance = 600;

    const handleControlStart = () => {
        if (propsRef.current.targetBodyName) {
            propsRef.current.onManualCameraMove();
        }
    };
    controls.addEventListener('start', handleControlStart);

    // Lights
    const pointLight = new THREE.PointLight(0xffffff, 2.0, 0, 1);
    pointLight.position.set(0, 0, 0);
    scene.add(pointLight);
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.05);
    scene.add(ambientLight);

    // Stars
    const starCount = 20000;
    const starGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        const theta = 2 * Math.PI * Math.random();
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 800 + Math.random() * 400;
        positions[i3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i3 + 2] = r * Math.cos(phi);
        const c = new THREE.Color();
        c.setHSL(0.5 + Math.random() * 0.2, 0.7, 0.5 + Math.random() * 0.3);
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMaterial = new THREE.PointsMaterial({
        size: 2.5,
        vertexColors: true,
        sizeAttenuation: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    const customMaterials: Record<string, THREE.ShaderMaterial> = {};
    let saturnRings: THREE.Points | null = null;
    
    SOLAR_SYSTEM_DATA.forEach(data => {
      const geometry = new THREE.SphereGeometry(data.radius, 64, 64);
      let mesh: THREE.Mesh;
      let material;

      const createPlanetMaterial = (fragmentShader: string) => new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uLightPosition: { value: pointLight.position }
        },
        vertexShader: planetVertexShader,
        fragmentShader,
      });

      switch (data.name) {
        case 'Sun':
          material = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: sunVertexShader,
            fragmentShader: sunFragmentShader,
          });
          customMaterials.Sun = material;
          break;
        case 'Mercury':
          material = createPlanetMaterial(mercuryFragmentShader);
          customMaterials.Mercury = material;
          break;
        case 'Venus':
          material = createPlanetMaterial(venusFragmentShader);
          customMaterials.Venus = material;
          break;
        case 'Earth':
          material = createPlanetMaterial(earthFragmentShader);
          customMaterials.Earth = material;
          break;
        case 'Mars':
          material = createPlanetMaterial(marsFragmentShader);
          customMaterials.Mars = material;
          break;
        case 'Jupiter':
          material = createPlanetMaterial(jupiterFragmentShader);
          customMaterials.Jupiter = material;
          break;
        case 'Saturn':
          material = createPlanetMaterial(saturnFragmentShader);
          customMaterials.Saturn = material;
          break;
        case 'Uranus':
            material = createPlanetMaterial(uranusFragmentShader);
            customMaterials.Uranus = material;
            break;
        case 'Neptune':
            material = createPlanetMaterial(neptuneFragmentShader);
            customMaterials.Neptune = material;
            break;
        default:
          material = new THREE.MeshStandardMaterial({
            color: data.color,
            roughness: 0.8,
            metalness: 0.2
          });
      }
      mesh = new THREE.Mesh(geometry, material);

      if (data.name === 'Saturn') {
        const ringCount = 50000;
        const ringGeometry = new THREE.BufferGeometry();
        const positions = new Float32Array(ringCount * 3);
        const randoms = new Float32Array(ringCount);
        const innerRadius = data.radius + 4;
        const outerRadius = data.radius + 12;

        for (let i = 0; i < ringCount; i++) {
            const i3 = i * 3;
            const r = Math.sqrt(Math.random() * (outerRadius * outerRadius - innerRadius * innerRadius) + innerRadius * innerRadius);
            const theta = Math.random() * 2 * Math.PI;
            positions[i3] = r * Math.cos(theta);
            positions[i3 + 1] = (Math.random() - 0.5) * 0.5;
            positions[i3 + 2] = r * Math.sin(theta);
            randoms[i] = Math.random();
        }
        
        ringGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        ringGeometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
        
        const ringMaterial = new THREE.ShaderMaterial({
            vertexShader: ringVertexShader,
            fragmentShader: ringFragmentShader,
            uniforms: {
                uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
                uLightPosition: { value: pointLight.position }
            },
            transparent: true,
            blending: THREE.NormalBlending,
            depthWrite: false
        });

        saturnRings = new THREE.Points(ringGeometry, ringMaterial);
        saturnRings.rotation.x = 0.3 * Math.PI;
        scene.add(saturnRings);
      }
      
      celestialBodiesRef.current.push({ mesh, data });
      scene.add(mesh);

      if (data.orbitalRadius > 0) {
        const orbitGeometry = new THREE.TorusGeometry(data.orbitalRadius, 0.1, 16, 200);
        const orbitMaterial = new THREE.MeshBasicMaterial({ color: 0x666666, transparent: true, opacity: 0.5 });
        const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
        orbit.rotation.x = Math.PI / 2;
        scene.add(orbit);
      }
    });

    const triggerSolarFlare = (scene: THREE.Scene, currentTime: number) => {
        if (flareRef.current.mesh) return;

        const sunData = SOLAR_SYSTEM_DATA.find(b => b.name === 'Sun');
        if (!sunData) return;
        const sunRadius = sunData.radius;

        const startPhi = Math.random() * Math.PI;
        const startTheta = Math.random() * 2 * Math.PI;
        const startPoint = new THREE.Vector3().setFromSphericalCoords(sunRadius * 1.05, startPhi, startTheta);
        
        const midPointHeight = sunRadius * (1.5 + Math.random() * 1.5);
        const midPoint = new THREE.Vector3().setFromSphericalCoords(
            midPointHeight, 
            startPhi + (Math.random() - 0.5) * 1.5,
            startTheta + (Math.random() - 0.5) * 2.0
        );

        const endPoint = new THREE.Vector3().setFromSphericalCoords(
            sunRadius * 1.05,
            startPhi + (Math.random() - 0.5) * 2,
            startTheta + (Math.random() - 0.5) * 3
        );
        
        const curve = new THREE.CatmullRomCurve3([startPoint, midPoint, endPoint]);
        const geometry = new THREE.TubeGeometry(curve, 64, 0.8, 16, false);
        const material = new THREE.ShaderMaterial({
            vertexShader: flareVertexShader,
            fragmentShader: flareFragmentShader,
            uniforms: {
                uTime: { value: 0 },
                uProgress: { value: 0 },
            },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);
        
        flareRef.current = {
            mesh,
            startTime: currentTime,
            duration: 3 + Math.random() * 3,
        };
    };

    const clock = new THREE.Clock();
    const targetPosition = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();

    const animate = () => {
      requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      Object.values(customMaterials).forEach(mat => {
        mat.uniforms.uTime.value = elapsedTime;
      });

      celestialBodiesRef.current.forEach(({ mesh, data }) => {
        if (data.rotationPeriod !== 0) {
            mesh.rotation.y = elapsedTime * (1 / data.rotationPeriod) * 5;
        }
        if (data.orbitalPeriod !== 0) {
            const scaledOrbitalPeriod = Math.sqrt(data.orbitalPeriod);
            const baseSpeed = 20;
            const angle = elapsedTime * (baseSpeed / scaledOrbitalPeriod);

            mesh.position.x = data.orbitalRadius * Math.cos(angle);
            mesh.position.z = data.orbitalRadius * Math.sin(angle);
        }
        if (data.name === 'Saturn' && saturnRings) {
            saturnRings.position.copy(mesh.position);
        }
      });
      
      const { targetBodyName, viewpoint } = propsRef.current;
      const targetObject = celestialBodiesRef.current.find(b => b.data.name === targetBodyName);

      if (targetObject) {
        const targetMesh = targetObject.mesh;
        let positionOffset: THREE.Vector3;
        let lookAtOffset: THREE.Vector3;

        if (viewpoint) {
            positionOffset = new THREE.Vector3(viewpoint.cameraPosition.x, viewpoint.cameraPosition.y, viewpoint.cameraPosition.z);
            lookAtOffset = viewpoint.lookAt ? new THREE.Vector3(viewpoint.lookAt.x, viewpoint.lookAt.y, viewpoint.lookAt.z) : new THREE.Vector3(0, 0, 0);
        } else {
            // Default view if no specific viewpoint is selected
            const bodyData = targetObject.data;
            const defaultOffset = bodyData.radius * 3 + 20;
            positionOffset = new THREE.Vector3(0, defaultOffset / 3, defaultOffset);
            lookAtOffset = new THREE.Vector3(0, 0, 0);
        }
        
        targetPosition.copy(targetMesh.position).add(positionOffset);
        targetLookAt.copy(targetMesh.position).add(lookAtOffset);
        
        // Use a smaller lerp factor for smoother transitions
        camera.position.lerp(targetPosition, 0.04);
        controls.target.lerp(targetLookAt, 0.04);
      }

      if (flareRef.current.mesh) {
        const flare = flareRef.current;
        const progress = (elapsedTime - flare.startTime) / flare.duration;
        
        if (progress < 1.0) {
            (flare.mesh.material as THREE.ShaderMaterial).uniforms.uProgress.value = progress;
            (flare.mesh.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsedTime;
        } else {
            scene.remove(flare.mesh);
            flare.mesh.geometry.dispose();
            (flare.mesh.material as THREE.Material).dispose();
            flareRef.current.mesh = null;
            nextFlareTimeRef.current = elapsedTime + 8 + Math.random() * 15; // Next flare in 8-23s
        }
      } else if (elapsedTime > nextFlareTimeRef.current) {
          triggerSolarFlare(scene, elapsedTime);
      }

      controls.update();
      composer.render();
    };

    animate();

    const handleResize = () => {
      if (currentMount) {
        camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
        composer.setSize(currentMount.clientWidth, currentMount.clientHeight);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlStart);

      if (currentMount && renderer.domElement) {
        currentMount.removeChild(renderer.domElement);
      }
      
      if (flareRef.current.mesh) {
          scene.remove(flareRef.current.mesh);
          flareRef.current.mesh.geometry.dispose();
          (flareRef.current.mesh.material as THREE.Material).dispose();
      }

      celestialBodiesRef.current = [];
      
      if (saturnRings) {
        saturnRings.geometry.dispose();
        (saturnRings.material as THREE.Material).dispose();
      }
      stars.geometry.dispose();
      (stars.material as THREE.Material).dispose();

      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach(material => material.dispose());
          } else if (object.material) {
            object.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="absolute top-0 left-0 w-full h-full z-0" />;
};

export default SolarSystem;
