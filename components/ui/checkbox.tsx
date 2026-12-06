import { Check } from "lucide-react";
import { forwardRef, type InputHTMLAttributes } from "react";

export const Checkbox = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Checkbox(
  { className = "", ...props },
  ref,
) {
  return (
    <span className="relative inline-flex h-4 w-4 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        className={`peer absolute inset-0 h-4 w-4 cursor-pointer appearance-none rounded border border-zinc-300 bg-white checked:border-indigo-600 checked:bg-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800 ${className}`}
        {...props}
      />
      <Check className="pointer-events-none hidden h-3 w-3 text-white peer-checked:block" />
    </span>
  );
});
