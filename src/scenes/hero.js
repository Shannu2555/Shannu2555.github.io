// Figure 0: the warehouse map grows from the robot's recorded mapping drive (slam_toolbox
// snapshots and the ground-truth pose), then the robot drives the tuned 20-goal route.
import * as THREE from "three";
import { loadJSON } from "../data.js";
import {
  COLORS, addRig, shadowCatcher, makeRobot, placeRobot, samplePath, ribbonGeometry, flat,
  mergeGeometries, circlePoints, orbit, fitRadius, clamp, lerp,
} from "../gl/kit.js";
import { buildWarehouse, trueGrid } from "./warehouse-model.js";

const MAP_SPEED = 15; // simulated seconds per real second while mapping
const TOUR_SPEED = 11;
const RAYS = 90;

export default async function hero(stage) {
  const data = await loadJSON("warehouse.json");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, stage.width / stage.height, 0.5, 200);
  const model = buildWarehouse(data, { grow: true });
  scene.add(model.group);
  addRig(scene, { span: 15, mapSize: 2048 });
  scene.add(shadowCatcher(40, 30, { opacity: 0.16 }));

  const hero = stage.element.closest(".hero");
  const phaseText = hero?.querySelector("[data-hero-phase]");
  const say = (text) => {
    if (phaseText && phaseText.textContent !== text) phaseText.textContent = text;
  };

  // ---------------------------------------------------------------- robot + lidar
  const robot = makeRobot({ radius: 0.2 });
  robot.scale.setScalar(1.35); // drawn a little larger than life so it reads at this distance
  model.group.add(robot);
  const grid = trueGrid(data);
  const rayPositions = new Float32Array(RAYS * 2 * 3);
  const rayGeometry = new THREE.BufferGeometry();
  rayGeometry.setAttribute("position", new THREE.BufferAttribute(rayPositions, 3));
  const rays = new THREE.LineSegments(rayGeometry, new THREE.LineBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.28, depthWrite: false }));
  const hitPositions = new Float32Array(RAYS * 3);
  const hitGeometry = new THREE.BufferGeometry();
  hitGeometry.setAttribute("position", new THREE.BufferAttribute(hitPositions, 3));
  const hits = new THREE.Points(hitGeometry, new THREE.PointsMaterial({ color: COLORS.blue, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false }));
  rays.frustumCulled = false;
  hits.frustumCulled = false;
  model.group.add(rays, hits);

  // ---------------------------------------------------------------- tour: trail and goals
  const tour = model.runPath("tuned");
  const tourHz = data.runs.tuned.hz;
  const tourSamples = tour.length / 3;
  const tourPoints = [];
  for (let n = 0; n < tourSamples; n++) tourPoints.push([tour[n * 3], tour[n * 3 + 1]]);
  const trailGeometry = ribbonGeometry(tourPoints, 0.035, 0.006);
  const trail = new THREE.Mesh(trailGeometry, flat(COLORS.vermilion, 0.72));
  trail.renderOrder = 2;
  trailGeometry.setDrawRange(0, 0);
  model.group.add(trail);

  const goals = data.runs.tuned.goals;
  const markGeometry = mergeGeometries([
    ribbonGeometry(circlePoints(0, 0, 0.14, 40), 0.018, 0.005),
    ribbonGeometry([[-0.22, 0], [0.22, 0]], 0.014, 0.005),
    ribbonGeometry([[0, -0.22], [0, 0.22]], 0.014, 0.005),
  ]);
  const markMaterial = flat(COLORS.ink, 0.85);
  const stopMaterial = new THREE.MeshStandardMaterial({ color: COLORS.vermilion, roughness: 0.5 });
  const goalMarks = goals.map((g) => {
    const mark = new THREE.Mesh(markGeometry, markMaterial);
    mark.position.set(g.gx, 0, -g.gy);
    mark.visible = false;
    const stop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), stopMaterial);
    stop.position.set(g.sx, 0.015, -g.sy);
    stop.castShadow = true;
    stop.visible = false;
    model.group.add(mark, stop);
    return { goal: g, mark, stop };
  });
  const goalLabel = stage.labels.add("", "tag--box");
  goalLabel.visible = false;

  // ---------------------------------------------------------------- timeline
  const state = { phase: "mapping", mapT: 0, tourT: 0, wait: 0, reached: -1 };
  const mappingSamples = model.mappingPath.length / 3;
  const mappingDuration = (mappingSamples - 1) / data.mapping.hz;
  const tourDuration = (tourSamples - 1) / tourHz;

  function setMapping(t) {
    model.uniforms.uTime.value = t;
    const [x, y, yaw] = samplePath(model.mappingPath, 3, t * data.mapping.hz);
    placeRobot(robot, x, y, yaw);
    const spin = t * 9;
    for (let r = 0; r < RAYS; r++) {
      const a = yaw + spin + (r / RAYS) * Math.PI * 2;
      const d = grid.cast(x, y, a);
      const hx = x + Math.cos(a) * d;
      const hy = y + Math.sin(a) * d;
      rayPositions.set([x, 0.21, -y, hx, 0.21, -hy], r * 6);
      hitPositions.set([hx, 0.21, -hy], r * 3);
    }
    rayGeometry.attributes.position.needsUpdate = true;
    hitGeometry.attributes.position.needsUpdate = true;
  }

  function setTour(t) {
    const f = t * tourHz;
    const [x, y, yaw] = samplePath(tour, 3, f);
    placeRobot(robot, x, y, yaw);
    trailGeometry.setDrawRange(0, Math.floor(clamp(f, 0, tourSamples - 1)) * 6);
    let reached = -1;
    for (let n = 0; n < goalMarks.length; n++) {
      const g = goalMarks[n];
      g.mark.visible = true;
      const done = t >= g.goal.tEnd;
      g.stop.visible = done;
      if (done) reached = n;
    }
    const next = goalMarks[Math.min(goalMarks.length - 1, reached + 1)];
    if (reached >= 0) {
      const g = goalMarks[reached].goal;
      const sinceStop = t - g.tEnd;
      if (sinceStop < 7 || reached === goalMarks.length - 1) {
        goalLabel.visible = true;
        goalLabel.position.set(g.sx - 6, 0.5, -g.sy + 4);
        goalLabel.el.innerHTML = `Goal ${String(g.n).padStart(2, "0")} · <b>${(g.err * 100).toFixed(1)} centimetres</b> <small>from the mark</small>`;
        say(`Goal ${String(g.n).padStart(2, "0")} of 20 — Navigation 2 reported success. Ground truth: ${(g.err * 100).toFixed(1)} centimetres away.`);
      } else {
        goalLabel.visible = false;
        say(`Driving to goal ${String(next.goal.n).padStart(2, "0")} of 20 with my tuned Navigation 2 parameters`);
      }
    } else {
      goalLabel.visible = false;
      say("Map saved. Driving to goal 01 of 20 with my tuned Navigation 2 parameters");
    }
  }

  function showMapping(visible) {
    rays.visible = visible;
    hits.visible = visible;
  }

  if (stage.reducedMotion) {
    state.phase = "still";
    model.uniforms.uTime.value = 1e6;
    showMapping(false);
    setTour(tourDuration);
    say("Twenty goals, all reported as succeeded; every stop within 7.5 centimetres of the mark.");
  } else {
    say("Mapping: building the map from the laser scanner");
  }

  // ---------------------------------------------------------------- camera
  const target = new THREE.Vector3(0, 0, 0);
  const view = { az: -0.42, el: 0.7, radius: 30, px: 0, py: 0 };
  const bounds = new THREE.Box3(new THREE.Vector3(-6.1, 0, -4.1), new THREE.Vector3(6.1, 0.4, 4.1));
  function frameCamera() {
    const wide = stage.width >= 980 && stage.element.classList.contains("stage--hero") && getComputedStyle(stage.element).position === "absolute";
    const aspect = stage.width / stage.height;
    camera.aspect = aspect;
    camera.clearViewOffset();
    if (wide) {
      // the model takes the space to the right of the introduction, so the text never sits on it
      const lede = hero?.querySelector(".hero__lede");
      const stageLeft = stage.element.getBoundingClientRect().left;
      const copyRight = lede ? lede.getBoundingClientRect().right - stageLeft + 28 : stage.width * 0.4;
      const share = clamp((stage.width - copyRight - 20) / stage.width, 0.44, 0.62);
      const centerX = stage.width - 20 - (share * stage.width) / 2;
      camera.setViewOffset(stage.width, stage.height, -(centerX - stage.width / 2), -stage.height * 0.02, stage.width, stage.height);
      camera.updateProjectionMatrix();
      const sub = new THREE.PerspectiveCamera(camera.fov, (stage.width * share) / stage.height, 0.5, 200);
      view.radius = fitRadius(sub, target, bounds, view.az, view.el, 0.97);
    } else {
      view.radius = fitRadius(camera, target, bounds, view.az, view.el, 0.98);
    }
    camera.updateProjectionMatrix();
  }
  frameCamera();

  function update(dt, time) {
    const k = 1 - Math.pow(0.002, dt);
    view.px = lerp(view.px, stage.hovering ? clamp(stage.pointer.x, -1, 1) : 0, k * 0.5);
    view.py = lerp(view.py, stage.hovering ? clamp(stage.pointer.y, -1, 1) : 0, k * 0.5);
    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.11) * 0.06;
    orbit(camera, target, view.radius, view.az + stage.drag.azimuth + sway + view.px * 0.05, view.el + view.py * 0.03);

    if (state.phase === "still") {
      return;
    }
    if (state.phase === "mapping") {
      state.mapT += dt * MAP_SPEED;
      showMapping(true);
      setMapping(Math.min(state.mapT, mappingDuration));
      if (state.mapT >= mappingDuration) {
        state.phase = "pause";
        state.wait = 0;
        say(`Map built: ${data.occ.i.length.toLocaleString("en-IN")} wall cells, ${data.mappingStats.walls_within_5cm_pct}% within 5 centimetres of the real walls`);
      }
    } else if (state.phase === "pause") {
      state.wait += dt;
      const fade = clamp(1 - state.wait / 1.2, 0, 1);
      rays.material.opacity = 0.28 * fade;
      hits.material.opacity = 0.9 * fade;
      if (state.wait > 2.6) {
        showMapping(false);
        state.phase = "tour";
        state.tourT = 0;
      }
    } else if (state.phase === "tour") {
      state.tourT += dt * TOUR_SPEED;
      setTour(Math.min(state.tourT, tourDuration));
      if (state.tourT >= tourDuration) {
        state.phase = "rest";
        state.wait = 0;
        say("Twenty goals, all reported as succeeded; every stop within 7.5 centimetres of the mark.");
      }
    } else if (state.phase === "rest") {
      state.wait += dt;
      if (state.wait > 6) {
        trail.material.opacity = 0.72 * clamp(1 - (state.wait - 6) / 1.2, 0, 1);
      }
      if (state.wait > 7.4) {
        trail.material.opacity = 0.72;
        state.phase = "tour";
        state.tourT = 0;
        goalMarks.forEach((g) => (g.stop.visible = false));
      }
    }
    // little lidar spin
    robot.userData.lidar.rotation.y += dt * 6;
  }

  return {
    scene,
    camera,
    update,
    resize() {
      frameCamera();
    },
    dispose() {},
  };
}
