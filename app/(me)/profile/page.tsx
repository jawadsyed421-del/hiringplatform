import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { button } from "@/components/ui";
import { CandidateDetails } from "@/components/candidate-details";
import { myRecord } from "@/lib/me";

export default async function Profile() {
  const { c } = await myRecord();
  return (
    <>
      <PageTitle title="Your profile" intro="Built from your resume. Matching and tailoring only use what is here.">
        <Link href="/onboarding" className={button}>Upload a new resume</Link>
      </PageTitle>
      <CandidateDetails c={c} />
    </>
  );
}
