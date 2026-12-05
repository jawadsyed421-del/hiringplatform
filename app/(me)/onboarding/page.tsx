import { PageTitle } from "@/components/page-title";
import { ResumeUpload } from "@/components/resume-upload";
import { requireCandidate } from "@/lib/auth";

export const metadata = { title: "Upload your resume" };
export const maxDuration = 120;

export default async function Onboarding() {
  const v = await requireCandidate();
  return (
    <>
      <PageTitle title={`Welcome, ${v.full_name.split(" ")[0]}`} intro="Upload your resume. We will read it and fill in your profile. You check it and save." />
      <ResumeUpload email={v.email} />
    </>
  );
}
