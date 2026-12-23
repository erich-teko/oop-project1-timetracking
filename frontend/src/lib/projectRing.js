/**
 * Geometrie des Rings mit den Anteilen der Projekte (AK-24.2).
 * Reine Darstellung: Die Summen kommen fertig vom Backend.
 */

/** So viele Abschnitte bleiben gut unterscheidbar. Zu jedem gehört eine Farbe --series-1 bis --series-6. */
export const MAX_SEGMENTS = 6;

const REST_LABEL = "Übrige";
const REST_COLOR = "var(--muted-foreground)";
const PERCENT = 100;

/**
 * Farbe eines Projekts nach seinem Platz in der Liste.
 * Bei mehr als sechs Projekten sind alle ab dem sechsten grau, wie der Abschnitt "Übrige".
 *
 * @param {number} index Platz in der Liste, ab 0
 * @param {number} projectCount Anzahl aller Projekte
 * @returns {string} CSS-Farbe
 */
export function projectColor(index, projectCount) {
  if (index >= ownSegmentCount(projectCount)) {
    return REST_COLOR;
  }
  return `var(--series-${index + 1})`;
}

/**
 * Abschnitte des Rings, im Uhrzeigersinn ab oben.
 *
 * @param {import("@/api/reportApi").WeekReport["projects"]} projects vom Backend, meiste Zeit zuerst
 * @param {number} totalMinutes Wochensumme
 * @returns {Array<{ label: string, color: string, minutes: number, start: number, share: number, projectIds: number[] }>}
 *   start und share sind Teile des ganzen Rings von 0 bis 1
 */
export function ringSegments(projects, totalMinutes) {
  const ownCount = ownSegmentCount(projects.length);
  const parts = projects.slice(0, ownCount).map((project, index) => ({
    label: project.projectName,
    color: projectColor(index, projects.length),
    minutes: project.totalMinutes,
    projectIds: [project.projectId],
  }));

  const rest = projects.slice(ownCount);
  if (rest.length > 0) {
    parts.push({
      label: REST_LABEL,
      color: REST_COLOR,
      minutes: sumOf(rest.map((project) => project.totalMinutes)),
      projectIds: rest.map((project) => project.projectId),
    });
  }

  return parts.map((part, index) => ({
    ...part,
    start: sumOf(parts.slice(0, index).map(({ minutes }) => minutes)) / totalMinutes,
    share: part.minutes / totalMinutes,
  }));
}

/**
 * Anteil in ganzen Prozent, zum Beispiel "81 %". Ein sehr kleiner Anteil erscheint als "< 1 %".
 * @param {number} share Teil von 0 bis 1
 * @returns {string}
 */
export function formatShare(share) {
  const percent = Math.round(share * PERCENT);
  if (percent === 0 && share > 0) {
    return "< 1 %";
  }
  return `${percent} %`;
}

function ownSegmentCount(projectCount) {
  if (projectCount > MAX_SEGMENTS) {
    return MAX_SEGMENTS - 1;
  }
  return projectCount;
}

function sumOf(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0);
}
