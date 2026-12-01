import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Action, Character, KIT_HERO, jointsForAction, poseTense } from "./Character";

export type PosePreviewAction = Action | "tense";

export type PosePreviewProps = {
  action: PosePreviewAction;
  timeSec?: number;
  kickProgress?: number;
  label?: string;
};

/** Isolated full-body stills/contact-sheet frames. Not used in the episode itself. */
export const PosePreview: React.FC<PosePreviewProps> = ({
  action = "idle",
  timeSec,
  kickProgress,
  label,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = timeSec ?? frame / fps;
  const progress = kickProgress ?? (action === "kick" || action === "fall" ? Math.min(1, t) : undefined);
  const joints = action === "tense" ? poseTense(t) : jointsForAction(action, t, progress);
  const standingAction: Action | undefined = action === "tense" ? "idle" : action;
  const caption = (label ?? `${action}${progress !== undefined ? ` u=${progress.toFixed(2)}` : ` t=${t.toFixed(2)}`}`).toUpperCase();

  return (
    <AbsoluteFill style={{ background: "#0B1A12" }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <rect width={1080} height={1920} fill="#0B1A12" />
        <rect x={0} y={1480} width={1080} height={440} fill="#1E6B32" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={i * 120} y={1480} width={60} height={440} fill="#185A2A" opacity={0.55} />
        ))}
        <line x1={0} y1={1500} x2={1080} y2={1500} stroke="#F4F0EA" strokeWidth={4} opacity={0.35} />
        <Character
          x={540}
          y={1500}
          height={900}
          kit={KIT_HERO}
          number="10"
          face={action === "celebrate" ? "grin" : action === "fall" ? "shock" : "tense"}
          joints={joints}
          action={standingAction}
        />
        <text
          x={540}
          y={1680}
          textAnchor="middle"
          fontFamily="Arial Black, Arial, sans-serif"
          fontWeight={900}
          fontSize={42}
          fill="#F4F0EA"
          stroke="#0B1A12"
          strokeWidth={8}
          style={{ paintOrder: "stroke fill" }}
        >
          {caption}
        </text>
      </svg>
    </AbsoluteFill>
  );
};
