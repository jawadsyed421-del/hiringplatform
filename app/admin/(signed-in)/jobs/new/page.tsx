import { AddJob } from "@/components/add-job";
import { PageTitle } from "@/components/page-title";

export const maxDuration = 120;

export default function NewJob() {
  return (
    <>
      <PageTitle title="Add a job" intro="Paste the full description. The AI lists what the job asks for, so candidates can be matched against it." />
      <AddJob />
    </>
  );
}
