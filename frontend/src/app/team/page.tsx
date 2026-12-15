"use client";

import React, { useState } from "react";
import { UserPlus, Trash2, Send, Shield, CheckCircle2, AlertCircle } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { UserRole } from "@/types/b2b";
import { Dialog } from "@/components/ui/Dialog";

const ROLE_PERMISSIONS: Array<{
  capability: string;
  Admin: boolean;
  Designer: boolean;
  Viewer: boolean;
  Client: boolean;
}> = [
  { capability: "View dashboard, projects & reports", Admin: true, Designer: true, Viewer: true, Client: false },
  { capability: "Create, edit & simulate designs", Admin: true, Designer: true, Viewer: false, Client: false },
  { capability: "Delete projects & manage versions", Admin: true, Designer: true, Viewer: false, Client: false },
  { capability: "Export branded PDF & copy share links", Admin: true, Designer: true, Viewer: true, Client: true },
  { capability: "View public client report (/share/[token])", Admin: true, Designer: true, Viewer: true, Client: true },
  { capability: "Invite team & assign roles", Admin: true, Designer: false, Viewer: false, Client: false },
  { capability: "Manage billing & company branding", Admin: true, Designer: false, Viewer: false, Client: false },
];

export default function TeamPage() {
  const { team, updateTeam, activeRole, setActiveRole, language } = useAppContext();
  const hi = language === "hi";

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("Designer");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [removeTargetId, setRemoveTargetId] = useState<string | null>(null);

  const isAdmin = activeRole === "Admin";

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (inviteName.trim().length < 2) {
      setErrorMsg(
        hi ? "कृपया अपने सहकर्मी का पूरा नाम लिखें।" : "Please enter your teammate's name (at least 2 letters)."
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      setErrorMsg(
        hi
          ? "यह ईमेल पता सही नहीं लग रहा। कृपया टाइपिंग जांचकर दोबारा कोशिश करें।"
          : "That email doesn't look right. Check for typos and try again."
      );
      return;
    }
    if (team.some((m) => m.email.toLowerCase() === inviteEmail.trim().toLowerCase())) {
      setErrorMsg(
        hi ? "इस ईमेल वाले सदस्य आपकी टीम में पहले से हैं।" : "Someone with that email is already on your team."
      );
      return;
    }
    setErrorMsg(null);
    const created = {
      id: `usr-${Date.now()}`,
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      role: inviteRole,
      status: "Invited" as const,
      lastActive: new Date().toISOString(),
      projectsCount: 0,
    };
    updateTeam([...team, created]);
    setInviteName("");
    setInviteEmail("");
    setStatusMsg(
      hi
        ? `${created.email} के लिए न्योता सहेज लिया गया (${created.role})। ईमेल भेजना जल्द शुरू होगा।`
        : `Saved an invite for ${created.email} (${created.role}). Automatic invite emails are coming soon.`
    );
  };

  const handleRoleChange = (id: string, nextRole: UserRole) => {
    if (!isAdmin) return;
    updateTeam(team.map((m) => (m.id === id ? { ...m, role: nextRole } : m)));
    setStatusMsg(hi ? `भूमिका बदलकर ${nextRole} कर दी गई।` : `Updated role to ${nextRole}.`);
  };

  const handleResendInvite = (email: string) => {
    setStatusMsg(
      hi
        ? `${email} के लिए रिमाइंडर सहेज लिया गया। ईमेल डिलीवरी जल्द शुरू होगी।`
        : `Queued a fresh invite for ${email}. Email delivery is coming soon.`
    );
  };

  const confirmRemove = () => {
    if (!removeTargetId) return;
    const removed = team.find((m) => m.id === removeTargetId);
    updateTeam(team.filter((m) => m.id !== removeTargetId));
    setRemoveTargetId(null);
    setStatusMsg(
      hi
        ? `${removed?.name || "सदस्य"} को कार्यक्षेत्र से हटाया गया।`
        : `Removed ${removed?.name || "member"} from your workspace.`
    );
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {hi ? "आपकी टीम और अनुमतियां" : "Your Team & Access"}
          </h1>
          <p className="text-sm text-[var(--ink-2)]">
            {hi
              ? "आर्किटेक्ट, इंजीनियर और क्लाइंट को जोड़ें और तय करें कि कौन बदलाव कर सकता है।"
              : "Invite architects, engineers, and clients, and choose who can edit designs or view reports."}
          </p>
        </div>

        <div className="flex items-center gap-2 p-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-xs">
          <label htmlFor="active-role-preview" className="font-semibold text-[var(--ink-2)]">
            {hi ? "भूमिका जांचें:" : "Preview view as:"}
          </label>
          <select
            id="active-role-preview"
            value={activeRole}
            onChange={(e) => setActiveRole(e.target.value as UserRole)}
            className="px-2.5 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] font-semibold text-[var(--ink)]"
          >
            <option value="Admin">Admin</option>
            <option value="Designer">Designer</option>
            <option value="Viewer">Viewer</option>
            <option value="Client">Client</option>
          </select>
        </div>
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

      {/* Invite Form */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[var(--primary)]" />
          <span>{hi ? "सहकर्मी या क्लाइंट को जोड़ें" : "Add a teammate or client"}</span>
        </h2>

        {!isAdmin && (
          <p className="text-xs text-[var(--warn)]">
            {hi ? (
              <>नए सदस्य जोड़ने या भूमिका बदलने के लिए ऊपर से <strong>Admin</strong> चुनें।</>
            ) : (
              <>Switch the preview role above to <strong>Admin</strong> to invite people or change access.</>
            )}
          </p>
        )}

        {errorMsg && (
          <div role="alert" className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form noValidate onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <label className="space-y-1 text-xs">
            <span className="font-semibold">{hi ? "पूरा नाम" : "Full name"}</span>
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              disabled={!isAdmin}
              placeholder="e.g. Kavita Rao"
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] disabled:opacity-50"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold">{hi ? "ईमेल पता" : "Work email"}</span>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              disabled={!isAdmin}
              placeholder="kavita@studio.in"
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] disabled:opacity-50"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold">{hi ? "भूमिका" : "Access level"}</span>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              disabled={!isAdmin}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] disabled:opacity-50"
            >
              <option value="Admin">Admin</option>
              <option value="Designer">Designer</option>
              <option value="Viewer">Viewer</option>
              <option value="Client">Client</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={!isAdmin}
            className="min-h-[38px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold disabled:opacity-50"
          >
            {hi ? "न्योता भेजें" : "Invite member"}
          </button>
        </form>
      </section>

      {/* Members Table */}
      <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
              <th className="py-3 px-4 font-semibold">Member</th>
              <th className="py-3 px-3 font-semibold">Role</th>
              <th className="py-3 px-3 font-semibold">Status</th>
              <th className="py-3 px-3 font-semibold text-right">Projects</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {team.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-[var(--ink)]">{m.name}</p>
                  <p className="text-[11px] text-[var(--ink-2)]">{m.email}</p>
                </td>
                <td className="py-3 px-3">
                  <select
                    value={m.role}
                    disabled={!isAdmin}
                    onChange={(e) => handleRoleChange(m.id, e.target.value as UserRole)}
                    aria-label={`Role for ${m.name}`}
                    className="px-2 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] text-xs disabled:opacity-60"
                  >
                    <option value="Admin">Admin</option>
                    <option value="Designer">Designer</option>
                    <option value="Viewer">Viewer</option>
                    <option value="Client">Client</option>
                  </select>
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      m.status === "Active"
                        ? "bg-[var(--good)]/10 text-[var(--good)] border-[var(--good)]/30"
                        : "bg-[var(--warn)]/10 text-[var(--warn)] border-[var(--warn)]/30"
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">{m.projectsCount}</td>
                <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  {m.status === "Invited" && (
                    <button
                      type="button"
                      onClick={() => handleResendInvite(m.email)}
                      className="text-[var(--link)] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>Resend</span>
                    </button>
                  )}
                  {isAdmin && team.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRemoveTargetId(m.id)}
                      className="text-[var(--bad)] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Permissions Matrix */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--primary)]" />
          <span>Roles &amp; Permissions Matrix</span>
        </h2>
        <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                <th className="py-2.5 px-3 font-semibold">Capability</th>
                <th className="py-2.5 px-3 text-center font-semibold">Admin</th>
                <th className="py-2.5 px-3 text-center font-semibold">Designer</th>
                <th className="py-2.5 px-3 text-center font-semibold">Viewer</th>
                <th className="py-2.5 px-3 text-center font-semibold">Client</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {ROLE_PERMISSIONS.map((row) => (
                <tr key={row.capability}>
                  <td className="py-2 px-3 font-medium text-[var(--ink)]">{row.capability}</td>
                  {(["Admin", "Designer", "Viewer", "Client"] as const).map((r) => (
                    <td key={r} className="py-2 px-3 text-center">
                      {row[r] ? (
                        <span className="text-[var(--good)] font-bold">✓</span>
                      ) : (
                        <span className="text-[var(--ink-2)]">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={Boolean(removeTargetId)}
        onClose={() => setRemoveTargetId(null)}
        title="Remove Team Member"
        description="They will immediately lose access to shared workspace projects."
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setRemoveTargetId(null)}
            className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmRemove}
            className="px-4 py-2 rounded-[8px] bg-[var(--bad)] text-white text-xs font-semibold"
          >
            Confirm Remove
          </button>
        </div>
      </Dialog>
    </div>
  );
}
