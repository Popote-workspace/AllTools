import { useState, type ReactNode } from "react";
import { Button, Card, CopyButton, Field, Notice, ResultRow, Select, TextInput } from "@/components/kit";
import { ToolPage } from "@/components/ToolPage";
import { getTool, type ToolSlug } from "@/data/tools";
import {
  calculateBreakEven,
  calculateCommission,
  calculateHourlyRate,
  calculateInventoryReorder,
  calculateMarkup,
  calculateMeetingCost,
  calculateProfitMetrics,
  calculateProratedSalary,
  markupFromSellingPrice,
  priceForTargetMargin,
  type CommissionInput,
} from "@/lib/business-calculations";
import { downloadCsvFile } from "@/lib/csv";
import { formatNumber, parseNumber } from "@/lib/format";

type CalculatorKind =
  | "profit-margin"
  | "markup"
  | "break-even"
  | "hourly-rate"
  | "commission"
  | "inventory-reorder"
  | "salary-prorater"
  | "meeting-cost";

type SaleEntry = { id: string; amount: string };

type CalculatorValues = {
  [key: string]: string | undefined;
  mode?: string;
  cost?: string;
  selling?: string;
  margin?: string;
  markup?: string;
  quantity?: string;
  currency?: string;
  fixed?: string;
  variable?: string;
  target?: string;
  income?: string;
  period?: string;
  hours?: string;
  weeks?: string;
  billable?: string;
  expenses?: string;
  tax?: string;
  buffer?: string;
  hoursPerDay?: string;
  rate?: string;
  threshold?: string;
  below?: string;
  above?: string;
  current?: string;
  daily?: string;
  lead?: string;
  safety?: string;
  salary?: string;
  month?: string;
  start?: string;
  end?: string;
  method?: string;
  leave?: string;
  deductions?: string;
  participants?: string;
  duration?: string;
  frequency?: string;
};

const CONFIG: Record<CalculatorKind, { slug: ToolSlug; related: ToolSlug[]; explanation: string }> = {
  "profit-margin": {
    slug: "profit-margin-calculator",
    related: ["markup-calculator", "break-even-calculator", "business-expense-tracker"],
    explanation: "Profit margin divides gross profit by selling revenue. Markup divides gross profit by cost, so the two percentages are not interchangeable.",
  },
  markup: {
    slug: "markup-calculator",
    related: ["profit-margin-calculator", "break-even-calculator", "invoice-generator"],
    explanation: "Markup is the amount added to cost divided by cost. Profit margin is that same profit divided by the final selling price.",
  },
  "break-even": {
    slug: "break-even-calculator",
    related: ["profit-margin-calculator", "markup-calculator", "meeting-cost-calculator"],
    explanation: "Contribution per unit is selling price minus variable cost. Fixed costs are divided by contribution, and the result is rounded up to a whole unit.",
  },
  "hourly-rate": {
    slug: "hourly-rate-calculator",
    related: ["salary-prorater", "profit-margin-calculator", "business-expense-tracker"],
    explanation: "The estimate adds annual expenses to your income target, adjusts for the tax allowance and profit buffer, then divides by the billable hours you expect to work.",
  },
  commission: {
    slug: "commission-calculator",
    related: ["profit-margin-calculator", "markup-calculator", "business-expense-tracker"],
    explanation: "Percentage mode applies one rate to total sales; fixed mode pays the same amount per recorded sale; tiered mode applies the selected rate to the full sales total once the threshold is reached.",
  },
  "inventory-reorder": {
    slug: "inventory-reorder-calculator",
    related: ["delivery-note-generator", "break-even-calculator", "business-expense-tracker"],
    explanation: "Reorder point is average daily usage multiplied by supplier lead time, plus safety stock. It is an estimate, not a guarantee of future demand or delivery.",
  },
  "salary-prorater": {
    slug: "salary-prorater",
    related: ["hourly-rate-calculator", "meeting-cost-calculator", "business-expense-tracker"],
    explanation: "The monthly salary is multiplied by eligible employed days divided by the selected month’s calendar days or Monday-to-Friday days. Public holidays are not excluded.",
  },
  "meeting-cost": {
    slug: "meeting-cost-calculator",
    related: ["hourly-rate-calculator", "break-even-calculator", "business-expense-tracker"],
    explanation: "Participant time is estimated as participant count times their average hourly rate times meeting duration, then additional expenses are added.",
  },
};

const DEFAULTS: Record<CalculatorKind, CalculatorValues> = {
  "profit-margin": { mode: "selling", cost: "", selling: "", margin: "", quantity: "1", currency: "USD" },
  markup: { mode: "markup", cost: "", markup: "", selling: "", quantity: "1", currency: "USD" },
  "break-even": { fixed: "", variable: "", selling: "", target: "", currency: "USD" },
  "hourly-rate": { income: "", period: "annual", hours: "40", weeks: "48", billable: "60", expenses: "0", tax: "0", buffer: "0", hoursPerDay: "8", currency: "USD" },
  commission: { mode: "percentage", rate: "5", fixed: "", threshold: "", below: "", above: "", currency: "USD" },
  "inventory-reorder": { current: "", daily: "", lead: "", safety: "", target: "", currency: "units" },
  "salary-prorater": { salary: "", month: "", start: "", end: "", method: "calendar", leave: "0", deductions: "0", currency: "USD" },
  "meeting-cost": { participants: "", rate: "", duration: "", expenses: "0", frequency: "1", weeks: "48", currency: "USD" },
};

const FAQS = [
  {
    q: "Are results saved or sent anywhere?",
    a: "No. The calculations run locally in your browser and are not sent to AllTools or an external service.",
  },
  {
    q: "Can I use a different currency?",
    a: "Yes. Enter a currency code or label. The label changes how results are displayed, not the underlying calculation or exchange value.",
  },
  {
    q: "Are these results financial or payroll advice?",
    a: "No. They are estimates based on the assumptions shown. Verify commercial, payroll, tax and legal requirements with a qualified local adviser.",
  },
];

function amountField(
  id: string,
  label: string,
  value: string,
  onChange: (value: string) => void,
  options: { step?: string; min?: string; hint?: string } = {},
) {
  return (
    <Field label={label} htmlFor={id} hint={options.hint}>
      <TextInput
        id={id}
        type="number"
        inputMode="decimal"
        min={options.min ?? "0"}
        step={options.step ?? "any"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function money(value: number, currency: string): string {
  const formatted = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(value);
  return currency ? `${currency} ${formatted}` : formatted;
}

function percent(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value, 2)}%`;
}

function newSale(): SaleEntry {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `sale-${Date.now()}`;
  return { id, amount: "" };
}

export function BusinessCalculatorTool({ kind }: { kind: CalculatorKind }) {
  const config = CONFIG[kind];
  const tool = getTool(config.slug);
  const [values, setValues] = useState<CalculatorValues>(() => ({ ...DEFAULTS[kind] }));
  const [sales, setSales] = useState<SaleEntry[]>([{ id: "sale-1", amount: "" }]);
  const currency = values.currency?.trim() || "Currency";
  const get = (key: string) => parseNumber(values[key] ?? "");
  const set = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const count = (key: string, fallback = 0) => get(key) ?? fallback;

  let rows: { label: string; value: string; emphasis?: boolean }[] = [];
  let ready = false;
  let extra: ReactNode = null;
  let summary = "";

  if (kind === "profit-margin") {
    const cost = get("cost");
    const quantity = get("quantity");
    const targetMode = values.mode === "target";
    const targetPrice = targetMode && cost !== null ? priceForTargetMargin(cost, count("margin", Number.NaN)) : null;
    const sellingPrice = targetMode ? targetPrice : get("selling");
    const result = cost !== null && sellingPrice !== null && quantity !== null
      ? calculateProfitMetrics(cost, sellingPrice, quantity)
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        ...(targetMode ? [{ label: "Selling price for target margin", value: money(sellingPrice ?? 0, currency), emphasis: true }] : []),
        { label: "Revenue", value: money(result.revenue, currency) },
        { label: "Total cost", value: money(result.totalCost, currency) },
        { label: "Gross profit", value: money(result.grossProfit, currency), emphasis: true },
        { label: "Profit per unit", value: money(result.profitPerUnit, currency) },
        { label: "Profit margin", value: percent(result.marginPercent) },
        { label: "Markup on cost", value: percent(result.markupPercent) },
      ];
      summary = `Revenue ${money(result.revenue, currency)}, total cost ${money(result.totalCost, currency)}, gross profit ${money(result.grossProfit, currency)}, margin ${percent(result.marginPercent)}, markup ${percent(result.markupPercent)}.`;
    }
  } else if (kind === "markup") {
    const cost = get("cost");
    const quantity = get("quantity");
    const result = values.mode === "reverse"
      ? cost !== null && get("selling") !== null ? markupFromSellingPrice(cost, get("selling") ?? 0) : null
      : cost !== null && get("markup") !== null ? calculateMarkup(cost, get("markup") ?? 0) : null;
    const totals = result && quantity !== null
      ? calculateProfitMetrics(cost ?? 0, result.sellingPrice, quantity)
      : null;
    ready = result !== null && totals !== null;
    if (result && totals) {
      rows = [
        { label: "Selling price per unit", value: money(result.sellingPrice, currency), emphasis: true },
        { label: "Markup amount per unit", value: money(result.markupAmount, currency) },
        { label: "Profit margin", value: percent(result.profitMarginPercent) },
        { label: "Total gross profit", value: money(totals.grossProfit, currency) },
      ];
      summary = `Selling price ${money(result.sellingPrice, currency)}, markup ${money(result.markupAmount, currency)}, profit margin ${percent(result.profitMarginPercent)}.`;
    }
  } else if (kind === "break-even") {
    const fixed = get("fixed");
    const variable = get("variable");
    const selling = get("selling");
    const targetValue = values.target?.trim() ? get("target") : undefined;
    const target = targetValue === null ? Number.NaN : targetValue;
    const result = fixed !== null && variable !== null && selling !== null
      ? calculateBreakEven(fixed, variable, selling, target)
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        { label: "Contribution per unit", value: money(result.contributionPerUnit, currency) },
        { label: "Break-even units", value: formatNumber(result.breakEvenUnits, 0), emphasis: true },
        { label: "Break-even revenue", value: money(result.breakEvenRevenue, currency) },
        ...(result.targetProfitUnits !== null ? [{ label: "Units for target profit", value: formatNumber(result.targetProfitUnits, 0) }] : []),
      ];
      summary = `Break-even at ${result.breakEvenUnits} units and ${money(result.breakEvenRevenue, currency)}${result.targetProfitUnits === null ? "." : `; ${result.targetProfitUnits} units for the target profit.`}`;
      extra = result.targetProfitUnits !== null ? (
        <div className="mt-3 space-y-1">
          <label htmlFor="break-even-progress" className="text-xs text-muted-foreground">Break-even units compared with target-profit units</label>
          <progress id="break-even-progress" className="h-3 w-full accent-primary" value={result.breakEvenUnits} max={Math.max(result.targetProfitUnits, 1)} />
        </div>
      ) : null;
    }
  } else if (kind === "hourly-rate") {
    const income = get("income");
    const result = income !== null
      ? calculateHourlyRate({
          desiredIncome: income,
          incomePeriod: values.period === "monthly" ? "monthly" : "annual",
          hoursPerWeek: count("hours", Number.NaN),
          weeksPerYear: count("weeks", Number.NaN),
          billablePercent: count("billable", Number.NaN),
          annualExpenses: count("expenses", Number.NaN),
          taxPercent: count("tax", Number.NaN),
          profitBufferPercent: count("buffer", Number.NaN),
          hoursPerDay: count("hoursPerDay", Number.NaN),
        })
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        { label: "Recommended hourly rate", value: money(result.hourlyRate, currency), emphasis: true },
        { label: "Daily equivalent", value: money(result.dailyRate, currency) },
        { label: "Monthly billing equivalent", value: money(result.monthlyEquivalent, currency) },
        { label: "Annual revenue target", value: money(result.annualRevenueTarget, currency) },
        { label: "Billable hours per year", value: formatNumber(result.billableHoursPerYear, 1) },
      ];
      summary = `Recommended hourly rate ${money(result.hourlyRate, currency)}, daily equivalent ${money(result.dailyRate, currency)}, monthly billing equivalent ${money(result.monthlyEquivalent, currency)}.`;
    }
  } else if (kind === "commission") {
    const salesValues = sales.map((item) => parseNumber(item.amount));
    const input: CommissionInput | null = salesValues.every((sale) => sale !== null && sale >= 0)
      ? values.mode === "fixed"
        ? get("fixed") === null ? null : { sales: salesValues as number[], mode: "fixed", fixedPerSale: get("fixed") ?? 0 }
        : values.mode === "tiered"
          ? [get("threshold"), get("below"), get("above")].every((value) => value !== null)
            ? { sales: salesValues as number[], mode: "tiered", threshold: get("threshold") ?? 0, rateBelow: get("below") ?? 0, rateAtOrAbove: get("above") ?? 0 }
            : null
          : get("rate") === null ? null : { sales: salesValues as number[], mode: "percentage", percentage: get("rate") ?? 0 }
      : null;
    const result = input ? calculateCommission(input) : null;
    ready = result !== null && sales.length > 0;
    if (result) {
      rows = [
        { label: "Total sales", value: money(result.totalSales, currency) },
        { label: "Total commission", value: money(result.commission, currency), emphasis: true },
        { label: "Effective rate", value: percent(result.effectiveRatePercent) },
        { label: "Sales entries", value: formatNumber(result.saleCount, 0) },
      ];
      summary = `Sales ${money(result.totalSales, currency)}, commission ${money(result.commission, currency)}, effective rate ${percent(result.effectiveRatePercent)}.`;
      extra = (
        <div className="mt-3">
          <Button variant="secondary" onClick={() => downloadCsvFile("commission-summary.csv", [
            ["Sale", "Amount"],
            ...sales.map((sale, index) => [`Sale ${index + 1}`, parseNumber(sale.amount) ?? 0]),
            ["Total sales", result.totalSales],
            ["Total commission", result.commission],
            ["Effective rate (%)", result.effectiveRatePercent],
          ])}>Export CSV summary</Button>
        </div>
      );
    }
  } else if (kind === "inventory-reorder") {
    const current = get("current");
    const daily = get("daily");
    const lead = get("lead");
    const safety = get("safety");
    const target = values.target?.trim() ? get("target") : undefined;
    const result = current !== null && daily !== null && lead !== null && safety !== null
      ? calculateInventoryReorder(current, daily, lead, safety, target)
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        { label: "Reorder point", value: `${formatNumber(result.reorderPoint, 2)} units`, emphasis: true },
        { label: "Estimated stock remaining", value: result.daysRemaining === null ? "No usage entered" : `${formatNumber(result.daysRemaining, 2)} days` },
        { label: "Suggested reorder quantity", value: `${formatNumber(result.recommendedQuantity, 2)} units` },
      ];
      summary = `Reorder point ${formatNumber(result.reorderPoint, 2)} units, suggested order ${formatNumber(result.recommendedQuantity, 2)} units${result.daysRemaining === null ? "" : `, estimated ${formatNumber(result.daysRemaining, 2)} days remaining`}.`;
    }
  } else if (kind === "salary-prorater") {
    const salary = get("salary");
    const result = salary !== null && values.month && values.start && values.end
      ? calculateProratedSalary({
          monthlySalary: salary,
          periodMonth: values.month,
          employmentStart: values.start,
          employmentEnd: values.end,
          method: values.method === "weekdays" ? "weekdays" : "calendar",
          unpaidLeaveDays: count("leave", Number.NaN),
          deductionPercent: count("deductions", Number.NaN),
        })
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        { label: "Days in selected pay period", value: formatNumber(result.periodDays, 0) },
        { label: "Eligible employed days", value: formatNumber(result.employedDays, 0) },
        { label: "Days after unpaid leave", value: formatNumber(result.paidDays, 0) },
        { label: "Prorated gross salary", value: money(result.grossPay, currency) },
        { label: "Configured deductions", value: money(result.deductions, currency) },
        { label: "Estimated take-home", value: money(result.netPay, currency), emphasis: true },
      ];
      summary = `Prorated gross ${money(result.grossPay, currency)}, deductions ${money(result.deductions, currency)}, estimated take-home ${money(result.netPay, currency)}.`;
    }
  } else {
    const participants = get("participants");
    const result = participants !== null && get("rate") !== null && get("duration") !== null
      ? calculateMeetingCost({
          participants,
          hourlyRatePerParticipant: get("rate") ?? 0,
          durationHours: get("duration") ?? 0,
          additionalExpenses: count("expenses", Number.NaN),
          meetingsPerWeek: count("frequency", Number.NaN),
          workingWeeksPerYear: count("weeks", Number.NaN),
        })
      : null;
    ready = result !== null;
    if (result) {
      rows = [
        { label: "Estimated cost per meeting", value: money(result.costPerMeeting, currency), emphasis: true },
        { label: "Cost per participant", value: money(result.costPerParticipant, currency) },
        { label: "Estimated annual cost", value: money(result.annualCost, currency) },
      ];
      summary = `Estimated meeting cost ${money(result.costPerMeeting, currency)}, ${money(result.costPerParticipant, currency)} per participant, annual estimate ${money(result.annualCost, currency)}.`;
    }
  }

  function reset() {
    setValues({ ...DEFAULTS[kind] });
    setSales([{ id: "sale-1", amount: "" }]);
  }

  let inputs: ReactNode;
  if (kind === "profit-margin") {
    inputs = <>
      <Field label="Calculate" htmlFor="profit-mode"><Select id="profit-mode" value={values.mode} onChange={(event) => set("mode", event.target.value)}><option value="selling">From cost and selling price</option><option value="target">Selling price for target margin</option></Select></Field>
      {amountField("profit-cost", "Cost per unit", values.cost ?? "", (value) => set("cost", value))}
      {values.mode === "target" ? amountField("profit-target", "Target profit margin (%)", values.margin ?? "", (value) => set("margin", value), { step: "0.01", hint: "Must be below 100%." }) : amountField("profit-selling", "Selling price per unit", values.selling ?? "", (value) => set("selling", value))}
      {amountField("profit-quantity", "Quantity", values.quantity ?? "1", (value) => set("quantity", value), { step: "any", min: "0.0001" })}
    </>;
  } else if (kind === "markup") {
    inputs = <>
      <Field label="Calculate" htmlFor="markup-mode"><Select id="markup-mode" value={values.mode} onChange={(event) => set("mode", event.target.value)}><option value="markup">Selling price from markup</option><option value="reverse">Markup from selling price</option></Select></Field>
      {amountField("markup-cost", "Product cost", values.cost ?? "", (value) => set("cost", value))}
      {values.mode === "reverse" ? amountField("markup-selling", "Desired selling price", values.selling ?? "", (value) => set("selling", value)) : amountField("markup-percent", "Markup (%)", values.markup ?? "", (value) => set("markup", value), { step: "0.01" })}
      {amountField("markup-quantity", "Quantity (optional)", values.quantity ?? "1", (value) => set("quantity", value), { step: "any", min: "0.0001" })}
    </>;
  } else if (kind === "break-even") {
    inputs = <>
      {amountField("break-fixed", "Total fixed costs", values.fixed ?? "", (value) => set("fixed", value), { step: "0.01" })}
      {amountField("break-variable", "Variable cost per unit", values.variable ?? "", (value) => set("variable", value), { step: "0.01" })}
      {amountField("break-selling", "Selling price per unit", values.selling ?? "", (value) => set("selling", value), { step: "0.01" })}
      {amountField("break-target", "Target profit (optional)", values.target ?? "", (value) => set("target", value), { step: "0.01" })}
    </>;
  } else if (kind === "hourly-rate") {
    inputs = <>
      {amountField("hourly-income", "Desired income", values.income ?? "", (value) => set("income", value), { step: "0.01" })}
      <Field label="Income period" htmlFor="hourly-period"><Select id="hourly-period" value={values.period} onChange={(event) => set("period", event.target.value)}><option value="annual">Annual</option><option value="monthly">Monthly</option></Select></Field>
      {amountField("hourly-hours", "Working hours per week", values.hours ?? "40", (value) => set("hours", value), { step: "0.25" })}
      {amountField("hourly-weeks", "Working weeks per year", values.weeks ?? "48", (value) => set("weeks", value), { step: "1", hint: "Use a value no higher than 52." })}
      {amountField("hourly-billable", "Billable hours (% of working time)", values.billable ?? "60", (value) => set("billable", value), { step: "0.1", hint: "Enter a percentage from 0 to 100." })}
      {amountField("hourly-expenses", "Annual business expenses", values.expenses ?? "0", (value) => set("expenses", value), { step: "0.01" })}
      {amountField("hourly-tax", "Tax allowance (%)", values.tax ?? "0", (value) => set("tax", value), { step: "0.1", hint: "Planning allowance only; must be below 100%." })}
      {amountField("hourly-buffer", "Profit buffer (%)", values.buffer ?? "0", (value) => set("buffer", value), { step: "0.1" })}
      {amountField("hourly-day", "Hours in your working day", values.hoursPerDay ?? "8", (value) => set("hoursPerDay", value), { step: "0.25", hint: "Must be 24 hours or less." })}
    </>;
  } else if (kind === "commission") {
    inputs = <>
      <Field label="Commission type" htmlFor="commission-mode"><Select id="commission-mode" value={values.mode} onChange={(event) => set("mode", event.target.value)}><option value="percentage">Percentage</option><option value="fixed">Fixed amount per sale</option><option value="tiered">Tiered by total sales</option></Select></Field>
      {values.mode === "fixed" ? amountField("commission-fixed", "Fixed commission per sale", values.fixed ?? "", (value) => set("fixed", value), { step: "0.01" }) : null}
      {values.mode === "percentage" ? amountField("commission-rate", "Commission rate (%)", values.rate ?? "5", (value) => set("rate", value), { step: "0.01" }) : null}
      {values.mode === "tiered" ? <>
        {amountField("commission-threshold", "Sales threshold", values.threshold ?? "", (value) => set("threshold", value), { step: "0.01" })}
        {amountField("commission-below", "Rate below threshold (%)", values.below ?? "", (value) => set("below", value), { step: "0.01" })}
        {amountField("commission-above", "Rate at or above threshold (%)", values.above ?? "", (value) => set("above", value), { step: "0.01" })}
        <p className="text-xs text-muted-foreground sm:col-span-2">When the threshold is reached, the higher rate applies to the full sales total.</p>
      </> : null}
      <div className="space-y-3 sm:col-span-2">
        <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Sales entries</h3><Button variant="secondary" onClick={() => setSales((current) => [...current, newSale()])}>Add sale</Button></div>
        {sales.map((sale, index) => <div key={sale.id} className="flex items-end gap-2"><div className="flex-1">{amountField(`sale-${sale.id}`, `Sale ${index + 1}`, sale.amount, (value) => setSales((current) => current.map((item) => item.id === sale.id ? { ...item, amount: value } : item)), { step: "0.01" })}</div><Button variant="ghost" onClick={() => setSales((current) => current.filter((item) => item.id !== sale.id))} aria-label={`Remove sale ${index + 1}`}>Remove</Button></div>)}
      </div>
    </>;
  } else if (kind === "inventory-reorder") {
    inputs = <>
      {amountField("stock-current", "Current stock", values.current ?? "", (value) => set("current", value), { step: "any" })}
      {amountField("stock-daily", "Average daily sales or usage", values.daily ?? "", (value) => set("daily", value), { step: "any" })}
      {amountField("stock-lead", "Supplier lead time (days)", values.lead ?? "", (value) => set("lead", value), { step: "any" })}
      {amountField("stock-safety", "Safety stock", values.safety ?? "", (value) => set("safety", value), { step: "any" })}
      {amountField("stock-target", "Target stock level (optional)", values.target ?? "", (value) => set("target", value), { step: "any" })}
    </>;
  } else if (kind === "salary-prorater") {
    inputs = <>
      {amountField("salary-monthly", "Monthly salary", values.salary ?? "", (value) => set("salary", value), { step: "0.01" })}
      <Field label="Pay period month" htmlFor="salary-period"><TextInput id="salary-period" type="month" value={values.month} onChange={(event) => set("month", event.target.value)} /></Field>
      <Field label="Employment start date" htmlFor="salary-start"><TextInput id="salary-start" type="date" value={values.start} onChange={(event) => set("start", event.target.value)} /></Field>
      <Field label="Employment end date" htmlFor="salary-end"><TextInput id="salary-end" type="date" value={values.end} onChange={(event) => set("end", event.target.value)} /></Field>
      <Field label="Proration method" htmlFor="salary-method"><Select id="salary-method" value={values.method} onChange={(event) => set("method", event.target.value)}><option value="calendar">Calendar days</option><option value="weekdays">Monday–Friday working days</option></Select></Field>
      {amountField("salary-leave", "Unpaid leave days", values.leave ?? "0", (value) => set("leave", value), { step: "1" })}
      {amountField("salary-deductions", "Optional deductions (%)", values.deductions ?? "0", (value) => set("deductions", value), { step: "0.01", hint: "Configured by you; no country tax rules are assumed." })}
    </>;
  } else {
    inputs = <>
      {amountField("meeting-participants", "Number of participants", values.participants ?? "", (value) => set("participants", value), { step: "1", min: "1" })}
      {amountField("meeting-rate", "Average hourly rate per person", values.rate ?? "", (value) => set("rate", value), { step: "0.01" })}
      {amountField("meeting-duration", "Meeting duration (hours)", values.duration ?? "", (value) => set("duration", value), { step: "0.25" })}
      {amountField("meeting-expenses", "Additional expenses per meeting", values.expenses ?? "0", (value) => set("expenses", value), { step: "0.01" })}
      {amountField("meeting-frequency", "Meetings per week", values.frequency ?? "1", (value) => set("frequency", value), { step: "0.25" })}
      {amountField("meeting-weeks", "Working weeks per year", values.weeks ?? "48", (value) => set("weeks", value), { step: "1", hint: "Use a value no higher than 52." })}
    </>;
  }

  return (
    <ToolPage
      tool={tool}
      intro={`${tool.description} Enter your own assumptions and currency label; your figures stay in this browser.`}
      howItWorks={<><p>{config.explanation}</p><p>Change an input to recalculate immediately. Results are rounded for display and are planning estimates, not professional or tax advice.</p></>}
      example={<p>Enter your own figures to see a transparent breakdown. No exchange rate, tax law or third-party data is assumed unless you enter it.</p>}
      tips={[
        "Check that every amount uses the same currency and time period.",
        "Review your inputs before making a pricing, payroll or purchasing decision.",
        "Use the notes on the page to understand rounding and assumptions for this calculation.",
      ]}
      faqs={FAQS}
      related={config.related}
      disclaimer="Planning estimate only. Local tax, contract, payroll, inventory and accounting rules may differ; verify decisions with a qualified adviser."
    >
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Enter your figures</h2>
          <p className="mt-1 text-sm text-muted-foreground">Results update here as you type. All calculations run on this device.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {inputs}
          {kind !== "inventory-reorder" ? (
            <Field label="Currency or unit label" htmlFor="business-currency" hint="Display label only; no conversion is applied.">
              <TextInput id="business-currency" value={values.currency ?? "USD"} onChange={(event) => set("currency", event.target.value.slice(0, 12))} maxLength={12} />
            </Field>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={reset}>Reset</Button></div>
        <div className="rounded-lg bg-muted p-4" aria-live="polite" role="status">
          {ready && rows.length ? <>
            <div className="space-y-1">{rows.map((row) => <ResultRow key={row.label} label={row.label} value={row.value} emphasis={row.emphasis} />)}</div>
            {extra}
            <div className="mt-3"><CopyButton value={summary} label="Copy summary" /></div>
          </> : <p className="text-sm text-muted-foreground">Enter valid values to see your estimate. Amounts must be non-negative; selling price must exceed variable cost for break-even.</p>}
        </div>
      </Card>
      {kind === "break-even" ? <p className="mt-4 text-sm text-muted-foreground">If selling price is equal to or below variable cost, each additional sale cannot contribute toward fixed costs, so no finite break-even point is shown.</p> : null}
      {kind === "inventory-reorder" ? <p className="mt-4 text-sm text-muted-foreground">The forecast assumes average usage stays constant and supplier lead time is met. It is not a guaranteed stock forecast.</p> : null}
      {kind === "salary-prorater" ? <p className="mt-4 text-sm text-muted-foreground">Weekday mode excludes Saturdays and Sundays only. Public holidays and country-specific payroll rules are not assumed.</p> : null}
    </ToolPage>
  );
}