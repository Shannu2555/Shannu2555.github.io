// Study 05: the digital-twin monitor illustration.
import twinScene from "../../scenes/twin.js";
import { adapt } from "./legacy.js";

export function create(ctx, station) {
  return adapt(twinScene, ctx, station);
}
