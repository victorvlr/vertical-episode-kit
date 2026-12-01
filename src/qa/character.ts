import { assertAllActionsValid } from "../kit2d/pose";
import { Finding, finding } from "./types";

export function checkCharacter(): Finding[] {
  try {
    assertAllActionsValid(45);
    return [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [finding("character", "pose-invalid", msg)];
  }
}
