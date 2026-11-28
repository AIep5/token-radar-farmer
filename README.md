# Farmer-First Ledger: a token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/AIep5/token-radar-farmer/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![reward](https://make.fun/badge/token-radar-01/AIep5/token-radar-farmer/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard)

A token launch radar for make.fun's token-radar-01 bounty ($1,325 in USDC).
It ranks the 200 pre-token protocols that record no token in the sealed
DefiLlama snapshot by an implied value from a comps curve fitted on the 128
protocols whose token trades — and hands each one a farm plan with a dollar
cost and a time, so a reader can work the position instead of only watching it.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

`main.ts` (Node 22, standard library only) reads the sealed snapshot, writes
`board.json` and `data.js`, copies `dashboard/` and `screenshots/`, and writes
`dossier.json`. Two runs write the same bytes.

## The model

`implied = base × growth × maturity`, where the base is an
ordinary-least-squares fit of log10(market cap) on log10(TVL) and log10(chain
count) over the traded protocols. Growth and age were fitted too and carried
no stable positive signal in this snapshot, so they enter as small capped
tilts, stated as priors. The dashboard states the validation numbers as
measured: in-sample R² 0.20, walk-forward rank correlation 0.36, leave-one-out
median error ×3.9.

## What is in here

- `main.ts` — the entrypoint
- `lib/model.ts` — the fitted curve, the board, the farm plans
- `dashboard/` — the page: sortable board, farm card per protocol, live-token view
- `screenshots/` — the board, a detail view, a filtered view
- `vendor/makefun-board.ts` — make.fun's dossier library, unchanged

---

Optional: earn referral rewards, a second way to make money — sign up through
[my referral link](https://make.fun/r/e8nm7bvm) (code `e8nm7bvm`).
