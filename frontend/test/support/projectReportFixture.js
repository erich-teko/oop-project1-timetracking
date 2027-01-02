/** Projekt "Hosting" vom 01.11. bis 23.11.2026, wie es vom Backend kommt (AK-25.1 bis AK-25.5, Demo-Daten). */
export const HOSTING_REPORT = Object.freeze({
  project: {
    id: 2,
    name: "Hosting",
    description: "Server und Datenbank\nfür den Webshop",
    customerName: "Meier Hans",
    targetHours: 10,
    actualMinutes: 375,
    budgetPercent: 63,
    isOverBudget: false,
  },
  startDate: "2026-11-01",
  endDate: "2026-11-23",
  totalMinutes: 255,
  entries: [
    {
      id: 3, startDate: "2026-11-23", startTime: "13:00", endDate: "2026-11-23", endTime: "15:15",
      isRunning: false, periodMinutes: 135, durationMinutes: 135, description: "Server eingerichtet",
    },
    {
      id: 4, startDate: "2026-11-23", startTime: "22:00", endDate: "2026-11-24", endTime: "02:00",
      isRunning: false, periodMinutes: 120, durationMinutes: 240, description: "Datenbank migriert",
    },
  ],
});
