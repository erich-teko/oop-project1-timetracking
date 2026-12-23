import WeekReportSection from "@/components/WeekReportSection";

/** Seite "Auswertungen". Jede Auswertung ist ein eigener Bereich (US-24). */
function ReportsPage() {
  return (
    <section>
      <h2 className="mb-6 text-2xl font-semibold">Auswertungen</h2>
      <WeekReportSection />
    </section>
  );
}

export default ReportsPage;
