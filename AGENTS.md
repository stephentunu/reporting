<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture decisions

- Authentication is a client-side demo session (hardcoded credentials in `src/lib/portal-logic.ts`, session in localStorage under `kijanaheri_portal_session`), per the KIJANAHERI REPORTS spec — it is not Lovable Cloud Auth. Portal routes use `ssr: false` + client `beforeLoad` guards so the localStorage check never runs server-side.
- Report data lives in the `reception_reports`, `claims_reports`, and `audit_events` tables, written and read through the browser Supabase client; RLS allows anon insert/select because there are no Supabase auth users in this demo.
- PDF reports are generated entirely client-side with jsPDF + jspdf-autotable (`src/lib/report-pdf.ts`); history rows are re-rendered into PDFs on demand, nothing is stored as files.
- Portal UI (sidebar, breadcrumbs, tabs) is shared via `src/components/portal-shell.tsx`; each portal route owns its Dashboard / Entry / History tab state.
