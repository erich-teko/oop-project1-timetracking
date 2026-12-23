import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatShare, projectColor, ringSegments } from "@/lib/projectRing";
import { formatDuration } from "@/lib/timeFormat";

const SIZE = 240;
const CENTER = SIZE / 2;
const RADIUS = 76;
const RING_WIDTH = 28;
const LABEL_RADIUS = 107;
const GAP = 2;
const MIN_ARC = 1;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Kleinere Abschnitte bieten keinen Platz für die Prozentzahl. Sie steht immer in der Liste. */
const MIN_LABELED_SHARE = 0.05;

/**
 * Ring mit den Anteilen der Projekte und daneben die Liste mit Farbe, Kunde, Dauer und Anteil (AK-24.2).
 * Zeigt die Maus auf einen Abschnitt oder eine Zeile, hebt sich beides hervor, und die Mitte nennt das Projekt.
 *
 * @param {{
 *   projects: import("@/api/reportApi").WeekReport["projects"],
 *   totalMinutes: number,
 * }} props projects ist nicht leer
 */
function ProjectRing({ projects, totalMinutes }) {
  const [activeId, setActiveId] = useState(null);
  const segments = ringSegments(projects, totalMinutes);
  const active = segments.find((segment) => segment.projectIds.includes(activeId));

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <div className="relative w-60 shrink-0" aria-hidden="true">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full">
          {segments.map((segment) => (
            <Segment
              key={segment.projectIds[0]}
              segment={segment}
              isOnly={segments.length === 1}
              isFaded={active !== undefined && active !== segment}
              onEnter={() => setActiveId(segment.projectIds[0])}
              onLeave={() => setActiveId(null)}
            />
          ))}
        </svg>
        <RingCenter active={active} totalMinutes={totalMinutes} />
      </div>
      <ProjectTable projects={projects} totalMinutes={totalMinutes} active={active} onActivate={setActiveId} />
    </div>
  );
}

/** Ein Abschnitt als Strich auf dem Kreis, mit seiner Prozentzahl ausserhalb des Rings. */
function Segment({ segment, isOnly, isFaded, onEnter, onLeave }) {
  let gap = GAP;
  if (isOnly) {
    gap = 0;
  }
  const arc = Math.max(segment.share * CIRCUMFERENCE - gap, MIN_ARC);

  let opacity = 1;
  if (isFaded) {
    opacity = 0.35;
  }

  const middle = (segment.start + segment.share / 2) * 2 * Math.PI;

  return (
    <g className="transition-opacity" opacity={opacity} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        fill="none"
        stroke={segment.color}
        strokeWidth={RING_WIDTH}
        strokeDasharray={`${arc} ${CIRCUMFERENCE - arc}`}
        strokeDashoffset={-segment.start * CIRCUMFERENCE}
        transform={`rotate(-90 ${CENTER} ${CENTER})`}
      />
      {segment.share >= MIN_LABELED_SHARE && (
        <text
          x={CENTER + LABEL_RADIUS * Math.sin(middle)}
          y={CENTER - LABEL_RADIUS * Math.cos(middle)}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-foreground text-[11px] font-medium"
        >
          {formatShare(segment.share)}
        </text>
      )}
    </g>
  );
}

/** Mitte des Rings: die Wochensumme oder der hervorgehobene Abschnitt. */
function RingCenter({ active, totalMinutes }) {
  let label = "Total";
  let minutes = totalMinutes;
  if (active !== undefined) {
    label = active.label;
    minutes = active.minutes;
  }

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-2xl font-semibold">{formatDuration(minutes)}</span>
      <span className="max-w-26 truncate text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

function ProjectTable({ projects, totalMinutes, active, onActivate }) {
  return (
    <div className="w-full min-w-0 flex-1">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Projekt</TableHead>
            <TableHead className="text-right">Dauer</TableHead>
            <TableHead className="text-right">Anteil</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project, index) => (
            <TableRow
              key={project.projectId}
              data-state={active?.projectIds.includes(project.projectId) && "selected"}
              onMouseEnter={() => onActivate(project.projectId)}
              onMouseLeave={() => onActivate(null)}
            >
              <TableCell className="whitespace-normal">
                <div className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-1 size-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: projectColor(index, projects.length) }}
                  />
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-medium">{project.projectName}</p>
                    <p className="text-xs text-muted-foreground">{project.customerName}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatDuration(project.totalMinutes)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {formatShare(project.totalMinutes / totalMinutes)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default ProjectRing;
