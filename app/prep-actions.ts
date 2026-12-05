"use server";
// Interview practice. Sessions and answers always belong to the signed-in candidate.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aiReady, generateJSON } from "@/lib/ai";
import { feedbackPrompt, questionsPrompt } from "@/lib/ai/prompts/interview.v1";
import { q } from "@/lib/db/local";
import { audit, candidates, jobs, logUsage } from "@/lib/db/queries";
import { requireCandidate } from "@/lib/auth";
import { type Answer, buildReport, plainTip, Feedback, keepTruthful, type Question, Questions } from "@/lib/prep";

const fail = (e: unknown) => ({ error: e instanceof Error ? e.message : "Something failed. Try again." });

export async function startPrep(_: { error: string } | null, form: FormData): Promise<{ error: string }> {
  const v = await requireCandidate();
  let id: string;
  try {
    if (!aiReady()) throw new Error("Interview practice needs the AI key in .env.local.");
    const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
    if (!c?.has_profile) throw new Error("Upload your resume first.");
    const jobId = String(form.get("job") ?? "") || null;
    const [job] = jobId ? await jobs(v.company_id, jobId) : [];
    const text = job ? `${job.title} at ${job.employer}. ${job.description ?? ""} Asks for: ${job.needs.map((n) => n[0]).join(", ")}`
      : `A general interview for a ${c.title || "role matching this profile"}.`;
    const out = await generateJSON("interview questions", Questions, questionsPrompt(c.profile, text), (u) => logUsage(v, "interview", u));
    const [row] = await q<{ id: string }>("insert into interview_sessions (company_id,candidate_id,job_id,questions,tips) values ($1,$2,$3,$4,$5) returning id",
      [v.company_id, v.candidateId, job?.id ?? null, JSON.stringify(out.questions.slice(0, 8)), JSON.stringify(out.tips.map(plainTip))]);
    await audit(v, "create", "interview_sessions", row!.id);
    id = row!.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/prep/${id}`);
}

async function ownSession(sessionId: string) {
  const v = await requireCandidate();
  const [s] = await q<{ questions: Question[] }>("select questions from interview_sessions where id::text=$1 and candidate_id=$2", [sessionId, v.candidateId]);
  if (!s) throw new Error("Practice session not found.");
  return { v, s };
}

export async function answerQuestion(sessionId: string, index: number, answer: string): Promise<{ error: string } | { feedback: Feedback }> {
  try {
    const { v, s } = await ownSession(sessionId);
    const question = s.questions[index];
    if (!question) throw new Error("Question not found.");
    if (answer.trim().length < 10) throw new Error("Write or say a fuller answer first.");
    const [c] = await candidates({ company_id: v.company_id, user_id: v.id });
    const raw = await generateJSON("answer feedback", Feedback, feedbackPrompt(c!.profile, question.question, answer), (u) => logUsage(v, "interview", u));
    const feedback = keepTruthful(raw, c!.profile, answer);
    await q("delete from interview_answers where session_id=$1 and candidate_id=$2 and (feedback->>'index')::int=$3", [sessionId, v.candidateId, index]);
    await q("insert into interview_answers (company_id,session_id,candidate_id,question,answer,feedback) values ($1,$2,$3,$4,$5,$6)",
      [v.company_id, sessionId, v.candidateId, question.question, answer.slice(0, 4000), JSON.stringify({ index, ...feedback })]);
    return { feedback };
  } catch (e) {
    return fail(e);
  }
}

export async function finishPrep(sessionId: string) {
  const { v, s } = await ownSession(sessionId);
  const rows = await q<{ answer: string; feedback: Feedback & { index: number } }>("select answer, feedback from interview_answers where session_id=$1 and candidate_id=$2", [sessionId, v.candidateId]);
  const answers: Answer[] = rows.map((r) => ({ index: r.feedback.index, answer: r.answer, feedback: r.feedback }));
  await q("update interview_sessions set report=$1 where id=$2 and candidate_id=$3", [JSON.stringify(buildReport(s.questions, answers)), sessionId, v.candidateId]);
  revalidatePath(`/prep/${sessionId}`);
}
