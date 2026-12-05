import { notFound } from "next/navigation";
import { PrepSession } from "@/components/prep-session";
import { q } from "@/lib/db/local";
import { myRecord } from "@/lib/me";
import type { Answer, Feedback, Question, Report } from "@/lib/prep";

export const maxDuration = 120;

export default async function PrepPage({ params }: { params: Promise<{ id: string }> }) {
  const { c } = await myRecord();
  const id = (await params).id;
  const [s] = await q<{ questions: Question[]; report: Report | null; job: string | null; tips: string[] | null; employer: string | null }>(
    `select s.questions, s.report, s.tips, j.employer, j.title || ' at ' || j.employer job from interview_sessions s left join jobs j on j.id=s.job_id
     where s.id::text=$1 and s.candidate_id=$2`, [id, c.id]);
  if (!s) notFound();
  const rows = await q<{ answer: string; feedback: Feedback & { index: number } }>("select answer, feedback from interview_answers where session_id=$1 and candidate_id=$2", [id, c.id]);
  const answers: Answer[] = rows.map((r) => ({ index: r.feedback.index, answer: r.answer, feedback: r.feedback }));
  return <PrepSession id={id} title={s.job ?? "General interview"} questions={s.questions} answers={answers} report={s.report} tips={s.tips ?? []} employer={s.employer} />;
}
