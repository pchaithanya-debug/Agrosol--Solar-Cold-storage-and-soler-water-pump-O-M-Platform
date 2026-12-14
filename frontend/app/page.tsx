import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function Home() {
  const store = await cookies();
  const authenticated = store.has("agrosol_access") || store.has("agrosol_refresh");
  redirect(authenticated ? "/dashboard" : "/login");
}
