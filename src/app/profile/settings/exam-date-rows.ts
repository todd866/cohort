import { isMd1Program, MD1_EXAMS } from '@/lib/md1-program';
import { isMd2Program, MD2_EXAMS } from '@/lib/md2-program';
import { isMd4Program, MD4_EXAMS } from '@/lib/md4-program';
import { ROTATIONS, defaultExamDateFor } from '@/lib/rotations';

export interface ExamDateRow {
  id: string;
  shortName: string;
  /** YYYY-MM-DD, or '' when no date is on file. */
  examDate: string;
}

/**
 * The exam-date rows Settings offers. A first-year dates KAT4 and the MMCA
 * themselves (no MD1 calendar is on file, so nothing is prefilled); a
 * second-year edits KAT5-8, prefilled from the MD2 planner; everyone else edits
 * the Year 3 blocks, prefilled from the block calendar.
 */
export function examDateRows(
  institution: string | null | undefined,
  personal: ReadonlyMap<string, Date | null>,
  /** The learner's stream: block defaults are their own exams, not Track 3's. */
  track: number | null = null,
): ExamDateRow[] {
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  if (isMd1Program(institution)) {
    return MD1_EXAMS.map((exam) => {
      const date = personal.get(exam.id);
      return { id: exam.id, shortName: exam.short, examDate: date ? iso(date) : '' };
    });
  }
  if (isMd2Program(institution)) {
    // A second-year has the planner's KAT5-8 dates on file, so they are
    // prefilled; a date the learner has set wins.
    return MD2_EXAMS.map((exam) => {
      const date = personal.get(exam.id);
      return { id: exam.id, shortName: exam.short, examDate: date ? iso(date) : exam.examDate };
    });
  }
  if (isMd4Program(institution)) {
    return MD4_EXAMS.map((exam) => {
      const date = personal.get(exam.id);
      return { id: exam.id, shortName: exam.short, examDate: date ? iso(date) : '' };
    });
  }
  return ROTATIONS.map((rotation) => ({
    id: rotation.id,
    shortName: rotation.shortName,
    examDate: iso(personal.get(rotation.id) ?? defaultExamDateFor(rotation.id, track) ?? rotation.defaultExamDate),
  }));
}
