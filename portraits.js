import { ce as React } from "./runtime.js";

// The source sheet follows division order, five columns by four rows.
export function portrait(division, variant = "", artId) {
  const i = division - 1;
  return React.createElement("span", {
    className: "portrait " + variant,
    "aria-hidden": true,
    "data-art-id": artId,
    style: { "--column": i % 5, "--row": Math.floor(i / 5) },
  });
}
