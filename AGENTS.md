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

- Keep customer records as the source of contract and operational data; financial titles reference customers so history remains stable.
- Keep Efí credentials and API calls server-side; browser code only invokes authenticated server functions.
- Render the application in dark mode by default so every route and shared control uses the same semantic theme.
- Keep the boot-recovery guard in the root shell: it catches a failed app-bundle import (dev-server restart, stale chunk) and offers a reload, because a React error boundary cannot run when nothing mounted.

- Use computeRow with the financial configuration for effective display values in rows, totals, receipts, reports and exports; preserve confirmed receipts and explicit zero terms so all views close consistently.
