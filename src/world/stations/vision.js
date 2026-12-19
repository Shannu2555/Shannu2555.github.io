// Study 04: the camera line follower's track under difficult light, with the recorded runs.
import visionScene from "../../scenes/vision.js";
import { adapt } from "./legacy.js";

export function create(ctx, station) {
  return adapt(visionScene, ctx, station);
}
