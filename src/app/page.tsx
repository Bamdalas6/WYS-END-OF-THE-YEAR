import { cookies } from "next/headers";
import LotteryApp from "@/components/LotteryApp";
import SetupNotice from "@/components/SetupNotice";
import { isValidSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { getState } from "@/lib/lottery";
import { missingEnv } from "@/lib/supabase";
import type { LotteryState } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page() {
  const missing = missingEnv();
  if (missing.length > 0) {
    return <SetupNotice missing={missing} />;
  }

  let state: LotteryState;
  let isAdmin = false;
  try {
    state = await getState();
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    isAdmin = isValidSessionToken(token);
  } catch (err) {
    console.error("[page] failed to load state", err);
    return (
      <SetupNotice message="The app could not load data from Supabase. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, make sure supabase/schema.sql has been run in the SQL Editor, and that SESSION_SECRET is at least 32 characters." />
    );
  }

  return <LotteryApp initialState={state} initialAdmin={isAdmin} />;
}
