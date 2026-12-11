OSC Request Dashboard v2.0.11 — GitHub Desktop conflict-resolution files

These are the exact two v2.0.11 files from the previously supplied update ZIP, verified against the prior main-branch version.

1. Keep the merge in progress. DO NOT select Abort merge or discard changes.
2. In GitHub Desktop: Repository > Show in Explorer.
3. Before replacing, copy your currently conflicted dashboard-v2.js and index.html to a separate backup folder, especially if you made your own edits to these files after installing the update.
4. Copy BOTH files from this folder to the ROOT of your local osc-dashboard repository (alongside v2-config.js). Confirm overwrite/replace.
5. If GitHub Desktop still shows the conflict, choose "Mark as resolved" for the two files, OR in a terminal in this repository run:
     git add dashboard-v2.js index.html
   Do not commit until both are clean and there are no <<<<<<<, =======, >>>>>>> conflict markers.
6. Back in GitHub Desktop, select Continue merge. Then Push origin (if your repo access allows it).
7. Confirm the rest of the v2.0.11 GitHub files from the full ZIP are in the repository root. These two files alone do not install the full update.

Not a substitute for Supabase migration/functions. Ensure backend rollout follows the earlier deployment guide.
