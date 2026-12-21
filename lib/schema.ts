import { z } from "zod";

const isoDate = z.iso.date();
const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected a YYYY-MM month.");
const amount = z.number().finite().nonnegative();

export const HomeLoanContextSchema = z.object({
  kind: z.enum(["existing", "planned"]),
  amount,
  tenureMonths: z.number().int().positive(),
  currentRatePct: z.number().finite().nonnegative().optional(),
  lender: z.string().min(1).optional(),
});

export const ProfileSchema = z.object({
  name: z.string().min(1),
  dob: isoDate.optional(),
  panMasked: z.string().optional(),
  monthlyNetIncome: amount.optional(),
  additionalMonthlyEmis: amount.optional(),
  monthlySurplus: amount.optional(),
  foirCapPct: z.number().positive().max(100).optional(),
  homeLoan: HomeLoanContextSchema.optional(),
});

export const AccountSchema = z.object({
  id: z.string().min(1),
  lender: z.string().min(1),
  type: z.enum([
    "CREDIT_CARD",
    "PERSONAL_LOAN",
    "HOME_LOAN",
    "AUTO_LOAN",
    "EDUCATION_LOAN",
    "CONSUMER_LOAN",
    "OTHER",
  ]),
  secured: z.boolean(),
  openedOn: isoDate,
  closedOn: isoDate.optional(),
  creditLimit: amount.optional(),
  sanctionedAmount: amount.optional(),
  currentBalance: amount,
  overdueAmount: amount,
  emiAmount: amount.optional(),
  status: z.enum(["ACTIVE", "CLOSED", "SETTLED", "WRITTEN_OFF", "SUSPENDED"]),
  paymentHistory: z.array(z.object({ month: monthKey, dpd: z.number().int().nonnegative() })),
  accountNumberMasked: z.string().min(1),
});

export const EnquirySchema = z.object({
  date: isoDate,
  lender: z.string().min(1),
  purpose: z.string().min(1),
});

export const ReportSchema = z.object({
  _id: z.string().min(1),
  userId: z.string().min(1),
  source: z.enum(["pdf", "persona"]),
  bureau: z.enum(["CIBIL", "CRIF", "EXPERIAN", "EQUIFAX", "UNKNOWN"]),
  reportDate: isoDate,
  score: z.number().int().min(300).max(900).nullable(),
  profile: ProfileSchema,
  accounts: z.array(AccountSchema),
  enquiries: z.array(EnquirySchema),
  createdAt: z.iso.datetime(),
  parseWarnings: z.array(z.string()).optional(),
});

export const FindingSchema = z.object({
  id: z.string().min(1),
  ruleId: z.string().min(1),
  severity: z.enum(["info", "low", "medium", "high", "critical"]),
  factor: z.enum(["PAYMENT_HISTORY", "UTILISATION", "CREDIT_AGE", "MIX", "ENQUIRIES", "FOIR", "ERROR"]),
  accountId: z.string().optional(),
  title: z.string().min(1),
  evidence: z.record(z.string(), z.union([z.number(), z.string()])),
  confidence: z.enum(["certain", "possible"]),
  userResponse: z.enum(["recognised", "not_recognised", "unsure"]).optional(),
});

export const ActionSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "CLEAR_OVERDUE",
    "AUTOPAY",
    "PAYDOWN",
    "KEEP_OPEN",
    "PAUSE_ENQUIRIES",
    "DISPUTE",
    "DIVERSIFY_MIX",
    "CLEAR_EMI",
    "REPRICE_REQUEST",
  ]),
  accountId: z.string().optional(),
  params: z.record(z.string(), z.union([z.number(), z.string()])),
  scoreImpact: z.tuple([z.number(), z.number()]),
  rupeeImpact: z.object({ interestSavedMin: amount, interestSavedMax: amount }).optional(),
  effort: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  urgency: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  priority: z.number().finite(),
  status: z.enum(["todo", "done", "dismissed"]),
  updatedAt: z.iso.datetime(),
});

export type HomeLoanContext = z.infer<typeof HomeLoanContextSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type Account = z.infer<typeof AccountSchema>;
export type Enquiry = z.infer<typeof EnquirySchema>;
export type Report = z.infer<typeof ReportSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Action = z.infer<typeof ActionSchema>;
