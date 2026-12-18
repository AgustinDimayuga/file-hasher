import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ChangePassphraseForm } from "@/components/dashboard/change-passphrase/change-passphrase-form";

export default async function changePassphrasePage() {
  if (!(await getCurrentUser())) {
    redirect("/");
  }

  return (
    <main className="mx-auto w-full max-w-lg px-6 py-10">
      <h1 className="text-2xl font-semibold">Change passphrase</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Save your new passphrase before continuing. This signs you out on every device.
      </p>
      <ChangePassphraseForm/>
    </main>

  );
}