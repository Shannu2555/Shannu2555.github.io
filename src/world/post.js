// Post-processing for the high tier only: multisampled scene render, ground-truth ambient
// occlusion for contact shadows and crevices, then tone mapping in the output pass. The AO
// pass skips everything that is not solid (transparent glass, spray, the line's glow, labels)
// so nothing casts a dark halo, and it is switched off for the distant map views where it
// would only double the draw calls.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

class SolidGTAOPass extends GTAOPass {
  _overrideVisibility() {
    const cache = this._visibilityCache;
    this.scene.traverse((object) => {
      if (!object.visible) return;
      const material = object.material;
      const soft = object.isPoints || object.isLine || object.isLine2 || object.isSprite || object.userData.noAO || (material && !Array.isArray(material) && (material.transparent || material.blending === THREE.AdditiveBlending || material.isShaderMaterial));
      if (soft) {
        object.visible = false;
        cache.push(object);
      }
    });
  }
}

export function createPost(renderer, scene, camera, width, height) {
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new SolidGTAOPass(scene, camera, width, height, undefined, { radius: 0.25, distanceExponent: 1.6, thickness: 1.4, scale: 1.1, samples: 12, distanceFallOff: 1 });
  ao.blendIntensity = 0;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  let strength = 0;
  return {
    composer,
    ao,
    setSize(w, h) {
      composer.setSize(w, h); // also resizes every pass at the current pixel ratio
    },
    setPixelRatio(ratio) {
      composer.setPixelRatio(ratio);
    },
    /** distance: camera to what it looks at, in metres. AO fades out for wide and map views. */
    render(dt, distance) {
      const want = distance < 30 ? 1 : 0;
      strength += (want - strength) * (1 - Math.exp(-dt * 3));
      ao.enabled = strength > 0.02;
      if (ao.enabled) {
        ao.blendIntensity = strength * 0.9;
        // the sampling radius follows the scale of the subject on screen
        ao.updateGtaoMaterial({ radius: THREE.MathUtils.clamp(distance * 0.055, 0.04, 0.55) });
      }
      composer.render(dt);
    },
    dispose() {
      ao.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
