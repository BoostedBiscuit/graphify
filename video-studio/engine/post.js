// Post pass at the internal render resolution (scene -> render target -> this):
// tone mapping (when the renderer has it on) is applied here, after the grade.
// grade (contrast/saturation), edge-desaturating vignette, fine grain.
// The 2x nearest-neighbour upscale happens in the overlay compositor.
import * as THREE from 'three';

export class Post {
  constructor(renderer, w, h, o = {}) {
    this.renderer = renderer;
    const type = o.float === false ? THREE.UnsignedByteType : THREE.HalfFloatType;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: true, samples: o.msaa || 0 });
    this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.NearestFilter;
    this.uniforms = {
      tScene: { value: this.rt.texture },
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(w, h) },
      uVignette: { value: o.vignette ?? 0.62 },
      uDesat: { value: o.desat ?? 0.45 },
      uContrast: { value: o.contrast ?? 1.06 },
      uSat: { value: o.saturation ?? 1.08 },
      uGrain: { value: o.grain ?? 0.035 },
      uLift: { value: o.lift ?? 0.0 },
      uFade: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uRes;
        uniform float uTime,uVignette,uDesat,uContrast,uSat,uGrain,uLift,uFade;
        float hash(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
        void main(){
          vec3 c = texture2D(tScene, vUv).rgb;
          // grade in linear light
          float l = dot(c, vec3(0.2126,0.7152,0.0722));
          c = mix(vec3(l), c, uSat);
          c = pow(max(c, 0.0), vec3(uContrast));
          c += uLift;
          // vignette: darken + desaturate toward the corners (aspect-corrected)
          vec2 q = (vUv - 0.5) * vec2(uRes.x/uRes.y, 1.0) * 1.9;
          float d = length(q);
          float v = smoothstep(0.42, 1.25, d);
          float lv = dot(c, vec3(0.2126,0.7152,0.0722));
          c = mix(c, vec3(lv), v*uDesat);
          c *= 1.0 - v*uVignette;
          // grain (changes every frame)
          float g = hash(floor(vUv*uRes) + fract(uTime*7.31)*97.0) - 0.5;
          c += g * uGrain * (0.4 + l);
          c *= 1.0 - uFade;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(scene, camera, t) {
    this.uniforms.uTime.value = t;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.cam);
  }
}
