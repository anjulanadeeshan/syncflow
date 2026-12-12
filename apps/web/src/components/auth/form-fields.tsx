import type { InputHTMLAttributes } from 'react';

export function FormField({
  label,
  error,
  ...inputProps
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-secondary">{label}</span>
      <input
        {...inputProps}
        aria-invalid={Boolean(error)}
        className="h-9 w-full rounded-md border border-line-strong bg-app px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-60"
      />
      {error ? <span className="mt-1.5 block text-xs text-red-400">{error}</span> : null}
    </label>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex h-9 w-full items-center justify-center rounded-md border border-accent bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-[#7680e3] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? 'Please wait…' : children}
    </button>
  );
}
