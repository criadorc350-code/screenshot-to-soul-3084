# LoopBench implementation plan

Build LoopBench as a working, workspace-scoped evaluation product—not a marketing page. The interface will start in a clearly labelled Demo Mode, using deterministic sample fixtures only until a real execution service is configured.

## Proposed data model

Lovable Cloud will own authentication and relational persistence. Core records will be scoped to workspaces, with workspace membership as the authorization boundary: workspaces and memberships; agents and model versions; benchmark projects and tasks; benchmark runs, task results, and chronological trace steps; reviewable failure diagnoses; versioned training datasets and human-reviewed examples; training jobs; evaluation runs; and reports. Tasks carry an explicit training/diagnosis or held-out evaluation split. Training examples can only reference eligible training-split tasks, and comparisons will identify the same held-out set used for both model versions. Row-level policies will require workspace membership. Profile fields will follow the answer to the open profile-data question.

## Integration boundaries

The browser will call app-owned server functions for benchmark execution, training submission/status polling, and any external-service requests. A typed adapter will define the Python service request/response contract and read its endpoint and credential only on the server. No Halo endpoint, compatibility, training run, or improvement will be claimed without a configured service response. Without configuration, deterministic sample records and workflow previews will be visibly marked Demo Mode and will never be presented as live results.

## Delivery stages

1. Establish the dark technical design system and navigation shell, enable Lovable Cloud, and build the workspace/auth foundation plus a real-data-aware overview.
2. Add workspace-scoped agent, benchmark-project, and task management, including manual task entry, JSON import, task splits, and a demo benchmark run.
3. Add chronological trace inspection and editable/reviewable failure diagnoses.
4. Add separated, validated training datasets with editable examples and JSONL export.
5. Add the Training Lab setup state, typed server-only Python adapter, demo workflow preview, and honest queued/running/completed/failed status handling.
6. Add same-held-out-set evaluation comparisons, reports, responsive/accessibility states, and end-to-end verification.

## Technical details

Use TanStack Start and the existing design tokens. Keep server code Worker-compatible and external calls behind server functions. Do not edit Lovable-managed database migration files; use the supported Cloud schema workflow. Add focused tests for the training/evaluation split rules and other data integrity rules, and verify navigation and primary workflows in the running app.
