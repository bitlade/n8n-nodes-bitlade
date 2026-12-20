# n8n-nodes-bitlade

n8n community nodes for [Bitlade](https://bitlade.com), the non-custodial crypto payment gateway.
Fee 0.8% per payment with network fees included (minimum fee $0.25). Payments from $1 ($10 on BTC and ETH). 11 networks. No KYC to start.

| Node | What it does |
|---|---|
| **Bitlade** | Invoice: Create, Get, Get Many, Simulate Payment (test keys). Payment Link: Create, Get, Get Many, Deactivate (reusable links; for a one-off link use Invoice: Create and its `checkout_url`) |
| **Bitlade Trigger** | Starts a workflow on Bitlade webhooks. Verifies `Bitlade-Signature` (HMAC-SHA256, 300 s tolerance) and answers 401 to anything unsigned, tampered or stale |

## Install (self-hosted n8n)

**From the UI** (n8n 1.x, owner account): Settings > Community Nodes > Install > `n8n-nodes-bitlade` > Install.

**With npm** (queue mode, Docker):

```bash
cd ~/.n8n/nodes   # or the folder mounted at /home/node/.n8n/nodes
npm install n8n-nodes-bitlade
# restart n8n
```

n8n Cloud shows only nodes verified by n8n; see the checklist below.

## Credentials

- **Bitlade API**: your secret key from Console > Developers > API keys. Start with a `tp_test_` key: test invoices never move real money and can be paid with **Simulate Payment**.
- **Bitlade Webhook API**: the secret of the endpoint you add in Console > Developers > Webhooks. While you rotate, put the old one in *Previous Secret*.

## Trigger setup

1. Add **Bitlade Trigger** and pick the events (default: `invoice.paid`, `invoice.overpaid`).
2. Copy its **Production URL**, then in Console > Developers > Webhooks press **Add endpoint** and paste it. Up to 10 endpoints per account, each with its own secret and event filter.
3. Activate the workflow. Press **Send test event** on that endpoint, or create a test invoice and simulate `paid`.

Events you did not select are answered with `200` and ignored, so Bitlade does not retry them. Ship orders only on `invoice.paid` / `invoice.overpaid`; the same event can arrive twice, so key your actions on `data.id`.

## Templates

`workflows/` has two ready workflows (Workflows > Import from file):

- `paid-invoice-to-sheets-and-discord.json`: each paid invoice adds a Google Sheets row and posts to Discord (swap in Slack if you like).
- `telegram-sell-access.json`: a Telegram bot answers `/buy` with a payment link, and sends a one-use group invite link once the invoice is paid.

## Develop

```bash
npm install
npm run build   # tsc + icons into dist/
npm run lint    # eslint-plugin-n8n-nodes-base
npm test        # signature + trigger tests (node --test)
```

Link into a local n8n: `npm link` here, then `cd ~/.n8n/custom && npm link n8n-nodes-bitlade`, restart n8n.

## Creator Portal verification checklist

Not published yet. Before submitting at <https://creators.n8n.io>:

- [x] Package name starts with `n8n-nodes-`, keyword `n8n-community-node-package`, `n8n` block in package.json
- [x] No runtime dependencies (only `n8n-workflow` as peer)
- [x] Lints clean with `eslint-plugin-n8n-nodes-base`; builds with `tsc`
- [x] Credentials use `typeOptions.password`, have a credential test (`GET /v1/invoices?limit=1`)
- [x] Trigger rejects bad signatures; unit tests pass
- [x] MIT licence, README with install and usage, SVG icon
- [ ] Public GitHub repo for the package (the `repository` URL must resolve)
- [ ] `npm publish` from the Bitlade npm account (enable 2FA; publish with provenance from GitHub Actions)
- [ ] Docs page live at docs.bitlade.com/n8n
- [ ] Submit in the Creator Portal and answer review feedback
- [ ] Optional: submit the two templates at n8n.io/workflows (needs an n8n creator profile)

## Licence

MIT
