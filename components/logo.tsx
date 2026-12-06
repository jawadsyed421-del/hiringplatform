import Link from "next/link";
import { VoiceMark } from "@/components/curtain";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-section font-extrabold tracking-tight">
      <VoiceMark size={32} moving={false} />
      Bench Board
    </Link>
  );
}
