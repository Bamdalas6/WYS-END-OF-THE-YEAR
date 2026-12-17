import { getState } from "@/lib/lottery";
import { handleError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return json(await getState());
  } catch (err) {
    return handleError(err);
  }
}
