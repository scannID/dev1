import { type FormEvent, useEffect, useState } from "react";
import {
  Home,
  CreditCard,
  Receipt,
  Wrench,
  ChevronRight,
  ArrowLeft,
  Building2,
} from "lucide-react";
import { rentPublicApi } from "./api";
import type {
  TenantPayContext,
  UnitPickOption,
  InitiateRentPaymentResponse,
  PaymentSummary,
  MaintenanceRequest,
} from "./types";
import TenantHome from "./TenantHome";
import VacantUnitsShowcase from "./VacantUnitsShowcase";
import PropertyViewPayment from "./PropertyViewPayment";
import "./RentPayPage.css";

// ── Rent loader — three bouncing icons: person → money → apartment ─────────

function RentLoader() {
  return (
    <div className="rl-wrap" role="status" aria-label="Loading your account…">
      <style>{`
        .rl-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          color: #ea580c;
        }
        .rl-icons {
          display: flex;
          align-items: flex-end;
          gap: 18px;
        }
        .rl-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          border-radius: 16px;
          background: color-mix(in srgb, #ea580c 12%, transparent);
          color: #ea580c;
          animation: rl-bounce 0.85s ease-in-out infinite;
          will-change: transform;
        }
        .rl-icon:nth-child(1) { animation-delay: 0s; }
        .rl-icon:nth-child(2) { animation-delay: 0.2125s; }
        .rl-icon:nth-child(3) { animation-delay: 0.425s; }
        @keyframes rl-bounce {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(-4deg); }
          25% { transform: translate3d(-2px, -10px, 0) rotate(3deg); }
          50% { transform: translate3d(0, 0, 0) rotate(4deg); }
          75% { transform: translate3d(2px, -10px, 0) rotate(-3deg); }
        }
        .rl-label {
          margin: 0;
          font-size: 14px;
          font-weight: 500;
          color: #6b7280;
          animation: rl-fade 1.6s ease-in-out infinite;
        }
        @keyframes rl-fade {
          0%, 100% { opacity: 0.55; }
          50% { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rl-icon { animation: none; }
          .rl-label { animation: none; }
        }
      `}</style>

      <div className="rl-icons" aria-hidden="true">
        {/* Person */}
        <div className="rl-icon">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="7" r="4" />
            <path d="M5.5 21a8.38 8.38 0 0 1 13 0" />
          </svg>
        </div>
        {/* Money / Banknote */}
        <div className="rl-icon">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <circle cx="12" cy="12" r="2" />
            <path d="M6 12h.01M18 12h.01" />
          </svg>
        </div>
        {/* Apartment / Building */}
        <div className="rl-icon">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="2" width="16" height="20" rx="1" />
            <path d="M9 22V12h6v10" />
            <rect x="8" y="6" width="2" height="2" />
            <rect x="14" y="6" width="2" height="2" />
            <rect x="8" y="11" width="2" height="2" />
            <rect x="14" y="11" width="2" height="2" />
          </svg>
        </div>
      </div>

      <p className="rl-label">Loading your account…</p>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────

function money(n: number, currency: string) {
  return `${n.toLocaleString()} ${currency}`;
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString([], {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function periodLabel(label: string | null) {
  if (!label) return "";
  try {
    const [y, m] = label.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString([], {
      month: "long",
      year: "numeric",
    });
  } catch {
    return label;
  }
}

function statusText(s: string | null) {
  switch (s) {
    case "PAID":
      return "✓ Paid";
    case "OVERDUE":
      return "! Overdue";
    case "PARTIAL":
      return "~ Partial";
    case "WAIVED":
      return "Waived";
    case "UNPAID":
      return "Unpaid";
    default:
      return "No charge";
  }
}

// ── Tab type ──────────────────────────────────────────────────────────────

type Tab = "home" | "pay" | "receipts" | "maintenance";
type PayPhase = "form" | "pending" | "confirmed";
type PayMode = "current" | "ahead";
type AmountMode = "full" | "partial";

// ── Main component ─────────────────────────────────────────────────────────

export default function RentPayPage({ token }: { token: string }) {
  // ── Boot ────────────────────────────────────────────────────────────────
  const [ctx, setCtx] = useState<TenantPayContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);

  // ── Navigation ──────────────────────────────────────────────────────────
  const [tab, setTab] = useState<Tab>("home");
  const [selectedUnit] = useState<UnitPickOption | null>(null);
  const [pickingUnit, setPickingUnit] = useState(false);
  const [showPaymentGate, setShowPaymentGate] = useState(false);
  const [hasPayedViewingFee, setHasPayedViewingFee] = useState(false);
  const [selectedReceiptRef, setSelectedReceiptRef] = useState<string | null>(
    null,
  );

  // ── Pay ─────────────────────────────────────────────────────────────────
  const [payPhase, setPayPhase] = useState<PayPhase>("form");
  const [payMode, setPayMode] = useState<PayMode>("current");
  const [amountMode, setAmountMode] = useState<AmountMode>("full");
  const [phone, setPhone] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [payResult, setPayResult] =
    useState<InitiateRentPaymentResponse | null>(null);
  const [pollStatus, setPollStatus] = useState<
    "Pending" | "Completed" | "Failed"
  >("Pending");

  // ── Maintenance ──────────────────────────────────────────────────────────
  const [maintRequests, setMaintRequests] = useState<MaintenanceRequest[]>([]);
  const [maintTitle, setMaintTitle] = useState("");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintSubmitting, setMaintSubmitting] = useState(false);
  const [maintSuccess, setMaintSuccess] = useState(false);
  const [maintError, setMaintError] = useState<string | null>(null);

  // Load context + maintenance requests
  useEffect(() => {
    let cancelled = false;
    rentPublicApi
      .resolvePayContext(token)
      .then((data) => {
        if (cancelled) return;
        console.log('[RentPayPage] Context resolved:', data);
        setCtx(data);
        if (data.tokenType === "property") {
          console.log('[RentPayPage] Property QR detected, showing payment gate');
          setPickingUnit(true);
          setShowPaymentGate(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('[RentPayPage] Failed to resolve context:', err);
        setLoadError(err instanceof Error ? err.message : "QR link not found");
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });
    // Load existing maintenance requests from backend
    rentPublicApi
      .listMyMaintenance(token)
      .then((items) => {
        if (!cancelled) setMaintRequests(items);
      })
      .catch(() => {}); // non-fatal
    return () => {
      cancelled = true;
    };
  }, [token]);

  // ── Poll payment ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (payPhase !== "pending" || !payResult?.transactionRef) return;
    let cancelled = false;
    let attempts = 0;
    function poll() {
      if (cancelled || attempts >= 24) return;
      attempts++;
      rentPublicApi
        .pollPaymentStatus(payResult!.transactionRef)
        .then((s) => {
          if (cancelled) return;
          if (s.status === "Completed") {
            setPollStatus("Completed");
            setPayPhase("confirmed");
            rentPublicApi
              .resolvePayContext(token)
              .then((data) => {
                if (!cancelled) setCtx(data);
              })
              .catch(() => {});
          } else if (s.status === "Failed") {
            setPollStatus("Failed");
            setPayPhase("confirmed");
          } else setTimeout(poll, 5000);
        })
        .catch(() => {
          if (!cancelled) setTimeout(poll, 5000);
        });
    }
    setTimeout(poll, 5000);
    return () => {
      cancelled = true;
    };
  }, [payPhase, payResult, token]);

  // ── Pay submit ────────────────────────────────────────────────────────────
  async function handlePay(e: FormEvent) {
    e.preventDefault();
    if (!ctx) return;
    setFormError(null);
    setSubmitting(true);
    const owed = ctx.balance ?? 0;
    const pending = ctx.pendingAmount ?? 0;
    const available = Math.max(0, owed - pending);
    let amount: number | undefined;

    if (payMode === "ahead") {
      // Pay-ahead: always the full monthly rent for the next period
      amount = ctx.totalRent ?? undefined;
    } else {
      if (available <= 0) {
        setFormError(
          pending > 0
            ? "A payment for this month is already in progress. Wait for it to finish."
            : "This month is already fully paid",
        );
        setSubmitting(false);
        return;
      }
      if (ctx.partialPaymentAllowed && amountMode === "partial") {
        const parsed = parseInt(payAmount.replace(/,/g, ""), 10);
        if (!payAmount.trim() || isNaN(parsed) || parsed <= 0) {
          setFormError("Enter a valid partial amount");
          setSubmitting(false);
          return;
        }
        if (parsed > available) {
          setFormError(`Cannot exceed ${money(available, ctx.currency)}`);
          setSubmitting(false);
          return;
        }
        if (parsed >= available) {
          amount = available;
        } else {
          if (ctx.minPaymentAmount && parsed < ctx.minPaymentAmount) {
            setFormError(
              `Minimum is ${money(ctx.minPaymentAmount, ctx.currency)}`,
            );
            setSubmitting(false);
            return;
          }
          amount = parsed;
        }
      } else {
        // Full remaining available for current period
        amount = available;
      }
    }
    try {
      const res = await rentPublicApi.initiatePayment(
        token,
        {
          customerPhone: phone.trim(),
          amount,
          payAhead: payMode === "ahead" || undefined,
        },
        selectedUnit?.unitId ?? ctx.unitId ?? undefined,
        null,
      );
      if (!res.success) {
        setFormError(res.message);
        return;
      }
      setPayResult(res);
      setPollStatus("Pending");
      setPayPhase("pending");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not start payment",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ── Maintenance submit ────────────────────────────────────────────────────
  async function handleMaintSubmit(e: FormEvent) {
    e.preventDefault();
    if (!maintTitle.trim()) return;
    setMaintSubmitting(true);
    setMaintError(null);
    try {
      const req = await rentPublicApi.submitMaintenance(token, {
        title: maintTitle.trim(),
        description: maintDesc.trim() || undefined,
        tenantName: ctx?.tenantFirstName ?? undefined,
      });
      setMaintRequests((prev) => [req, ...prev]);
      setMaintTitle("");
      setMaintDesc("");
      setMaintSuccess(true);
      setTimeout(() => setMaintSuccess(false), 3000);
    } catch (err) {
      setMaintError(
        err instanceof Error ? err.message : "Could not submit request",
      );
    } finally {
      setMaintSubmitting(false);
    }
  }

  // ── Screens ───────────────────────────────────────────────────────────────

  if (booting) {
    return (
      <div
        className="rp-page"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          minHeight: "100dvh",
        }}
      >
        <RentLoader />
      </div>
    );
  }

  if (loadError || !ctx) {
    return (
      <div
        className="rp-page"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 380, textAlign: "center" }}>
          <div style={{ fontSize: 42, marginBottom: 16 }}>🏚️</div>
          <h1 style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 800 }}>
            Link unavailable
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              color: "var(--rp-muted)",
              lineHeight: 1.6,
            }}
          >
            {loadError ??
              "This QR code could not be found. Please scan again or contact your landlord."}
          </p>
        </div>
      </div>
    );
  }

  // ── Unit picker (property QR) ─────────────────────────────────────────────
  if (pickingUnit) {
    console.log('[RentPayPage] pickingUnit=true, showPaymentGate=', showPaymentGate, 'hasPayedViewingFee=', hasPayedViewingFee);
    
    // Show payment gate first for property QR scans
    if (showPaymentGate && !hasPayedViewingFee) {
      console.log('[RentPayPage] Rendering PropertyViewPayment');
      return (
        <PropertyViewPayment
          propertyToken={token}
          onPaymentSuccess={() => {
            setHasPayedViewingFee(true);
            setShowPaymentGate(false);
          }}
        />
      );
    }

    console.log('[RentPayPage] Rendering VacantUnitsShowcase with', ctx.units.length, 'units');
    // Show vacant units after payment
    return (
      <VacantUnitsShowcase
        propertyName={ctx.propertyName}
        propertyAddress={ctx.propertyName}
        city={ctx.propertyName}
        units={ctx.units}
        currency={ctx.currency}
        ownerName={ctx.ownerName}
        ownerPhone={ctx.ownerPhone ?? undefined}
      />
    );
  }
  // ── Main app ──────────────────────────────────────────────────────────────

  const balance = ctx.balance ?? 0;
  const pendingAmount = ctx.pendingAmount ?? 0;
  /** Still allowed to start a new pay (excludes in-flight MoMo prompts). */
  const availableToPay = Math.max(0, balance - pendingAmount);
  const paidAmount = ctx.paidAmount ?? 0;
  const totalRent = ctx.totalRent ?? 0;
  const sc = ctx.chargeStatus;
  const isPaid = sc === "PAID" || sc === "WAIVED";
  const isOverdue = sc === "OVERDUE";
  const unitLabel = selectedUnit?.unitNumber ?? ctx.unitNumber;
  const receipts = ctx.recentPayments ?? [];
  const periodReceipts = receipts.filter(
    (p) =>
      !ctx.periodLabel ||
      !p.periodLabel ||
      p.periodLabel === ctx.periodLabel,
  );

  // Derive status props for TenantHome
  const statusKey: "paid" | "overdue" | "partial" | "unpaid" = isPaid
    ? "paid"
    : isOverdue
      ? "overdue"
      : sc === "PARTIAL"
        ? "partial"
        : "unpaid";
  const statusLabel = isPaid
    ? "✓ Paid"
    : isOverdue
      ? "! Overdue"
      : sc === "PARTIAL"
        ? "~ Partial"
        : statusText(sc);

  return (
    <div className="rp-page">
      {/* ── Topbar (matches restaurant customer app) ── */}
      <header className="rp-topbar">
        <div className="rp-brand">
          <img src="/koddlylogo3.png" alt="" className="rp-brand-logo" />
          <h1 className="rp-brand-text">
            <span className="rp-brand-name">Koddly</span>
            <span className="rp-brand-biz">
              {ctx.tenantFirstName
                ? `Hi, ${ctx.tenantFirstName}`
                : ctx.propertyName}
              {unitLabel ? ` · Unit ${unitLabel}` : ""}
            </span>
          </h1>
        </div>
        <div className="rp-topbar-actions">
          {ctx.tokenType === "property" && (
            <button
              type="button"
              className="rp-icon-btn"
              title="Change unit"
              aria-label="Change unit"
              onClick={() => setPickingUnit(true)}
            >
              <ArrowLeft size={15} />
            </button>
          )}
          <button
            type="button"
            className={`rp-icon-btn${tab === "home" ? " active" : ""}`}
            onClick={() => setTab("home")}
            title="Home"
            aria-label="Home"
          >
            <Home size={15} />
          </button>
          <button
            type="button"
            className={`rp-icon-btn${tab === "pay" ? " active" : ""}`}
            onClick={() => setTab("pay")}
            title="Pay"
            aria-label="Pay"
          >
            <CreditCard size={15} />
          </button>
          <button
            type="button"
            className={`rp-icon-btn${tab === "receipts" ? " active" : ""}`}
            onClick={() => setTab("receipts")}
            title={`${receipts.length} receipt${receipts.length !== 1 ? "s" : ""}`}
            aria-label={`${receipts.length} receipts`}
          >
            <Receipt size={15} />
            {receipts.length > 0 && (
              <span className="rp-badge">
                {receipts.length > 9 ? "9+" : receipts.length}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`rp-icon-btn${tab === "maintenance" ? " active" : ""}`}
            onClick={() => setTab("maintenance")}
            title="Maintenance"
            aria-label="Maintenance"
          >
            <Wrench size={15} />
            {maintRequests.length > 0 && (
              <span className="rp-badge">
                {maintRequests.length > 9 ? "9+" : maintRequests.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ── Content ── */}
      {tab === "home" && (
        <div className="rp-section">
          <TenantHome
            ctx={ctx}
            statusKey={statusKey}
            statusLabel={statusLabel}
            onPay={() => setTab("pay")}
            receiptsSlot={
              receipts.length > 0 ? (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 10,
                    }}
                  >
                    <p className="rp-section-heading" style={{ margin: 0 }}>
                      Recent receipts
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReceiptRef(null);
                        setTab("receipts");
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--rp-blue)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        padding: 0,
                        fontFamily: "inherit",
                      }}
                    >
                      See all →
                    </button>
                  </div>
                  <div className="rp-receipts-list">
                    {receipts.slice(0, 2).map((p) => (
                      <ReceiptCard
                        key={p.transactionRef}
                        p={p}
                        propertyName={ctx.propertyName}
                        onOpen={() => {
                          setSelectedReceiptRef(p.transactionRef);
                          setTab("receipts");
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : undefined
            }
          />
        </div>
      )}

      {tab === "pay" && (
        <div className="rp-section">
          {payPhase === "form" && (
            <>
              {/* ── Header ── */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 16,
                }}
              >
                <button
                  type="button"
                  onClick={() => setTab("home")}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--rp-muted)",
                    cursor: "pointer",
                    padding: 0,
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <p style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                    {payMode === "ahead"
                      ? `Pay ahead · ${money(ctx.totalRent ?? 0, ctx.currency)}`
                      : money(availableToPay > 0 ? availableToPay : balance, ctx.currency)}
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 12,
                      color: "var(--rp-muted)",
                    }}
                  >
                    {ctx.propertyName}
                    {unitLabel ? ` · Unit ${unitLabel}` : ""}
                    {ctx.periodLabel
                      ? ` · ${periodLabel(ctx.periodLabel)}`
                      : ""}
                  </p>
                </div>
              </div>

              {/* ── Due date info banner ── */}
              {ctx.dueDate && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderRadius: 12,
                    marginBottom: 14,
                    background: isOverdue
                      ? "color-mix(in srgb, var(--rp-red) 10%, transparent)"
                      : isPaid
                        ? "color-mix(in srgb, var(--rp-green) 8%, transparent)"
                        : "color-mix(in srgb, var(--rp-blue) 8%, transparent)",
                    border: `1px solid ${isOverdue ? "color-mix(in srgb, var(--rp-red) 25%, transparent)" : isPaid ? "color-mix(in srgb, var(--rp-green) 25%, transparent)" : "color-mix(in srgb, var(--rp-blue) 25%, transparent)"}`,
                  }}
                >
                  <div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--rp-muted)",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      {isPaid
                        ? "Paid through"
                        : isOverdue
                          ? "Was due"
                          : "Rent due"}
                    </p>
                    <p
                      style={{
                        margin: "2px 0 0",
                        fontSize: 14,
                        fontWeight: 800,
                        color: isOverdue ? "var(--rp-red)" : "var(--rp-text)",
                      }}
                    >
                      {new Date(ctx.dueDate).toLocaleDateString([], {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  {ctx.daysRemaining != null && !isPaid && (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "4px 10px",
                        borderRadius: 999,
                        background: isOverdue
                          ? "var(--rp-red)"
                          : ctx.daysRemaining <= 3
                            ? "#f59e0b"
                            : "var(--rp-blue)",
                        color: "#fff",
                      }}
                    >
                      {ctx.daysRemaining < 0
                        ? `${Math.abs(ctx.daysRemaining)}d overdue`
                        : ctx.daysRemaining === 0
                          ? "due today"
                          : `${ctx.daysRemaining}d left`}
                    </span>
                  )}
                  {isPaid && (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "4px 10px",
                        borderRadius: 999,
                        background: "var(--rp-green)",
                        color: "#fff",
                      }}
                    >
                      ✓ Paid
                    </span>
                  )}
                </div>
              )}

              {/* ── This month's payment tracker ── */}
              {payMode === "current" && totalRent > 0 && (
                <div className="rp-card" style={{ marginBottom: 14 }}>
                  <p className="rp-section-heading" style={{ marginBottom: 8 }}>
                    {ctx.periodLabel
                      ? periodLabel(ctx.periodLabel)
                      : "This period"}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 13,
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ color: "var(--rp-muted)" }}>Monthly rent</span>
                    <strong>{money(totalRent, ctx.currency)}</strong>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 13,
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ color: "var(--rp-muted)" }}>Paid so far</span>
                    <strong style={{ color: "var(--rp-green)" }}>
                      {money(paidAmount, ctx.currency)}
                    </strong>
                  </div>
                  {pendingAmount > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 13,
                        marginBottom: 8,
                      }}
                    >
                      <span style={{ color: "var(--rp-muted)" }}>
                        Pending (in progress)
                      </span>
                      <strong style={{ color: "var(--rp-amber)" }}>
                        {money(pendingAmount, ctx.currency)}
                      </strong>
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 13,
                      marginBottom: 10,
                      paddingTop: 8,
                      borderTop: "1px dashed var(--rp-border)",
                    }}
                  >
                    <span style={{ color: "var(--rp-muted)" }}>Still due</span>
                    <strong>
                      {money(balance, ctx.currency)}
                    </strong>
                  </div>
                  <div className="th-progress-track" style={{ height: 6, borderRadius: 99, background: "var(--rp-border)", overflow: "hidden" }}>
                    <div
                      style={{
                        height: "100%",
                        width: `${Math.min(100, Math.round((paidAmount / totalRent) * 100))}%`,
                        background: "var(--rp-green)",
                        borderRadius: 99,
                      }}
                    />
                  </div>
                  {periodReceipts.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <p
                        style={{
                          margin: "0 0 8px",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--rp-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.06em",
                        }}
                      >
                        Payments this period
                      </p>
                      {periodReceipts.map((p) => (
                        <div
                          key={p.transactionRef}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                            fontSize: 12,
                            padding: "6px 0",
                            borderBottom: "1px solid var(--rp-border)",
                          }}
                        >
                          <span style={{ color: "var(--rp-muted)" }}>
                            {fmtDate(p.paidAt ?? p.createdAt)}
                            {p.status === "Pending" ? " · pending" : ""}
                            {p.status === "Failed" ? " · failed" : ""}
                          </span>
                          <strong>{money(p.amount, p.currency || ctx.currency)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── Pay-ahead toggle (only when current is paid or no balance) ── */}
              {(isPaid || balance <= 0) &&
                ctx.totalRent != null &&
                ctx.totalRent > 0 && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                    <button
                      type="button"
                      onClick={() => setPayMode("current")}
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: 10,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        border: "1px solid var(--rp-border)",
                        background:
                          payMode === "current"
                            ? "var(--rp-blue)"
                            : "transparent",
                        color:
                          payMode === "current" ? "#fff" : "var(--rp-muted)",
                      }}
                    >
                      Current period
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMode("ahead")}
                      style={{
                        flex: 1,
                        padding: "8px 0",
                        borderRadius: 10,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        border: "1px solid var(--rp-border)",
                        background:
                          payMode === "ahead"
                            ? "var(--rp-blue)"
                            : "transparent",
                        color: payMode === "ahead" ? "#fff" : "var(--rp-muted)",
                      }}
                    >
                      Pay ahead (next period)
                    </button>
                  </div>
                )}

              {/* ── Already paid + no pay-ahead selected → show a confirmation ── */}
              {!isPaid && payMode === "current" && availableToPay <= 0 && pendingAmount > 0 ? (
                <div
                  className="rp-card"
                  style={{ textAlign: "center", padding: "28px 20px" }}
                >
                  <div style={{ fontSize: 44, marginBottom: 10 }}>⏳</div>
                  <h2
                    style={{
                      margin: "0 0 6px",
                      fontSize: 18,
                      fontWeight: 800,
                    }}
                  >
                    Payment in progress
                  </h2>
                  <p
                    style={{
                      margin: "0 0 8px",
                      fontSize: 24,
                      fontWeight: 800,
                      color: "var(--rp-amber)",
                    }}
                  >
                    {money(pendingAmount, ctx.currency)}
                  </p>
                  <p
                    style={{
                      margin: "0 0 18px",
                      fontSize: 13,
                      color: "var(--rp-muted)",
                      lineHeight: 1.5,
                    }}
                  >
                    Approve the MoMo prompt on your phone. You can’t start another
                    payment for this month until this one finishes.
                  </p>
                  <button
                    type="button"
                    className="rp-pay-btn"
                    onClick={() => {
                      rentPublicApi
                        .resolvePayContext(token)
                        .then(setCtx)
                        .catch(() => {});
                    }}
                  >
                    Refresh status
                  </button>
                </div>
              ) : isPaid && payMode === "current" ? (
                <div
                  className="rp-card"
                  style={{ textAlign: "center", padding: "28px 20px" }}
                >
                  <div style={{ fontSize: 44, marginBottom: 10 }}>✓</div>
                  <h2
                    style={{
                      margin: "0 0 6px",
                      fontSize: 18,
                      fontWeight: 800,
                      color: "var(--rp-green)",
                    }}
                  >
                    You're all caught up!
                  </h2>
                  <p
                    style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 800 }}
                  >
                    {money(ctx.totalRent ?? 0, ctx.currency)}
                  </p>
                  <p
                    style={{
                      margin: "0 0 18px",
                      fontSize: 13,
                      color: "var(--rp-muted)",
                    }}
                  >
                    {ctx.periodLabel
                      ? `${periodLabel(ctx.periodLabel)} is fully paid.`
                      : "Rent is fully paid for this period."}
                  </p>
                  {ctx.dueDate && (
                    <p
                      style={{
                        margin: "0 0 18px",
                        fontSize: 13,
                        color: "var(--rp-muted)",
                      }}
                    >
                      Next payment due:{" "}
                      <strong style={{ color: "var(--rp-text)" }}>
                        {new Date(ctx.dueDate).toLocaleDateString([], {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </strong>
                    </p>
                  )}
                  <button
                    type="button"
                    className="rp-pay-btn"
                    onClick={() => setTab("home")}
                  >
                    Back to home
                  </button>
                </div>
              ) : (
                /* ── Payment form ── */
                <div className="rp-card">
                  {payMode === "ahead" && (
                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: 10,
                        background:
                          "color-mix(in srgb, var(--rp-blue) 8%, transparent)",
                        border:
                          "1px solid color-mix(in srgb, var(--rp-blue) 20%, transparent)",
                        marginBottom: 14,
                        fontSize: 12,
                        color: "var(--rp-muted)",
                      }}
                    >
                      <strong style={{ color: "var(--rp-text)" }}>
                        Paying ahead
                      </strong>{" "}
                      — this covers your next rent period.
                      {ctx.totalRent != null && (
                        <span
                          style={{
                            display: "block",
                            marginTop: 2,
                            fontSize: 13,
                            fontWeight: 700,
                            color: "var(--rp-text)",
                          }}
                        >
                          Amount: {money(ctx.totalRent, ctx.currency)}
                        </span>
                      )}
                    </div>
                  )}

                  <form onSubmit={handlePay} noValidate>
                    <div className="rp-field">
                      <label className="rp-label" htmlFor="rp-phone">
                        Mobile money number{" "}
                        <span style={{ color: "var(--rp-red)" }}>*</span>
                      </label>
                      <input
                        id="rp-phone"
                        className="rp-input"
                        type="tel"
                        inputMode="tel"
                        placeholder="07XX XXX XXX"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        disabled={submitting}
                        autoComplete="tel"
                      />
                      <span className="rp-hint">
                        You'll receive a MoMo prompt on this number
                      </span>
                    </div>

                    {ctx.partialPaymentAllowed &&
                      availableToPay > 0 &&
                      payMode === "current" && (
                        <>
                          <div className="rp-amount-mode">
                            <button
                              type="button"
                              className={amountMode === "full" ? "active" : ""}
                              onClick={() => {
                                setAmountMode("full");
                                setPayAmount("");
                                setFormError(null);
                              }}
                              disabled={submitting}
                            >
                              Pay remaining
                            </button>
                            <button
                              type="button"
                              className={
                                amountMode === "partial" ? "active" : ""
                              }
                              onClick={() => {
                                setAmountMode("partial");
                                setFormError(null);
                              }}
                              disabled={submitting}
                            >
                              Partial payment
                            </button>
                          </div>

                          {amountMode === "partial" && (
                            <div className="rp-field">
                              <label className="rp-label" htmlFor="rp-amount">
                                Amount to pay now
                              </label>
                              <input
                                id="rp-amount"
                                className="rp-input"
                                type="number"
                                inputMode="numeric"
                                min={ctx.minPaymentAmount || 1}
                                max={availableToPay}
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                                placeholder={availableToPay.toLocaleString()}
                                disabled={submitting}
                                required
                              />
                              <div className="rp-amount-chips">
                                {[25, 50, 75].map((pct) => {
                                  const chip = Math.max(
                                    1,
                                    Math.floor((availableToPay * pct) / 100),
                                  );
                                  const active =
                                    payAmount === String(chip);
                                  return (
                                    <button
                                      key={pct}
                                      type="button"
                                      className={active ? "active" : ""}
                                      onClick={() =>
                                        setPayAmount(String(chip))
                                      }
                                      disabled={submitting}
                                    >
                                      {pct}%
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  className={
                                    payAmount === String(availableToPay)
                                      ? "active"
                                      : ""
                                  }
                                  onClick={() =>
                                    setPayAmount(String(availableToPay))
                                  }
                                  disabled={submitting}
                                >
                                  Full
                                </button>
                              </div>
                              {ctx.minPaymentAmount > 0 && (
                                <span className="rp-hint">
                                  Minimum:{" "}
                                  {money(ctx.minPaymentAmount, ctx.currency)}
                                </span>
                              )}
                              {(() => {
                                const parsed = parseInt(
                                  payAmount.replace(/,/g, ""),
                                  10,
                                );
                                if (
                                  !payAmount.trim() ||
                                  isNaN(parsed) ||
                                  parsed <= 0
                                )
                                  return null;
                                const remain = Math.max(
                                  0,
                                  availableToPay - parsed,
                                );
                                return (
                                  <p className="rp-amount-remain">
                                    {remain > 0 ? (
                                      <>
                                        Remaining after this payment:{" "}
                                        <strong>
                                          {money(remain, ctx.currency)}
                                        </strong>
                                      </>
                                    ) : (
                                      <>
                                        This settles the available balance of{" "}
                                        <strong>
                                          {money(availableToPay, ctx.currency)}
                                        </strong>
                                      </>
                                    )}
                                  </p>
                                );
                              })()}
                            </div>
                          )}
                        </>
                      )}

                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: "var(--rp-bg)",
                        marginBottom: 14,
                        fontSize: 12,
                        color: "var(--rp-muted)",
                      }}
                    >
                      Paying to{" "}
                      <strong style={{ color: "var(--rp-text)" }}>
                        {ctx.ownerName}
                      </strong>
                      {amountMode === "full" &&
                        payMode === "current" &&
                        availableToPay > 0 && (
                          <>
                            {" "}
                            · Available{" "}
                            <strong style={{ color: "var(--rp-text)" }}>
                              {money(availableToPay, ctx.currency)}
                            </strong>
                          </>
                        )}
                    </div>

                    {formError && <p className="rp-error">{formError}</p>}

                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        !phone.trim() ||
                        (payMode === "current" && availableToPay <= 0) ||
                        (amountMode === "partial" &&
                          payMode === "current" &&
                          !payAmount.trim())
                      }
                      className={`rp-pay-btn${isOverdue ? " danger" : ""}`}
                      style={{ marginTop: 0 }}
                    >
                      <CreditCard size={17} />
                      {submitting
                        ? "Starting…"
                        : payMode === "ahead"
                          ? `Pay ahead ${money(ctx.totalRent ?? 0, ctx.currency)}`
                          : `Pay ${
                              amountMode === "partial" &&
                              payAmount.trim() &&
                              ctx.partialPaymentAllowed
                                ? money(
                                    parseInt(
                                      payAmount.replace(/,/g, ""),
                                      10,
                                    ) || 0,
                                    ctx.currency,
                                  )
                                : money(availableToPay, ctx.currency)
                            }`}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}

          {payPhase === "pending" && payResult && (
            <div
              className="rp-card"
              style={{ textAlign: "center", padding: "28px 20px" }}
            >
              <div style={{ fontSize: 38, marginBottom: 14 }}>📱</div>
              <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 800 }}>
                Check your phone
              </h2>
              <p
                style={{
                  margin: "0 0 18px",
                  fontSize: 13,
                  color: "var(--rp-muted)",
                  lineHeight: 1.6,
                }}
              >
                Approve the MoMo prompt to send{" "}
                <strong style={{ color: "var(--rp-text)" }}>
                  {money(payResult.amount, payResult.currency)}
                </strong>{" "}
                to{" "}
                <strong style={{ color: "var(--rp-text)" }}>
                  {payResult.paymentDestination}
                </strong>
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                <span className="rp-pulse-dot" />
                <span style={{ fontSize: 13, color: "var(--rp-muted)" }}>
                  Waiting for confirmation…
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 10,
                  color: "#d1d5db",
                  fontFamily: "monospace",
                }}
              >
                Ref: {payResult.transactionRef}
              </p>
              <p
                style={{
                  margin: "12px 0 0",
                  fontSize: 11,
                  color: "var(--rp-muted)",
                }}
              >
                Keep this page open. It updates automatically.
              </p>
            </div>
          )}

          {payPhase === "confirmed" && payResult && (
            <div>
              {pollStatus === "Completed" ? (
                <>
                  <RentReceiptPaper
                    p={{
                      id: 0,
                      transactionRef: payResult.transactionRef,
                      amount: payResult.amount,
                      currency: payResult.currency,
                      paymentMethod: "MOMO",
                      status: "Completed",
                      paidAt: new Date().toISOString(),
                      failedAt: null,
                      failureReason: null,
                      createdAt: new Date().toISOString(),
                    }}
                    propertyName={ctx.propertyName}
                    unitNumber={unitLabel}
                    tenantName={ctx.tenantFirstName}
                    ownerName={ctx.ownerName}
                    period={payResult.periodLabel || ctx.periodLabel}
                    totalRent={ctx.totalRent}
                    paidAmount={ctx.paidAmount}
                    balance={ctx.balance}
                  />
                  <p
                    style={{
                      margin: "0 0 12px",
                      fontSize: 13,
                      color: "var(--rp-muted)",
                      textAlign: "center",
                    }}
                  >
                    {(ctx.balance ?? 0) > 0
                      ? `Partial payment received. ${money(ctx.balance ?? 0, ctx.currency)} still due.`
                      : "Your landlord has been notified."}
                  </p>
                  <button
                    type="button"
                    className="rp-pay-btn"
                    style={{ marginTop: 0 }}
                    onClick={() => {
                      setTab("home");
                      setPayPhase("form");
                      setPayResult(null);
                      setPayMode("current");
                      setAmountMode("full");
                      setPayAmount("");
                    }}
                  >
                    Back to home
                  </button>
                  {(ctx.balance ?? 0) > 0 && (
                    <button
                      type="button"
                      className="rp-pay-btn"
                      style={{
                        marginTop: 10,
                        background: "transparent",
                        color: "var(--rp-blue)",
                        border: "1.5px solid var(--rp-blue)",
                      }}
                      onClick={() => {
                        setPayPhase("form");
                        setPayResult(null);
                        setPayMode("current");
                        setAmountMode("partial");
                        setPayAmount("");
                      }}
                    >
                      Pay remaining {money(ctx.balance ?? 0, ctx.currency)}
                    </button>
                  )}
                </>
              ) : (
                <div
                  className="rp-card"
                  style={{ textAlign: "center", padding: "28px 20px" }}
                >
                  <div className="rp-confirm-icon fail">✗</div>
                  <h2
                    style={{
                      margin: "0 0 6px",
                      fontSize: 20,
                      fontWeight: 800,
                      color: "var(--rp-red)",
                    }}
                  >
                    Payment failed
                  </h2>
                  <p
                    style={{
                      margin: "0 0 16px",
                      fontSize: 13,
                      color: "var(--rp-muted)",
                      lineHeight: 1.6,
                    }}
                  >
                    The payment did not go through. Please try again.
                  </p>
                  <button
                    type="button"
                    className="rp-pay-btn danger"
                    onClick={() => {
                      setPayPhase("form");
                      setPayResult(null);
                      setFormError(null);
                      setPayMode("current");
                    }}
                  >
                    Try again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "receipts" && (
        <div className="rp-section">
          {(() => {
            const selected =
              receipts.find((p) => p.transactionRef === selectedReceiptRef) ??
              null;
            if (selected) {
              return (
                <>
                  <button
                    type="button"
                    className="rp-receipt-back"
                    onClick={() => setSelectedReceiptRef(null)}
                  >
                    <ArrowLeft size={16} /> All receipts
                  </button>
                  <RentReceiptPaper
                    p={selected}
                    propertyName={ctx.propertyName}
                    unitNumber={unitLabel}
                    tenantName={ctx.tenantFirstName}
                    ownerName={ctx.ownerName}
                    period={ctx.periodLabel}
                    totalRent={ctx.totalRent}
                    paidAmount={ctx.paidAmount}
                    balance={ctx.balance}
                  />
                </>
              );
            }
            return (
              <>
                <h2
                  style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 800 }}
                >
                  Receipts
                </h2>
                {receipts.length === 0 ? (
                  <div className="rp-empty">
                    <Receipt
                      size={36}
                      style={{
                        opacity: 0.2,
                        display: "block",
                        margin: "0 auto 12px",
                      }}
                    />
                    <p>No payment history yet.</p>
                  </div>
                ) : (
                  <div className="rp-receipts-list">
                    {receipts.map((p) => (
                      <ReceiptCard
                        key={p.transactionRef}
                        p={p}
                        propertyName={ctx.propertyName}
                        onOpen={() => setSelectedReceiptRef(p.transactionRef)}
                      />
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {tab === "maintenance" && (
        <div className="rp-section">
          <h2 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 800 }}>
            Maintenance
          </h2>

          {/* Request form */}
          <div className="rp-card">
            <p className="rp-section-heading">New request</p>
            {maintSuccess && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background:
                    "color-mix(in srgb, var(--rp-green) 12%, transparent)",
                  border:
                    "1px solid color-mix(in srgb, var(--rp-green) 30%, transparent)",
                  color: "var(--rp-green)",
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                }}
              >
                Request submitted — your landlord has been notified.
              </div>
            )}
            {maintError && <p className="rp-error">{maintError}</p>}
            <form onSubmit={handleMaintSubmit}>
              <div className="rp-field">
                <label className="rp-label" htmlFor="maint-title">
                  Issue <span style={{ color: "var(--rp-red)" }}>*</span>
                </label>
                <input
                  id="maint-title"
                  className="rp-input"
                  type="text"
                  placeholder="e.g. Leaking tap, Broken window…"
                  value={maintTitle}
                  onChange={(e) => setMaintTitle(e.target.value)}
                  disabled={maintSubmitting}
                  required
                />
              </div>
              <div className="rp-field">
                <label className="rp-label" htmlFor="maint-desc">
                  Details
                </label>
                <textarea
                  id="maint-desc"
                  className="rp-textarea"
                  placeholder="Describe the problem…"
                  value={maintDesc}
                  onChange={(e) => setMaintDesc(e.target.value)}
                  disabled={maintSubmitting}
                />
              </div>
              <button
                type="submit"
                disabled={maintSubmitting || !maintTitle.trim()}
                className="rp-pay-btn"
                style={{ marginTop: 0 }}
              >
                <Wrench size={16} />
                {maintSubmitting ? "Submitting…" : "Submit request"}
              </button>
            </form>
          </div>

          {/* Past requests */}
          {maintRequests.length > 0 && (
            <div className="rp-card">
              <p className="rp-section-heading">Your requests</p>
              {maintRequests.map((r) => {
                const dotCls =
                  r.status === "RESOLVED"
                    ? "resolved"
                    : r.status === "IN_PROGRESS"
                      ? "open"
                      : "submitted";
                return (
                  <div key={r.id} className="rp-maint-row">
                    <span className={`rp-maint-dot ${dotCls}`} />
                    <div className="rp-maint-body">
                      <p className="rp-maint-title">{r.title}</p>
                      {r.description && (
                        <p className="rp-maint-desc">{r.description}</p>
                      )}
                      <p
                        className="rp-maint-desc"
                        style={{ fontSize: 10, marginTop: 2 }}
                      >
                        {r.status === "OPEN"
                          ? "Open"
                          : r.status === "IN_PROGRESS"
                            ? "In progress"
                            : r.status === "RESOLVED"
                              ? "Resolved"
                              : r.status}
                      </p>
                    </div>
                    <span className="rp-maint-date">
                      {fmtDate(r.submittedAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Receipt helpers ───────────────────────────────────────────────────────────

function receiptStamp(
  p: PaymentSummary,
  totalRent: number | null | undefined,
  balance: number | null | undefined,
): { label: string; cls: string } {
  if (p.status === "Failed") return { label: "FAILED", cls: "failed" };
  if (p.status !== "Completed") return { label: "PENDING", cls: "pending" };
  if (balance != null && balance <= 0) return { label: "SETTLED", cls: "settled" };
  if (totalRent != null && totalRent > 0 && p.amount < totalRent) {
    return { label: "PARTIAL", cls: "partial" };
  }
  return { label: "PAID", cls: "paid" };
}

function ReceiptCard({
  p,
  propertyName,
  onOpen,
}: {
  p: PaymentSummary;
  propertyName: string;
  onOpen: () => void;
}) {
  const ok = p.status === "Completed";
  const fail = p.status === "Failed";
  const cls = ok ? "ok" : fail ? "fail" : "pending";
  const date = p.paidAt ?? p.createdAt;
  return (
    <button type="button" className="rp-receipt-card" onClick={onOpen}>
      <div className="rp-receipt-card-top">
        <div className="rp-receipt-card-brand">
          <img src="/koddlylogo3.png" alt="" />
          <div>
            <strong>{propertyName}</strong>
            <span>{fmtDate(date)}</span>
          </div>
        </div>
        <strong className={`rp-receipt-card-total ${cls}`}>
          {money(p.amount, p.currency)}
        </strong>
      </div>
      <div className="rp-receipt-card-meta">
        <span>
          {p.paymentMethod || "MoMo"}
          {ok ? " · Paid" : fail ? " · Failed" : " · Pending"}
        </span>
        <span>···{p.transactionRef.slice(-6)}</span>
      </div>
    </button>
  );
}

function RentReceiptPaper({
  p,
  propertyName,
  unitNumber,
  tenantName,
  ownerName,
  period,
  totalRent,
  paidAmount,
  balance,
}: {
  p: PaymentSummary;
  propertyName: string;
  unitNumber?: string | null;
  tenantName?: string | null;
  ownerName?: string | null;
  period?: string | null;
  totalRent?: number | null;
  paidAmount?: number | null;
  balance?: number | null;
}) {
  const stamp = receiptStamp(p, totalRent, balance);
  const date = p.paidAt ?? p.createdAt;
  const periodText = periodLabel(period ?? null) || period || "—";
  return (
    <div className="rp-receipt-paper">
      <div className={`rp-receipt-stamp ${stamp.cls}`} aria-hidden="true">
        {stamp.label}
      </div>
      <div className="rp-receipt-paper-head">
        <img
          src="/koddlylogo3.png"
          alt=""
          className="rp-receipt-paper-logo"
        />
        <div>
          <p className="rp-receipt-paper-label">Rent receipt</p>
          <h3>{propertyName}</h3>
          <p>{fmtDate(date)}</p>
        </div>
      </div>

      <div className="rp-receipt-paper-meta">
        <div>
          <span>Reference</span>
          <strong>{p.transactionRef}</strong>
        </div>
        {tenantName ? (
          <div>
            <span>Tenant</span>
            <strong>{tenantName}</strong>
          </div>
        ) : null}
        {unitNumber ? (
          <div>
            <span>Unit</span>
            <strong>{unitNumber}</strong>
          </div>
        ) : null}
        {ownerName ? (
          <div>
            <span>Paid to</span>
            <strong>{ownerName}</strong>
          </div>
        ) : null}
        <div>
          <span>Period</span>
          <strong>{periodText}</strong>
        </div>
        <div>
          <span>Method</span>
          <strong>{p.paymentMethod || "Mobile Money"}</strong>
        </div>
      </div>

      <div className="rp-receipt-lines">
        <div className="rp-receipt-lines-head">
          <span>Description</span>
          <span>Amount</span>
        </div>
        <div className="rp-receipt-line">
          <span>
            Rent payment
            {periodText !== "—" ? ` · ${periodText}` : ""}
          </span>
          <strong>{money(p.amount, p.currency)}</strong>
        </div>
      </div>

      <div className="rp-receipt-totals">
        {totalRent != null && totalRent > 0 ? (
          <div>
            <span>Period rent</span>
            <strong>{money(totalRent, p.currency)}</strong>
          </div>
        ) : null}
        {paidAmount != null && paidAmount > 0 ? (
          <div>
            <span>Paid to date</span>
            <strong>{money(paidAmount, p.currency)}</strong>
          </div>
        ) : null}
        {balance != null && balance > 0 ? (
          <div>
            <span>Balance due</span>
            <strong>{money(balance, p.currency)}</strong>
          </div>
        ) : null}
        <div className="rp-receipt-grand">
          <span>This payment</span>
          <strong>{money(p.amount, p.currency)}</strong>
        </div>
      </div>

      <p className="rp-receipt-footnote">REF · {p.transactionRef}</p>
    </div>
  );
}
