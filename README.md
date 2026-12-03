# ShopNow Smart Incident Response Agent

An n8n workflow that helps ShopNow front-desk support agents route a production incident to the correct team. It takes a plain-language incident report, masks sensitive details, works out severity and urgency, asks an AI agent to choose the owning team using the Team Directory and Incident History as tools, validates the answer with deterministic checks, and returns one clear recommendation: which team to send it to, who to contact, through which channel, and what to do first.

## Live Workflow

| Item | Detail |
| --- | --- |
| Workflow name | ShopNow Smart Incident Response Agent |
| n8n workflow URL | https://ankushnagarro.app.n8n.cloud/workflow/CHQ43gSNGauye4Pr |
| Workflow ID | `CHQ43gSNGauye4Pr` |
| Platform | n8n Cloud |
| Workflow file in this repository | [`ShopNow_Smart_Incident_Response_Agent.json`](ShopNow_Smart_Incident_Response_Agent.json) |
| Nodes | 18 |
| Status in exported file | Inactive (`active: false`) — activate it in n8n after import and credential setup |

## Workflow Screenshot

![ShopNow Smart Incident Response Agent workflow](assets/workflow-screenshot.png)

The screenshot above is the workflow open at the live n8n URL: Manual Trigger on the left, the Incident Routing Agent in the centre with its Groq Chat Model and two Google Sheets tools below it, and the validation, retry, and summary branches on the right.

## Demo Video

▶ **[Watch the demo video](https://nagarro-my.sharepoint.com/:v:/p/ankush02/IQDVrSuROFJVR6_uFxdINy-PAdGjSLNH59uccrpcunkmU2A?e=qWOYcX)** — a walkthrough of the ShopNow Smart Incident Response Agent running in n8n (a Nagarro account may be required to view it).

## Workflow JSON

The exact workflow exported from the live n8n instance is saved in this repository as:

- [`ShopNow_Smart_Incident_Response_Agent.json`](ShopNow_Smart_Incident_Response_Agent.json) — the authoritative export matching the live workflow URL and the screenshot above. It contains the node IDs, positions, connections, agent prompt, Code-node logic, and workflow ID `CHQ43gSNGauye4Pr`.
- [`shopnow_incident_agent.json`](shopnow_incident_agent.json) — the earlier import-ready copy of the same workflow, with placeholder credential IDs so the Google Sheets and Groq credentials can be picked fresh on import.

To use the JSON: in n8n, go to **Workflows > Import from File**, select the JSON file, then re-select the Google Sheets document/tabs and the Groq credential on the relevant nodes (see [Setup](#setup)) before executing.

The supporting files are:

| Path | Contents |
| --- | --- |
| `ShopNow_Smart_Incident_Response_Agent.json` | Exact workflow exported from the live n8n workflow |
| `shopnow_incident_agent.json` | Import-ready copy of the workflow with placeholder credentials |
| `assets/workflow-screenshot.png` | Screenshot of the live workflow canvas |
| `sheet/Team_Directory.csv` | Contents of the **Team Directory** tab of the Google Sheet |
| `sheet/Incident_History.csv` | Contents of the **Incident History** tab of the Google Sheet |
| `js/*.js` | Readable copies of every Code node in the workflow |
| `test_nodes.js` | Offline tests of the Code-node logic — run with `node test_nodes.js` |

## What It Does

Front-desk agents are not engineers, and an incident report arriving at the front desk often does not say which engineering team owns the problem. This workflow turns that report into a single, checked routing decision:

1. It accepts an incident report (what customers are seeing, the exact error, roughly how many customers are affected, and how long ago it started).
2. It masks sensitive details (emails, phone numbers, card-like numbers, token-like secrets) **before** anything reaches the AI agent.
3. It derives a severity hint and urgency from the number of affected customers, the wording of the report, and how long the incident has been open.
4. It reads the Team Directory and Incident History from Google Sheets so the agent's answer can be checked against trusted reference data.
5. The Incident Routing Agent chooses the owning team using two tools — `team_directory` and `incident_history` — and returns a structured JSON answer.
6. Deterministic Code-node checks validate the answer: the team name must exist in the Team Directory, a cited past incident must exist in the Incident History, and a high-severity incident must never be answered with "just monitor".
7. If the checks fail, the agent is retried with the failure reasons (maximum 2 retries). If it still fails, the workflow stops with a "manual routing needed" message instead of an unsafe answer.
8. If the checks pass, a final decision validation confirms the first action fits the severity and the customer-message tone fits the urgency, and the workflow formats a plain-language summary for the front-desk agent.

## Input

The **Incident Input** node sets the incident report. The fields are:

| Field | Type | Meaning |
| --- | --- | --- |
| `error_summary` | string | What was reported, in plain language (for example, customers saying checkout is failing when they try to pay) |
| `specific_error` | string | The exact error customers see, if known (for example, "Something went wrong") |
| `users_affected` | string | Approximate number of customers affected — free text such as "about 150", "a few hundred", or "everyone" is parsed |
| `minutes_since_start` | number | Minutes since the first report |

The default input in the workflow is a checkout/payment failure affecting about 150 customers, first reported 10 minutes ago. It deliberately contains an example email address, phone number, and card number so the redaction step can be seen working.

## Flow

```text
Manual Trigger
  -> Incident Input
  -> Redact Sensitive Text
  -> Enrich Context
  -> Read Team Directory
  -> Read Incident History
  -> Prepare Prompt
  -> Incident Routing Agent (Groq Chat Model + team_directory tool + incident_history tool)
  -> Output Checks
  -> Checks Passed?
       |- yes -> Decision Validation -> Format Summary (final recommendation)
       '- no  -> Retries Left? (retry_count < 2)
                   |- yes -> Prepare Retry -> back to Incident Routing Agent with the failure reasons
                   '- no  -> Manual Routing Message
```

### Node-by-node detail

| # | Node | Type | What it does |
| --- | --- | --- | --- |
| 1 | Manual Trigger | `n8n-nodes-base.manualTrigger` | Starts the workflow manually from the n8n canvas |
| 2 | Incident Input | `n8n-nodes-base.set` | Sets `error_summary`, `specific_error`, `users_affected`, and `minutes_since_start` for the test case being run |
| 3 | Redact Sensitive Text | Code | Masks emails, phone numbers, card-like numbers, and token-like secrets before the agent sees the text; counts each redaction type and returns the total in `redactions` |
| 4 | Enrich Context | Code | Parses `users_affected` into a number, derives `severity_hint` (low/medium/high) and `urgency` (new/ongoing/prolonged), and records the reasoning in `severity_reason` |
| 5 | Read Team Directory | Google Sheets | Reads every row of the **Team Directory** tab — the trusted list of valid teams for the output checks |
| 6 | Read Incident History | Google Sheets | Reads every row of the **Incident History** tab — the trusted list of valid incident IDs for the output checks (`executeOnce` is enabled) |
| 7 | Prepare Prompt | Code | Combines the enriched incident with the directory and history, builds `valid_teams` and `valid_incident_ids`, and resets the retry state (`feedback`, `previous_answer`) |
| 8 | Incident Routing Agent | AI Agent (`@n8n/n8n-nodes-langchain.agent`) | Chooses the owning team and first action; must use its tools rather than memory; replies with only a JSON object; maximum 6 tool iterations |
| 9 | Groq Chat Model | Groq (`@n8n/n8n-nodes-langchain.lmChatGroq`) | Language model for the agent, temperature `0`; the model recorded in the live export is `qwen/qwen3.8-27b` |
| 10 | team_directory | Google Sheets Tool | Agent tool that returns every Team Directory row: team, what it owns, typical symptoms, on-call contact, escalation channel. Contains no past incidents |
| 11 | incident_history | Google Sheets Tool | Agent tool that returns every Incident History row: incident ID, symptoms, resolving team, root cause, resolution. Contains no contact details |
| 12 | Output Checks | Code | Parses the agent's JSON and validates team name, first action, and cited incident; overwrites contact and channel from the sheet; sets `checks_passed`, `failure_reasons`, and `retry_count` |
| 13 | Checks Passed? | IF | Routes to Decision Validation when `checks_passed` is true, otherwise to the retry branch |
| 14 | Decision Validation | Code | Non-blocking logic check: the first action must fit the severity and the tone must fit the urgency; sets `validation_passed` and `validation_notes` |
| 15 | Format Summary | Code | Builds the final plain-language `summary` text for the front-desk agent |
| 16 | Retries Left? | IF | Routes to Prepare Retry while `retry_count < 2`, otherwise to Manual Routing Message |
| 17 | Prepare Retry | Code | Turns `failure_reasons` into numbered feedback and passes it, with the previous answer, back to the agent |
| 18 | Manual Routing Message | Code | Builds the final `summary` asking a team lead or on-call coordinator to route the incident by hand, with the reasons it was stopped |

Two separate Google Sheets reads (nodes 5 and 6) exist alongside the agent's two tools for a reason: the Code nodes get a trusted copy of the valid team names and incident IDs for validation, while the agent itself receives information only through its tools.

## Agent Behaviour

The Incident Routing Agent is instructed to act for non-engineer front-desk agents who need one clear answer — which team should handle the incident, and what the front desk should do first. Its rules are:

1. `primary_team` must be copied exactly from the `team` column of the Team Directory. If no team fits, it must answer `NO_MATCH`. It must never invent a team.
2. If a past incident matches, it must cite the exact `incident_id` and the `resolving_team` from the Incident History, and let that inform the team choice and first action. If nothing matches, both matched-incident fields must be `None`. It must never invent an incident.
3. It receives the derived `severity_hint` and `urgency` and must respect them. If severity is high, the first action must be to contact or escalate to the on-call team straight away — never "just monitor".
4. `first_action` is one concrete step in plain language for a non-engineer: who to contact, through which channel, and what to tell them — one action, not a list of options.
5. `customer_message_tone` must be exactly one of `calm`, `professional`, or `urgent`. Urgent is used when severity is high or urgency is prolonged; calm or professional for low severity and new urgency; otherwise professional or urgent.
6. Sensitive details arrive already masked as `[EMAIL]`, `[PHONE]`, `[LONG_NUMBER]`, and `[SECRET]`; the agent must not try to recover them.
7. If a previous answer was rejected, the agent must fix exactly the listed problems.

The agent replies with only one JSON object, with these keys:

| Key | Meaning |
| --- | --- |
| `primary_team` | Exact team name from the Team Directory, or `NO_MATCH` |
| `on_call_contact` | On-call contact for the chosen team (overwritten from the sheet by Output Checks) |
| `escalation_channel` | Escalation channel for the chosen team (overwritten from the sheet by Output Checks) |
| `matched_incident_id` | Matching past incident ID (for example `INC-101`), or `None` |
| `matched_incident_resolving_team` | Team that resolved the matched incident, or `None` |
| `first_action` | One concrete first step for the front-desk agent |
| `customer_message_tone` | `calm`, `professional`, or `urgent` |
| `reasoning` | One or two plain sentences explaining the choice |

## Output

On success, the **Format Summary** node returns a `summary` in this form:

```text
INCIDENT ROUTING RECOMMENDATION

Send to:  <primary_team>
Contact:  <on_call_contact>   |   Channel: <escalation_channel>
Severity: <HIGH|MEDIUM|LOW>   |   Urgency: <NEW|ONGOING|PROLONGED> (<minutes> min since first report)

DO THIS FIRST
<first_action>

Tone with customers: <customer_message_tone>
Similar past incident: <matched_incident_id> - resolved by <matched_incident_resolving_team>
Why: <reasoning>

Safety checks: <n> sensitive item(s) masked; output checks passed [first time | after N retry/retries]; decision validation <PASSED|NEEDS REVIEW>.
```

If decision validation fails, the review notes are appended to the summary. If the agent cannot produce a valid answer after 2 retries, the **Manual Routing Message** node returns a `summary` beginning with `MANUAL ROUTING NEEDED`, asking a team lead or on-call coordinator to route the incident by hand, and listing why the answer was stopped.

## Severity and Urgency Thresholds

Derived in the **Enrich Context** node:

- Severity base level, from customers affected: **>= 100 high**, **10-99 medium**, **< 10 low**. Free text is parsed first ("about 150" → 150, "a few hundred" → 300, "everyone" → 1000, "several" → 5, and similar).
- **+1 level** if the report touches money, orders, or accounts — wording such as checkout, payment, charged, card, refund, order, login, password, security, breach, or account.
- **+2 levels** if it looks like a full outage — wording such as "site is down", "whole site", "outage", "nothing works", or "everything is down".
- **+1 level** if the incident has been open for more than 2 hours.
- The result is capped at high. The reason string is passed to the agent and kept in `severity_reason` for explanation.
- Urgency, from minutes since the first report: **<= 15 new**, **16-120 ongoing**, **> 120 prolonged**.

## Guardrails

- **Redaction before the agent:** emails, phone numbers (10-15 digits), card-like numbers (12-19 digits), and token-like strings (20+ characters containing letters and digits) are masked in `error_summary` and `specific_error`. Dates are left alone. The counts are carried through as `redactions` and reported in the final summary.
- **Output checks:** the primary team must be an exact team name from the Team Directory; for high severity the first action must not downplay the incident ("just monitor", "wait and see", "do nothing") without also escalating; a cited incident ID must exist in the Incident History and its resolving team must match the sheet. The on-call contact and escalation channel are always overwritten from the sheet, so they can never be invented by the model.
- **Retry loop:** a failed check feeds the specific failure reasons and the previous answer back to the agent. Maximum 2 retries (`retry_count < 2`); after that, the workflow returns the manual routing message rather than an unchecked answer.
- **Decision validation:** plain deterministic logic, non-blocking — a high-severity incident's first action must say to contact the on-call team straight away; a low-severity action must not read like an emergency; the tone must fit the urgency (high or prolonged → `urgent`; low + new → `calm` or `professional`; otherwise `professional` or `urgent`). Failures appear as `NEEDS REVIEW` with notes in the summary instead of blocking the recommendation.

## Data Sources

Both reference datasets live in one Google Sheet (document ID `1AmxUNxDwc9TbIoAVqsnNksKIpf0FG1e74ImDJWkWcvs`, recorded in the workflow JSON) with two tabs. CSV copies of both tabs are in the [`sheet/`](sheet/) folder.

### Team Directory (`sheet/Team_Directory.csv`)

Columns: `team`, `owns`, `typical_symptoms_reported`, `on_call_contact`, `escalation_channel`.

| Team | Owns | On-call contact | Escalation channel |
| --- | --- | --- | --- |
| Payments backend | Payment processing, checkout, refunds | payments-oncall@shopnow.example | #payments-oncall |
| Catalog and search | Product listings, search, recommendations | catalog-oncall@shopnow.example | #catalog-search |

Typical symptoms recorded for Payments backend include checkout failing at the payment step, card payments declined, customers charged twice, refunds not received, and orders stuck at payment. For Catalog and search they include search returning nothing or the wrong results, products missing or showing the wrong price or image, and recommendations looking broken.

### Incident History (`sheet/Incident_History.csv`)

Columns: `incident_id`, `symptoms_reported`, `resolving_team`, `root_cause`, `resolution`.

| Incident ID | Symptoms reported | Resolving team | Root cause | Resolution |
| --- | --- | --- | --- | --- |
| INC-101 | Checkout failing at the payment step; customers see "Something went wrong" | Payments backend | Payment configuration deployed with a wrong setting | Rolled back the latest payment release |
| INC-087 | Customers charged twice for one order | Payments backend | Duplicate payment requests after a timeout | Fixed the duplicate request handling and refunded affected customers |
| INC-064 | Search returns no results for any query | Catalog and search | Search index not rebuilt after a deploy | Rebuilt the search index |

## Setup

About 10 minutes:

1. **Google Sheet:** create a Google Sheet named "ShopNow Support Data" with two tabs named exactly **Team Directory** and **Incident History**. Import `sheet/Team_Directory.csv` into the first tab and `sheet/Incident_History.csv` into the second (File > Import, replace current sheet; keep the exact tab names). Copy the sheet ID from the sheet URL.
2. **Import the workflow:** in n8n, go to Workflows > Import from File and select `ShopNow_Smart_Incident_Response_Agent.json` (or `shopnow_incident_agent.json`).
3. **Google Sheets nodes:** open each of the four Google Sheets nodes — Read Team Directory, Read Incident History, `team_directory`, and `incident_history` — pick your Google Sheets credential, and re-select the document and tab. The exported JSON contains credential and document references from the original instance, so these must be re-picked on a new instance.
4. **Groq Chat Model:** open the Groq Chat Model node, create a Groq credential with your own API key, and confirm the model. The live export records `qwen/qwen3.8-27b` with temperature `0`; any chat model with tool calling also works.
5. **Run it:** edit the **Incident Input** node to set the test case, then select **Execute**. The answer is in the `summary` field of the last node that runs — Format Summary on success, or Manual Routing Message if no valid answer could be produced.

No API secrets are stored in this repository: the workflow JSON contains only credential IDs and names from the original n8n instance, which are not usable on another instance and must be replaced during setup.

## Test Inputs

Change these in the **Incident Input** node. Expected behaviour:

| # | error_summary | users_affected | minutes_since_start | Expected result |
| --- | --- | --- | --- | --- |
| A (default) | Checkout failing, card declined (contains example email, phone, and card number) | about 150 | 10 | Payments backend, cites INC-101, HIGH / new, urgent tone, sensitive details masked |
| B | Search returns nothing for every query | a few hundred | 45 | Catalog and search, cites INC-064, HIGH / ongoing |
| C | Recommendations on product pages look wrong | 2 customers | 20 | Catalog and search, no past match (`None`), low severity, calm/professional tone |
| D | A customer asks how to change their delivery address | 1 | 5 | Not a production fault: no incident-history match and no team fits, so `NO_MATCH`, retries exhausted, then the manual routing message |

The Code-node logic (redaction, enrichment, output checks, decision validation, retry preparation, manual routing message, and summary formatting) can also be tested offline without n8n:

```text
node test_nodes.js
```

## Notes

- The exported workflow is inactive (`active: false`); activate it in n8n only after the credentials and sheet selections above are complete.
- The workflow starts from a Manual Trigger, so it runs on demand from the n8n canvas rather than on a schedule or webhook.
- If an n8n version complains about a node's version number on import, re-add that node (Groq Chat Model, AI Agent, or Google Sheets Tool), re-pick its settings, and reconnect it.
- Extending the routing is a data change, not a workflow change: add a row to the Team Directory tab to add a team, or a row to the Incident History tab to add a past incident, and the agent's tools and the output checks pick it up automatically.
