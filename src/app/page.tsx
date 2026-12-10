import { redirect } from "next/navigation";

// The home page sends everyone to the login screen.
// After login (Phase 2) users go to their own workspace.
export default function Home() {
  redirect("/login");
}
