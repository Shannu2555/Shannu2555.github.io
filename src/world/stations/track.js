// Study 02: nonlinear model predictive control and pure pursuit, replayed from the recorded laps.
import trackingScene from "../../scenes/tracking.js";
import { adapt } from "./legacy.js";

export function create(ctx, station) {
  return adapt(trackingScene, ctx, station);
}
