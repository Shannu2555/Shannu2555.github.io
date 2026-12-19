// Study 03: five laps stacked in time — ground truth, wheel odometry and the fused estimate.
import fusionScene from "../../scenes/fusion.js";
import { adapt } from "./legacy.js";

export function create(ctx, station) {
  return adapt(fusionScene, ctx, station);
}
