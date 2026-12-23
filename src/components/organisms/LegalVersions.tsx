"use client";

import { type ReactNode, useState } from "react";
import { useVisitorRegion, type VisitorRegion } from "@/hooks/useVisitorRegion";

interface LegalVersionsProps {
  versions: { audience: VisitorRegion; label: string; content: ReactNode }[];
  groupLabel: string;
  note: string;
}

/** Muestra la versión del país del visitante y deja ver la otra. */
export function LegalVersions({ versions, groupLabel, note }: LegalVersionsProps) {
  const region = useVisitorRegion();
  const [picked, setPicked] = useState<VisitorRegion | null>(null);
  const wanted = picked ?? region;
  const shown = versions.find((version) => version.audience === wanted) ?? versions[0];

  return (
    <>
      {versions.length > 1 && (
        <div className="mb-8">
          <div
            role="group"
            aria-label={groupLabel}
            className="inline-flex flex-wrap gap-1 rounded-3xl border border-violet-100 bg-white p-1"
          >
            {versions.map(({ audience, label }) => (
              <button
                key={audience}
                type="button"
                aria-pressed={shown.audience === audience}
                onClick={() => setPicked(audience)}
                className={`rounded-full px-4 py-2.5 text-sm font-bold ${
                  shown.audience === audience ? "bg-violet-700 text-white" : "text-gray-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-3 max-w-2xl text-sm text-gray-500">{note}</p>
        </div>
      )}
      <div key={shown.audience}>{shown.content}</div>
    </>
  );
}
