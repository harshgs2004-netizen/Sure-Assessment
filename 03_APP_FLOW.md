# Credit Score Improvement Solution: App Flow

Version 2.0 | Covers screens, navigation, states, and edge cases

---

## 1. High-Level User Journey

```mermaid
flowchart TD
    A[Landing] --> B{Choose input}
    B -->|Sample persona| E[Load persona data]
    B -->|Upload PDF| C[Consent and disclaimer]
    C --> D[Parse report with progress]
    D -->|Success| F0[Optional details: income, home loan]
    D -->|Failure| G[Parse error screen]
    G -->|Retry| D
    G -->|Use persona| E
    F0 --> F[Dashboard]
    E --> F
    F --> S1[1. Score and factors]
    F --> S2[2. What your score is worth]
    F --> S3[3. Findings]
    F --> S4[4. Action plan]
    F --> S5[5. What-if simulator]
    F --> S6[6. FOIR and eligibility]
    F --> S7[7. Reprice nudge, if relevant]
    F --> S8[8. Ask a question, stretch]
    F --> S9[9. Progress]
    S3 -->|Possible error| H{Do you recognise this?}
    H -->|Yes| I[Dismiss finding]
    H -->|No or incorrect| J[Dispute flow]
    J --> K[Evidence form]
    K --> L[AI drafts letter]
    L --> M[Review, edit, copy or print]
    M --> N[Mark as sent]
    S7 --> R1[AI drafts reprice message]
    R1 --> R2[Review, edit, copy or print]
    S4 -->|Mark done| O[Save status]
    O --> S9
```

---

## 2. Screen Inventory

| # | Screen | Purpose |
|---|---|---|
| 1 | Landing | Explain the product; offer personas first, upload second |
| 2 | Consent | Data handling notice and disclaimer, required before a real upload |
| 3 | Input | Persona picker, PDF upload, optional income and home loan details |
| 4 | Parsing | Progress while the report is read |
| 5 | Dashboard | Main workspace with all sections |
| 6 | Dispute modal | Confirm, evidence, letter, track |
| 7 | Reprice modal | Review and export the draft message |
| 8 | Error screens | Parse failure, not found, service error |

---

## 3. Screen Details

### 3.1 Landing
- Headline and one-line value statement: "Improve your credit score, and see what it saves you."
- Three-step explainer: load your report, see what matters, follow the plan.
- Primary button: "Try a sample profile". Secondary: "Upload my report".
- Footer: disclaimer and privacy link.

### 3.2 Consent
- Plain summary: what data is read, how it is masked, how long it is kept, how to delete it.
- Checkbox "I understand and agree"; Continue disabled until checked.
- Not shown for personas, because no personal data is involved.

### 3.3 Input
- **Sample profiles:** five tiles with one-line descriptions (Rohan, Meera, Arjun, Sana, Vikram). Selecting one goes straight to the dashboard.
- **Upload report:** drag-and-drop zone, PDF only, up to 10 MB, helper text on getting a free report.
- **Optional details** (shown after upload, skippable):
  - Net monthly income
  - Existing monthly EMIs not shown in the report
  - Home loan: planned or existing, amount, tenure, current rate (existing only), lender (existing only)
  - Monthly amount available for debt reduction
- If skipped, the finance cards show "Add details to see this".

### 3.4 Parsing
Progress list updating as the server completes each step: reading your report, detecting accounts and enquiries, running checks. Cancel returns to Input.

### 3.5 Dashboard

Sections load independently. Deterministic sections appear immediately; AI content streams.

**Section 1: Score and factors**
- Score with bureau and report date.
- Five factor cards (Payment history, Utilisation, Credit age, Credit mix, Enquiries), each with status badge, icon, one-line explanation, and a tooltip.

**Section 2: What your score is worth**
- Current illustrative rate band and the EMI and total interest on the user's home loan context.
- Next band: rate, EMI difference per month, total interest difference.
- If the plan's estimated score range crosses a band: "Completing your plan could move you to [band]: estimated interest saving of ₹X to ₹Y."
- Visible label: "Illustrative bands. Actual lender pricing varies."
- Without home loan context: a prompt to add loan amount and tenure.

**Section 3: Findings**
- Sorted by severity, then impact.
- Each card: title, severity badge, evidence snippet (for example "Card A: 82% used, limit 50,000, balance 41,000").
- Possible-error cards show a question and three buttons: "Yes, this is mine", "No, I do not recognise it", "Not sure".

**Section 4: Action plan (streams)**
- Skeleton, then actions stream in. Summary sentence on top.
- Each action: number, title, reason, steps, timeframe, estimated score impact, estimated interest saved (when applicable), done checkbox.

**Section 5: What-if simulator (client-side)**
- Card selector and payment slider (0 to current balance).
- Live output: new utilisation, estimated score range, resulting band, and EMI and interest difference if home loan context exists.
- Note: "Estimates only. Bureau and lender models are not public."
- Optional button: "Add this payment to my plan".

**Section 6: FOIR and eligibility**
- FOIR percentage with a status bar (comfortable, tight, over the cap).
- Remaining EMI capacity and estimated eligible loan.
- List of existing EMIs with "If cleared, you could borrow about ₹X more" for each.
- Without income: prompt to add income.

**Section 7: Reprice nudge (only when relevant)**
- Shown when an existing home loan rate is at least the configured gap above the band rate.
- Text: "Your score may support a lower rate than 8.9%. Illustrative potential: ₹X per month, ₹Y over the remaining tenure. Your lender decides."
- Button: "Draft a message to my lender" opens the reprice modal.

**Section 8: Ask a question (stretch)**
- Collapsible chat with suggested prompts; streams answers; declines guarantees.

**Section 9: Progress**
- Completion percentage, resolved findings, list of completed actions.
- Trend chart only if more than one snapshot exists (stretch).

### 3.6 Dispute modal
1. **Confirm:** summary of the finding and the user's choice.
2. **Evidence form:** what is wrong, what is correct, dates, notes on documents.
3. **Letter:** AI draft with highlighted placeholders; Edit, Copy, Print or save as PDF.
4. **Track:** "Mark as sent" with a date; a follow-up marker appears in Progress.
Footer on every step: disclaimer.

### 3.7 Reprice modal
1. **Review facts:** lender, masked loan reference, current rate, score, report date.
2. **Draft:** AI email with placeholders (target rate, borrower name); Edit, Copy, Print.
3. **Reminder copy:** "The decision rests with your lender. This does not guarantee a lower rate."

---

## 4. Interaction Flows

### 4.1 Persona flow (default for reviewers)
1. Landing, "Try a sample profile".
2. Select Rohan.
3. Dashboard appears: factors, score value, and findings immediately; plan streams in.
4. User drags the simulator on Card A: utilisation falls below 30%, the estimated band improves, interest difference appears.
5. User opens FOIR and sees what clearing the car loan adds to eligibility.
6. User ticks the first action done; progress updates.

### 4.2 Reprice flow (Meera)
1. Dashboard shows the reprice nudge because her 8.9% rate is above her illustrative band rate.
2. User opens "Draft a message to my lender".
3. Reviews facts, edits the draft, copies it.

### 4.3 Dispute flow (Sana)
1. Finding: closed loan still showing a balance. Question: "Do you recognise this?"
2. User clicks "No, I do not recognise it". A DISPUTE action is added.
3. User completes the evidence form, reviews the letter, exports it.

### 4.4 Upload flow
1. Landing, Upload, Consent (accept), upload PDF.
2. Parsing progress, then optional details form.
3. Dashboard. If `parseWarnings` exist, a dismissible banner lists estimated fields.
4. On failure: Parse error screen with retry or persona.

### 4.5 Simulator flow
1. User selects a card and moves the slider.
2. Shared pure functions recalculate in the browser; no network request.
3. Values update in real time.

---

## 5. State Model

### Dashboard data states

| Section | Loading | Ready | Error or empty |
|---|---|---|---|
| Score and factors | Skeleton, short | Cards | "Could not analyse this report" with retry |
| Score value | Skeleton, short | Band, EMI, interest cards | "Add loan amount and tenure to see this" |
| Findings | Skeleton, short | List | Positive message if none |
| Action plan | Skeleton, then streamed | Validated plan | Template plan with a small notice |
| Simulator | None | Live | Disabled if no card accounts |
| FOIR | Skeleton, short | Status, capacity, eligibility | "Add income to see this" |
| Reprice | None | Card and modal | Hidden if not relevant |
| Chat (stretch) | Typing indicator | Answer | "Chat is unavailable" |
| Progress | Skeleton | Summary | Empty state |

### Action status
```
todo ---> done
todo ---> dismissed
done ---> todo (undo)
```

### Finding user response
```
possible ---> recognised (dismissed)
possible ---> not_recognised (creates DISPUTE action)
possible ---> unsure (stays visible)
```

---

## 6. Edge Cases and Handling

| Case | Handling |
|---|---|
| No credit cards in report | Hide card utilisation and simulator; show "No card accounts found" |
| Thin file | Show credit age and mix guidance; avoid over-flagging |
| Score missing from the PDF | Show factors and findings; hide score value card and say why |
| Income not provided | Hide FOIR numbers; prompt to add income |
| Home loan context missing | Show band only; prompt for loan amount and tenure |
| Existing loan rate below band rate | No reprice nudge; positive message "Your rate looks competitive for your score" (illustrative) |
| Score in the lowest band | Show decline-risk note; prioritise overdue and late-payment actions |
| Very high utilisation with low surplus | Split paydown across months with a realistic outline |
| User marks every possible error "not recognised" | Gentle note to double check with family or the lender before disputing |
| Report older than 90 days | Banner suggesting a fresh report |
| Duplicate upload (same hash) | Reuse stored analysis |
| No overdue or late payments | Positive action: keep paying on time, consider autopay |
| AI output fails validation twice | Template plan with a small notice |
| Mobile viewport | Sections stack in the same order; slider is full width |

---

## 7. Content Rules

- Plain language; tooltip for jargon such as utilisation, DPD, FOIR.
- Always label impact as "estimated" and rate bands as "illustrative".
- Do not use colour alone to show status; pair with icon and label.
- Never claim a dispute will succeed, a score will reach a number, or a lender will reduce a rate.
- Show the disclaimer on the dashboard footer, the plan, and both letter modals.
- Use Indian number formatting for rupee amounts (for example ₹50,00,000 or 50 lakh).

---

## 8. Navigation Map

```
/                      Landing
/start                 Persona picker, upload, optional details
/dashboard/[id]        Dashboard
/dashboard/[id]#score-value
/dashboard/[id]#plan
/dashboard/[id]#simulator
/dashboard/[id]#foir
/dashboard/[id]#reprice
/dashboard/[id]#progress
```

Consent is a step before upload, shown as a modal on `/start`. Dispute and reprice are modals over the dashboard, not routes.

---

## 9. Analytics Events (optional, no PII)

| Event | When |
|---|---|
| persona_selected | A persona is chosen |
| report_uploaded | A PDF upload starts |
| parse_failed | Parsing fails |
| plan_viewed | Plan section becomes visible |
| action_completed | A checkbox is ticked |
| slider_used | Simulator moved |
| band_unlock_shown | Plan or simulator shows a band improvement |
| dispute_started, letter_exported | Dispute flow milestones |
| reprice_viewed, reprice_drafted | Reprice nudge shown, message drafted |
