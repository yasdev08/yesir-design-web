import Link from "next/link";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Page title="Page not found">
      <Empty title="There is nothing at this address" text="The link may be old, or the property may have been deleted." action={<Button asChild variant="primary"><Link href="/">Go to the dashboard</Link></Button>} />
    </Page>
  );
}
