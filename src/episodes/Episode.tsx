import React from "react";
import { resolveStyle } from "../style";
import { Episode2D } from "./Episode2D";
import { Episode3D, EpisodeProps } from "./Episode3D";

export type { EpisodeProps };

/** Picks the 2D (sports / default) or 3D (horror / atmosphere) renderer from the briefing. */
export const Episode: React.FC<EpisodeProps> = (props) => {
  const style = resolveStyle(props.briefing);
  if (style === "3d") return <Episode3D {...props} />;
  return <Episode2D {...props} />;
};
