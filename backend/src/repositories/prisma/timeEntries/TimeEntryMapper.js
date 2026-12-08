import { TimeEntry } from '../../../domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../domain/timeEntries/TimeRange.js';

export class TimeEntryMapper {
  toDomain({ start, end, ...data }) {
    return new TimeEntry({ ...data, range: new TimeRange(start, end) });
  }

  toPersistence(entry) {
    return {
      userId: entry.userId,
      projectId: entry.projectId,
      description: entry.description,
      start: entry.range.start,
      end: entry.range.end,
    };
  }
}
