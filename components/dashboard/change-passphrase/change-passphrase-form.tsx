"use client";

import { Dice5 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { changePassphrase } from "@/lib/actions/change-passphrase";
import { clearToken } from "@/lib/auth/client-token";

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

export function ChangePassphraseForm() {
  const [passphrase, setPassphrase] = useState<string>('');
  const [saved, setSaved] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsGenerating(true);

    getEFFPassphrase()
      .then((passphrase) => {
        if (!active) return;
        setPassphrase(passphrase);
        setSaved(false);
      })
      .catch(() => {
        if (active) setError("Could not generate passphrase");
      })
      .finally(() => {
        if (active) setIsGenerating(false);
      });

      return () => { active = false; };
  }, []);

  async function generatePassphrase() {
    setIsGenerating(true);
    setError(null);
    setSaved(false);
    setPassphrase("");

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    setError(null);
    setIsPending(true);
    
    try {
      const result = await changePassphrase(formData);
      
      if (!result.success) {
        setError(result.error);
        return;
      }
      
      clearToken();
      window.location.replace("/?passphrase=changed");
    } catch (err) {
      console.log(err);
      setError("Could not confirm the change, try logging in with your new passphrase before retrying");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6">
      <fieldset disabled={isPending || isGenerating} className="space-y-5">
        <label className="block text-sm">
          Current passphrase
          <input 
            name="currentPassphrase"
            type="password"
            autoComplete="current-password"
            required
            maxLength={1024}
            className="mt-2 block w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
          />
        </label>

        <div>
          <p className="text-sm font-medium mb-1.5">New passphrase</p>
          <label className="flex flex-col gap-1 text-sm">
            <div className="flex">
              <p className="rounded-lg bg-zinc-100 px-3 py-2 font-mono text-xs dark:bg-zinc-800">{passphrase || 'Generating Passphrase...'}</p>
              <button title="Regenerate passphrase" type="button" onClick={generatePassphrase} disabled={isGenerating} className="cursor-pointer shrink-0 rounded-md p-1 text-zinc-500 disabled:opacity-50 dark:text-zinc-400">
                <Dice5/>
              </button>
            </div>
          </label>
        </div>

        <input type="hidden" name="newPassphrase" value={passphrase}/>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="rounded-lg cursor-pointer bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {isPending ? "Changing..." : "Change passphrase"}
          </button>

          <Link href="/dashboard" className="text-sm text-zinc-500">
            Cancel
          </Link>
        </div>

      </fieldset>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>

  );
}