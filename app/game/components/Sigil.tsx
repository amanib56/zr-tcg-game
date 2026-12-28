import { classById } from "../registry";
import type { ClassId } from "../types";

type SigilProps = { classId: ClassId; size?: "small" | "large" };

export function Sigil({ classId, size = "large" }: SigilProps) {
  const definition = classById(classId);
  return <span aria-hidden="true" style={{ "--accent": definition.accent } as React.CSSProperties} className={`font-serif text-(--accent) ${size === "small" ? "text-2xl" : "text-5xl"}`}>{definition.emblem}</span>;
}
