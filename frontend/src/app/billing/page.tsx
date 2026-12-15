"use client";

import React, { useState } from "react";
import { CreditCard, Check, Receipt, Sparkles, CheckCircle2 } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { BillingState } from "@/types/b2b";
import { Dialog } from "@/components/ui/Dialog";

const PLANS: Array<{
  id: BillingState["currentPlanId"];
  name: string;
  priceMonthlyInr: string;
  projectsLimit: number;
  seatsLimit: number;
  pdfLimit: number;
  features: string[];
}> = [
  {
    id: "starter",
    name: "Starter",
    priceMonthlyInr: "INR 0 / mo",
    projectsLimit: 3,
    seatsLimit: 2,
    pdfLimit: 10,
    features: [
      "3 active passive design projects",
      "All 30 Indian climate stations",
      "3D Design Studio & 15-question survey",
      "10 PDF exports / month",
    ],
  },
  {
    id: "studio_pro",
    name: "Studio Pro",
    priceMonthlyInr: "INR 4,999 / mo",
    projectsLimit: 25,
    seatsLimit: 10,
    pdfLimit: 100,
    features: [
      "25 projects & full version history",
      "Custom company logo & branded PDF reports",
      "Read-only client share links + feedback",
      "10 team seats with Admin/Designer/Viewer/Client roles",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceMonthlyInr: "INR 14,999 / mo",
    projectsLimit: 200,
    seatsLimit: 50,
    pdfLimit: 1000,
    features: [
      "200+ projects & multi-studio workspaces",
      "Custom cloud simulation sync for multi-city teams",
      "Custom CPWD / state construction rate tables",
      "Priority onboarding & team support",
    ],
  },
];

export default function BillingPage() {
  const { billing, updateBilling, projects, team, activeRole, language } = useAppContext();
  const hi = language === "hi";
  const [checkoutPlan, setCheckoutPlan] = useState<(typeof PLANS)[number] | null>(null);
  const [gateway, setGateway] = useState<"Razorpay (Stub)" | "Stripe (Stub)">("Razorpay (Stub)");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isAdmin = activeRole === "Admin";

  const handleConfirmStubCheckout = () => {
    if (!checkoutPlan) return;
    const amt = checkoutPlan.id === "starter" ? 0 : checkoutPlan.id === "studio_pro" ? 4999 : 14999;
    const newInvoice = {
      id: `INV-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString().slice(0, 10),
      amountInr: amt,
      planName: `${checkoutPlan.name} (${gateway})`,
      status: "Demo" as const,
      gateway,
    };
    updateBilling({
      ...billing,
      currentPlanId: checkoutPlan.id,
      projectsLimit: checkoutPlan.projectsLimit,
      teamSeatsLimit: checkoutPlan.seatsLimit,
      pdfExportsLimit: checkoutPlan.pdfLimit,
      invoices: [newInvoice, ...billing.invoices],
    });
    setStatusMsg(
      hi
        ? `आपकी योजना बदलकर ${checkoutPlan.name} कर दी गई (${gateway})। ऑनलाइन पेमेंट जल्द शुरू होगा।`
        : `Switched your workspace to ${checkoutPlan.name} (${gateway} preview). Live billing is coming soon.`
    );
    setCheckoutPlan(null);
  };

  const projUsed = projects.length;
  const seatsUsed = team.length;

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {hi ? "प्लान और बिलिंग" : "Plan & Billing"}
          </h1>
          <p className="text-sm text-[var(--ink-2)]">
            {hi
              ? "अपने कार्यक्षेत्र की सीमाएं देखें, प्लान तुलना करें और इनवॉइस डाउनलोड करें।"
              : "See how much of your plan you've used, compare tiers, and review past invoices."}
          </p>
        </div>
        <span className="px-3 py-1 rounded-full border border-[var(--warn)]/40 bg-[var(--warn)]/10 text-xs font-semibold text-[var(--warn)]">
          {hi ? "प्रीव्यू मोड · पेमेंट जल्द चालू होगा" : "Preview mode · Live payments coming soon"}
        </span>
      </div>

      {statusMsg && (
        <div role="status" className="p-3 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--good)]" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-[var(--ink-2)]">
            Dismiss
          </button>
        </div>
      )}

      {/* Current Usage Meters */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Projects Used", used: projUsed, limit: billing.projectsLimit },
          { label: "Team Seats", used: seatsUsed, limit: billing.teamSeatsLimit },
          { label: "PDF Exports (Month)", used: billing.pdfExportsThisMonth, limit: billing.pdfExportsLimit },
        ].map((u) => {
          const pct = Math.min(100, Math.round((u.used / Math.max(1, u.limit)) * 100));
          return (
            <div key={u.label} className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">{u.label}</span>
                <span className="tabular-nums font-bold text-[var(--primary)]">
                  {u.used} / {u.limit}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div className="h-full bg-[var(--primary)]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </section>

      {/* Plan Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const isCurrent = billing.currentPlanId === plan.id;
          return (
            <div
              key={plan.id}
              className={`p-6 rounded-[12px] border flex flex-col justify-between gap-5 ${
                isCurrent
                  ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                  : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[var(--ink)]">{plan.name}</h2>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--primary)] text-[var(--primary-contrast)]">
                      Current Plan
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">{plan.priceMonthlyInr}</p>
                <ul className="space-y-2 text-xs text-[var(--ink-2)]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || !isAdmin}
                onClick={() => setCheckoutPlan(plan)}
                className="w-full min-h-[40px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold disabled:opacity-45 hover:opacity-90"
              >
                {isCurrent ? "Active Plan" : isAdmin ? `Switch to ${plan.name}` : "Admin Required"}
              </button>
            </div>
          );
        })}
      </section>

      {/* Invoices Table */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
          <Receipt className="w-4 h-4 text-[var(--primary)]" />
          <span>Billing Invoices</span>
        </h2>
        <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                <th className="py-2.5 px-3 font-semibold">Invoice ID</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Plan</th>
                <th className="py-2.5 px-3 font-semibold">Gateway</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                <th className="py-2.5 px-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {billing.invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 px-3 font-mono font-semibold">{inv.id}</td>
                  <td className="py-2.5 px-3 tabular-nums">{inv.date}</td>
                  <td className="py-2.5 px-3">{inv.planName}</td>
                  <td className="py-2.5 px-3">{inv.gateway}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">INR {inv.amountInr.toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{inv.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Razorpay / Stripe Stub Dialog */}
      <Dialog
        open={Boolean(checkoutPlan)}
        onClose={() => setCheckoutPlan(null)}
        title={`Confirm Plan Change — ${checkoutPlan?.name || ""}`}
        description="Payment gateway integration stub for Razorpay (India UPI/Cards) and Stripe (International)."
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] flex items-center justify-between">
            <span>Selected Plan</span>
            <strong className="text-sm">{checkoutPlan?.priceMonthlyInr}</strong>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[var(--ink)]">Choose Payment Gateway Stub</p>
            <div className="grid grid-cols-2 gap-2">
              {(["Razorpay (Stub)", "Stripe (Stub)"] as const).map((gw) => (
                <button
                  key={gw}
                  type="button"
                  onClick={() => setGateway(gw)}
                  className={`p-3 rounded-[8px] border font-semibold inline-flex items-center justify-center gap-1.5 ${
                    gateway === gw
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                      : "border-[var(--line)] bg-[var(--surface)]"
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{gw}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[var(--ink-2)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" />
            <span>Preview only — no real payment or charge occurs yet.</span>
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCheckoutPlan(null)}
              className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmStubCheckout}
              className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold"
            >
              Simulate Payment &amp; Activate
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
