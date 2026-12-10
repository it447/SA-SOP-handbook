---
title: "Onboarding, Offboarding & Tool Access Requests in WorkHub SOP"
department: hr
category: SOP
owner: "Seif Farid"
last_updated: 2026-12-10
---

**Owner:** Seif Farid (IT)
**Effective:** December 10, 2026

## Purpose and scope

Starting now, every onboarding, offboarding and tool access request goes through a WorkHub form. Requests sent by Slack message, email or the old Google/HR forms are no longer actioned by IT.

- **Who files requests:** managers and HR (onboarding and offboarding); anyone who needs access to an existing tool (tool access).
- **Who acts on them:** IT creates accounts and grants or removes access; IT or Engineering admins approve tool access.
- **Where:** WorkHub at [sa-work-hub.vercel.app](https://sa-work-hub.vercel.app), under **Forms**.

One form per request means IT gets every answer it needs up front, each request is tracked to Done, and every grant or removal is logged on the Tool Access dashboard.

## Who this is for

Managers, HR, and anyone requesting access to a tool. IT and Engineering admins use the "What IT does" and "Approval" sections to action requests.

## Which form to use

| Situation | Form in WorkHub (Forms page) | Who can submit | Approval | What happens next |
|---|---|---|---|---|
| A new hire is joining | [Onboarding request](https://sa-work-hub.vercel.app/forms/access-requests/new?kind=ONBOARDING) | Managers, HR, admins | None: goes straight to IT | IT creates their Scale Army email and grants the listed tools |
| Someone is leaving | [Offboarding request](https://sa-work-hub.vercel.app/forms/access-requests/new?kind=OFFBOARDING) | Managers, HR, admins | The manager picked on the form reviews the tool list | IT removes access to every approved tool |
| An existing team member needs access to a tool we already use | [Tool Access Request](https://sa-work-hub.vercel.app/forms/tool-access) | Anyone | Any IT or Engineering admin | Access is granted and logged on the Tool Access dashboard |
| We need to buy a tool we don't have yet | [Tool Request](https://sa-work-hub.vercel.app/forms/tool-request) (not covered here) | Anyone | Per that form | Purchasing review |

All requests you submitted or can see are listed under [Forms → Onboarding & offboarding](https://sa-work-hub.vercel.app/forms/access-requests) (`/forms/access-requests`).

## Onboarding a new hire

Submit the onboarding request **as soon as the hire is confirmed, before the start date** so IT has time to create the account.

### Manager / HR steps

1. Open the [Onboarding request form](https://sa-work-hub.vercel.app/forms/access-requests/new?kind=ONBOARDING) (WorkHub → Forms → Onboarding request).
2. Fill in every required field:
   - Talent Full Name, Talent Job Title, Start Date
   - Talent Location
   - Department the talent will work in (pick from the list)
   - Tools the talent needs: open the dropdown, type to search, tick each tool. If a tool isn't listed, type it in the **Other** box.
   - Talent personal email (their private email, e.g. Gmail; the account activation email goes here)
   - Talent phone number
   - Anything else IT should know (optional, e.g. "needs a laptop shipped")
3. Click **Submit**. The request shows as **Sent to IT**. There is no approval step.

### What IT does

1. IT gets a task on the **IT Onboarding & Offboarding** board with every answer and one subtask per tool. A post also goes to the **#sa-internal-onboarding** Slack channel.
2. IT creates the new hire's Scale Army email. The new hire receives an activation email on their personal address.
3. IT enters the new Scale Army email in the **Finish onboarding** box on the task. This logs every requested tool on the Tool Access dashboard and closes the task. The request then shows **Done**.

The task can only be closed by entering the work email, so no onboarding is marked done without an account.

## Offboarding someone who is leaving

Submit the offboarding request as soon as the leaving date is known. The person leaving never sees the request, the IT task or any notification about it, even if they are a manager or admin in WorkHub.

### Manager / HR steps

1. Open the [Offboarding request form](https://sa-work-hub.vercel.app/forms/access-requests/new?kind=OFFBOARDING) (WorkHub → Forms → Offboarding request).
2. Fill in every required field:
   - Talent Name and Talent E-mail (their Scale Army work email)
   - Talent Job Title and Department
   - Reason for offboarding: Talent Resigned or Termination by Employer (optional)
   - Date and time of offboarding (in your own time zone; WorkHub records it)
   - Reason of Termination / Resignation
   - OrgChart changes
   - Handover contact (optional)
   - **Manager to review the tool list**: the person who knows which tools the talent uses. It can't be the person leaving.
3. Click **Submit**. The request shows as **Waiting on review**.

### Reviewing manager steps

1. You get a WorkHub notification and a Slack DM with a link to the request.
2. WorkHub has already pulled the person's current tools from the Tool Access dashboard. Untick anything that should stay, and add any missing tools (from the list or typed, with a note such as "shared login, rotate the password").
3. Add comments for IT if needed, then click **Approve and send to IT**. You can **Save draft** and come back later.

### What IT does

IT gets a task with one "Remove access" subtask per approved tool and removes access at the date and time given. The submitter is notified when the manager approves.

The submitter or an admin can **Cancel** the request while it is still waiting on review.

## Requesting access to a tool for an existing team member

Use this when someone who already has a Scale Army account needs access to a tool we already pay for. For a tool we don't have yet, use the [Tool Request form](https://sa-work-hub.vercel.app/forms/tool-request) instead.

### Requester steps

1. Open the [Tool Access Request form](https://sa-work-hub.vercel.app/forms/tool-access) (WorkHub → Forms → Tool Access Request).
2. Pick the **Tool** from the dropdown (every tool on the Tool Access dashboard).
3. Pick **Who needs access** from the dropdown. It lists every active Google Workspace account across all our workspaces, so the email can't be mistyped.
4. Pick the **Access level**: Standard user, Admin or View only.
5. Write the **Reason** (what they need it for).
6. Click **Submit**.

### Approval

Any IT or Engineering admin can approve or reject it. Nobody approves their own request. On approval, IT grants the access and the person is logged on the Tool Access dashboard automatically. You can follow the status on the request in WorkHub.

## Statuses and notifications

| Request | Status you will see | Meaning | Who is notified |
|---|---|---|---|
| Onboarding | Sent to IT | Submitted; IT is creating the account | IT (task) and the #sa-internal-onboarding Slack channel |
| Onboarding | Done | IT entered the work email; tools are logged | — |
| Offboarding | Waiting on review | The reviewing manager must check the tool list | Reviewing manager (WorkHub + Slack DM) and the offboarding Slack channel |
| Offboarding | Approved | Sent to IT to remove access | IT (task), the submitter, the offboarding Slack channel |
| Offboarding | Cancelled | Cancelled by the submitter or an admin | The offboarding Slack channel |
| Tool access | IT / Engineering approval | Waiting on an admin | IT and Engineering admins |
| Tool access | Approved / Rejected | Decision made; access granted if approved | The requester |

## Privacy rules

- **Offboarding is confidential.** The person leaving never sees the request. Don't discuss it with them or mention it in public channels before HR has spoken to them.
- **Sensitive HR details stay in WorkHub.** The reason for leaving, its details and org chart changes are only on the request page (submitter, reviewer, IT, admins). They never go to Slack, the IT task or notifications, so don't paste them anywhere else.
- **A new hire's personal email and phone** are shared only on the request, the IT task and the private #sa-internal-onboarding channel.
- **Don't** send requests by Slack DM, email or the old forms. Don't ask IT to "just add" someone to a tool: file a Tool Access Request so it is approved and logged.
- **Do** pick emails from the dropdowns instead of typing them, and use the Other box or the reviewer's notes for anything unusual.

## Rollout to managers (one-time, HR)

Launch checklist for the cut-over to WorkHub forms — not an ongoing procedure:

- Share this SOP with all managers and HR staff, and pin it in the managers' Slack channel.
- Confirm every manager can sign in to WorkHub and sees **Onboarding request** and **Offboarding request** on the Forms page. Anyone who can't: tell IT.
- Announce the cut-over: from today, IT only actions requests filed in WorkHub.
- Point new requests that arrive by Slack or email back to the right form, with a link to this SOP.
- Walk managers through one test request on their next real hire or exit.

**Questions or problems:** contact Seif Farid (IT) on Slack. Include the request link if you have one.
