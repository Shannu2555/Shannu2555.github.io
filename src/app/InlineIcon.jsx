// An icon drawn inline instead of through the sprite, for icons whose parts animate on their own
// (the explode and brake symbols, the brand mark). The drawings come from tools/icons/build-icons.mjs.
import { INLINE_ICONS } from "./icons.generated.js";

export function InlineIcon({ name, ...attributes }) {
  const icon = INLINE_ICONS[name];
  if (!icon) throw new Error(`InlineIcon: no drawing for "${name}"; run node tools/icons/build-icons.mjs`);
  return (
    <svg
      {...attributes}
      data-icon={name}
      viewBox={icon.viewBox}
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  );
}
