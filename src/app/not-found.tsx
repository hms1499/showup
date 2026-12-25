import { SearchX } from "lucide-react";
import { Dead } from "@/components/EventStates";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <Dead icon={SearchX} title="We can’t find this page" action={<ButtonLink href="/">Go to the home page</ButtonLink>}>
      The address may be old or mistyped.
    </Dead>
  );
}
