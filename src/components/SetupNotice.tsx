export default function SetupNotice({ missing, message }: { missing?: string[]; message?: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-16">
      <p className="text-xs font-bold tracking-[0.2em] text-gold-deep uppercase">Setup required</p>
      <h1 className="mt-3 font-display text-4xl font-semibold">Event Gift Lottery</h1>
      {missing && missing.length > 0 && (
        <>
          <p className="mt-4 text-muted">These environment variables are not set:</p>
          <ul className="mt-3 space-y-1">
            {missing.map((m) => (
              <li key={m} className="rounded-lg bg-sand px-3 py-2 font-mono text-sm">
                {m}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-muted">
            Add them in Vercel → Project → Settings → Environment Variables (or in <code>.env.local</code> for local
            development), then redeploy. See README.md for the full steps.
          </p>
        </>
      )}
      {message && <p className="mt-4 text-muted">{message}</p>}
    </main>
  );
}
