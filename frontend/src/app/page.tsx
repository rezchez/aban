import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_TOKEN_KEY, BUSINESS_ID_KEY } from "@/lib/auth";

export default async function HomePage() {
  const cookieStore = await cookies();
  const hasAuth = Boolean(cookieStore.get(AUTH_TOKEN_KEY)?.value);
  if (!hasAuth) {
    redirect("/login");
  }

  const rawBusinessId = cookieStore.get(BUSINESS_ID_KEY)?.value;
  const parsedBusinessId = rawBusinessId ? Number(rawBusinessId) : NaN;
  if (Number.isInteger(parsedBusinessId) && parsedBusinessId > 0) {
    redirect(`/business/${parsedBusinessId}/dashboard`);
  }

  redirect("/businesses");
}
