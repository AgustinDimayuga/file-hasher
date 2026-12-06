"use client";

import {Dice5} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUp } from "@/lib/actions/auth";
import { getToken, setToken } from "@/lib/auth/client-token";
import { Spinner } from "@/components/ui/spinner";


function getSecureRandomInt(min: number, max: number) {
  const range = max - min + 1;
  const maxValidValue = Math.floor(0xffffffff / range ) * range;
  const randomBuffer = new Uint32Array(1);
  let randomValue: number;

  do {
    crypto.getRandomValues(randomBuffer);
    randomValue = randomBuffer[0];
  } while (randomValue >= maxValidValue);

  return min + (randomValue % range);
}


async function getEFFWordList() {
  const response = await fetch('/eff-large-wordlist.txt');

  if (!response.ok){
    throw new Error(`Failed to fetch wordlist: ${response.statusText}`);
  }

  const fileContent = await response.text();
  const lines = fileContent.split(/\r?\n/);
  const wordList: Record<string, string> = {};

  for (const line of lines) {
    const [key, word] = line.split(/\s+/);
    if (key && word) wordList[key] = word;
  }
  return wordList;
} 

async function getEFFPassphrase() {
  const effWordList = await getEFFWordList();
  const effPassphraseWords: string[] = [];
  for (let i = 0; i < 6; i++) {
    let effValue = 0;
    for (let j = 0; j < 5; j++) {
      effValue = (effValue * 10) + getSecureRandomInt(1, 6);
    }
    effPassphraseWords.push(effWordList[effValue.toString()])
  }
  return effPassphraseWords.join(' ');
}

export default function SignupPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [isPending, setIsPending] = useState(false);
  const [passphrase, setPassphrase] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function regeneratePassphrase () {
    setIsGenerating(true);
    try {
      const newPassphrase = await getEFFPassphrase();
      setPassphrase(newPassphrase);
    } catch (err) {
      console.error(err);
      setError('Could not generate passphrase')
    } finally {
      setIsGenerating(false);
    }
  }

  useEffect(() => {
    if (getToken()) {
      router.push("/dashboard");
      return;
    }
    setCheckingSession(false);
    regeneratePassphrase();
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const formData = new FormData(event.currentTarget)
    formData.set("passphrase", passphrase);
    const result = await signUp(null, formData);

    if (result.success) {
      setToken(result.token);
      router.push("/dashboard");
      return;
    }

    setError(result.error);
    setIsPending(false);
  }

  if (checkingSession) {
    return (
      <div className="flex flex-1 items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Spinner className="h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Create your account</h1>

        <div className="mt-6 flex flex-col gap-4">
          <div className="flex gap-3">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">First name</span>
              <input
                name="firstName"
                type="text"
                required
                className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>

            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">Last name</span>
              <input
                name="lastName"
                type="text"
                required
                className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Email</span>
            <input
              name="email"
              type="email"
              required
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Passphrase (click on the dice to generate a new passphrase)</span>
            <div className="flex">
              <p className="rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs dark:bg-zinc-800">{passphrase || 'Generating Passphrase...'}</p>
              <button type="button" onClick={regeneratePassphrase} disabled={isGenerating} className="cursor-pointer shrink-0 rounded-md p-1 text-zinc-500 disabled:opacity-50 dark:text-zinc-400">
                <Dice5/>
              </button>
            </div>
          </label>
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending || !passphrase}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {isPending && <Spinner className="h-4 w-4" />}
          {isPending ? "Creating account..." : "Sign up"}
        </button>

        <p className="mt-4 text-center text-sm text-zinc-500">
          Already have an account?{" "}
          <Link href="/" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
