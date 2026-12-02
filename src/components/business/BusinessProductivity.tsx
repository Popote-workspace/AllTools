import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Printer, Trash2 } from "lucide-react";
import { z } from "zod";
import { Button, Card, CopyButton, Field, Notice, Select, TextInput } from "@/components/kit";
import { ToolPage } from "@/components/ToolPage";
import { getTool, type ToolSlug } from "@/data/tools";
import { findOverlappingShifts, generateBusinessNameIdeas, type BusinessNameStyle, type ShiftSlot } from "@/lib/business-productivity";
import { downloadCsvFile } from "@/lib/csv";
import { readLocalData, writeLocalData } from "@/lib/local-storage";
import { parseNumber } from "@/lib/format";

type ProductivityKind = "business-names" | "shift-scheduler" | "expense-tracker";

const CONFIG: Record<ProductivityKind, { slug: ToolSlug; related: ToolSlug[] }> = {
  "business-names": {
    slug: "business-name-generator",
    related: ["invoice-generator", "profit-margin-calculator", "business-expense-tracker"],
  },
  "shift-scheduler": {
    slug: "staff-shift-scheduler",
    related: ["salary-prorater", "meeting-cost-calculator", "business-expense-tracker"],
  },
  "expense-tracker": {
    slug: "business-expense-tracker",
    related: ["invoice-generator", "profit-margin-calculator", "hourly-rate-calculator"],
  },
};

const FAQS = [
  {
    q: "Where are names, schedules and expenses stored?",
    a: "Only in this browser on this device. Nothing is sent to AllTools or an external service. Clearing browser data can remove locally stored favorites, schedules and expenses.",
  },
  {
    q: "Can the name generator check trademarks or domain names?",
    a: "No. It combines words locally and does not check business registries, trademarks, domains or social handles. Check availability before using a name.",
  },
  {
    q: "How can I back up local records?",
    a: "Use the CSV export on the shift scheduler or expense tracker. Keep exported files somewhere safe; the browser copy is not a cloud backup.",
  },
];

const favoriteSchema = z.array(z.string().trim().min(1).max(80)).max(100);
const employeeSchema = z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(100) });
const employeesSchema = z.array(employeeSchema).max(500);
const shiftSchema = z.object({
  id: z.string().min(1).max(100),
  employeeId: z.string().min(1).max(100),
  day: z.number().int().min(0).max(6),
  label: z.string().trim().min(1).max(60),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});
const shiftsSchema = z.array(shiftSchema).max(5000);
const expenseSchema = z.object({
  id: z.string().min(1).max(100),
  description: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().finite().nonnegative(),
  currency: z.string().trim().min(1).max(12),
});
const expensesSchema = z.array(expenseSchema).max(10000);

type Employee = z.infer<typeof employeeSchema>;
type Shift = z.infer<typeof shiftSchema>;
type Expense = z.infer<typeof expenseSchema>;

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const EXPENSE_CATEGORIES = ["Travel", "Meals", "Supplies", "Software", "Rent", "Utilities", "Payroll", "Marketing", "Other"] as const;

function makeId(prefix: string): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${prefix}-${Date.now()}`;
}

function displayedAmount(value: number, currency: string): string {
  const formatted = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return `${currency} ${formatted}`;
}

function NameGenerator() {
  const [keywords, setKeywords] = useState("");
  const [industry, setIndustry] = useState("");
  const [style, setStyle] = useState<BusinessNameStyle>("professional");
  const [generation, setGeneration] = useState(0);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const stored = readLocalData("alltools-business-name-favorites-v1", favoriteSchema);
    if (stored.value) setFavorites(stored.value);
    if (stored.invalid) setNotice("Saved favorites could not be read. Browser storage has not been changed.");
  }, []);

  function generate() {
    const next = generateBusinessNameIdeas(keywords, industry, style, generation);
    if (next.length === 0) {
      setNotice("Enter at least one keyword or an industry before generating ideas.");
      setIdeas([]);
      return;
    }
    setIdeas(next);
    setGeneration((current) => current + 1);
    setNotice(null);
  }

  function saveFavorites(next: string[]) {
    setFavorites(next);
    const saved = writeLocalData("alltools-business-name-favorites-v1", next);
    setNotice(saved ? null : "Favorites could not be saved in this browser. Export or copy any names you want to keep.");
  }

  function toggleFavorite(name: string) {
    if (favorites.includes(name)) {
      saveFavorites(favorites.filter((item) => item !== name));
      return;
    }
    if (favorites.length >= 100) {
      setNotice("The local favorites list is full. Remove one favorite before saving another.");
      return;
    }
    saveFavorites([...favorites, name]);
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Create name ideas</h2>
          <p className="mt-1 text-sm text-muted-foreground">Combinations are generated from your words in this browser; no AI service is used.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Keywords" htmlFor="name-keywords" hint="Separate words with commas, such as green, field, harvest.">
            <TextInput id="name-keywords" value={keywords} onChange={(event) => setKeywords(event.target.value.slice(0, 200))} maxLength={200} />
          </Field>
          <Field label="Industry (optional)" htmlFor="name-industry">
            <TextInput id="name-industry" value={industry} onChange={(event) => setIndustry(event.target.value.slice(0, 80))} maxLength={80} />
          </Field>
          <Field label="Style" htmlFor="name-style">
            <Select id="name-style" value={style} onChange={(event) => setStyle(event.target.value as BusinessNameStyle)}>
              <option value="professional">Professional</option><option value="modern">Modern</option><option value="creative">Creative</option><option value="minimal">Minimal</option>
            </Select>
          </Field>
        </div>
        {notice ? <Notice tone="warning">{notice}</Notice> : null}
        <Button onClick={generate}>Generate ideas</Button>
      </Card>

      {ideas.length ? (
        <section aria-labelledby="name-ideas-heading">
          <h2 id="name-ideas-heading" className="text-lg font-semibold">Suggestions</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {ideas.map((name) => (
              <li key={name} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0 flex-1 font-medium text-foreground">{name}</span>
                <div className="flex gap-2"><CopyButton value={name} label={`Copy ${name}`} /><Button variant="secondary" onClick={() => toggleFavorite(name)} aria-pressed={favorites.includes(name)}>{favorites.includes(name) ? "Saved" : "Save favorite"}</Button></div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="name-favorites-heading">
        <h2 id="name-favorites-heading" className="text-lg font-semibold">Saved favorites</h2>
        {favorites.length ? <ul className="mt-3 divide-y divide-border border-y border-border">{favorites.map((name) => <li key={name} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="min-w-0 flex-1 font-medium text-foreground">{name}</span><div className="flex gap-2"><CopyButton value={name} label={`Copy ${name}`} /><Button variant="ghost" onClick={() => toggleFavorite(name)} aria-label={`Remove ${name} from favorites`}><Trash2 className="size-4" aria-hidden /></Button></div></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No favorites saved yet.</p>}
        <p className="mt-3 text-xs text-muted-foreground">Favorites are stored only in this browser. Name ideas are not checked for business, trademark, domain or social-handle availability.</p>
      </section>
    </div>
  );
}

function ShiftScheduler() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employeeName, setEmployeeName] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [day, setDay] = useState("1");
  const [shiftLabel, setShiftLabel] = useState("Day shift");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [error, setError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => {
    const storedEmployees = readLocalData("alltools-staff-v1", employeesSchema);
    const storedShifts = readLocalData("alltools-shifts-v1", shiftsSchema);
    if (storedEmployees.value) setEmployees(storedEmployees.value);
    if (storedShifts.value) setShifts(storedShifts.value);
    setStorageWarning(storedEmployees.invalid || storedShifts.invalid);
  }, []);

  const overlapIds = useMemo(() => new Set(findOverlappingShifts(shifts)), [shifts]);
  const roster: ShiftSlot[] = shifts.map((shift) => ({
    id: shift.id,
    employeeId: shift.employeeId,
    day: shift.day,
    start: shift.start,
    end: shift.end,
  }));

  function saveRoster(nextEmployees: Employee[], nextShifts: Shift[]) {
    setEmployees(nextEmployees);
    setShifts(nextShifts);
    const employeeSaved = writeLocalData("alltools-staff-v1", nextEmployees);
    const shiftSaved = writeLocalData("alltools-shifts-v1", nextShifts);
    setStorageWarning(!employeeSaved || !shiftSaved);
  }

  function addEmployee() {
    const name = employeeName.trim();
    if (!name || name.length > 100) {
      setError("Enter an employee name between 1 and 100 characters.");
      return;
    }
    if (employees.length >= 500) {
      setError("The local roster has reached its employee limit.");
      return;
    }
    const employee = { id: makeId("employee"), name };
    saveRoster([...employees, employee], shifts);
    setSelectedEmployee(employee.id);
    setEmployeeName("");
    setError(null);
  }

  function addShift() {
    const selected = employees.find((employee) => employee.id === selectedEmployee);
    if (!selected) {
      setError("Add and select an employee before assigning a shift.");
      return;
    }
    if (!shiftLabel.trim() || shiftLabel.trim().length > 60 || start === end) {
      setError("Enter a shift name and different start and end times. Overnight shifts are supported.");
      return;
    }
    if (shifts.length >= 5000) {
      setError("The weekly roster has reached its shift limit.");
      return;
    }
    const shift: Shift = { id: makeId("shift"), employeeId: selected.id, day: Number(day), label: shiftLabel.trim(), start, end };
    saveRoster(employees, [...shifts, shift]);
    setError(null);
  }

  function removeEmployee(id: string) {
    saveRoster(employees.filter((employee) => employee.id !== id), shifts.filter((shift) => shift.employeeId !== id));
    if (selectedEmployee === id) setSelectedEmployee("");
  }

  function removeShift(id: string) {
    saveRoster(employees, shifts.filter((shift) => shift.id !== id));
  }

  function employeeLabel(id: string): string {
    return employees.find((employee) => employee.id === id)?.name ?? "Employee removed";
  }

  function exportRoster() {
    const rows: (string | number)[][] = [["Day", "Employee", "Shift", "Start", "End", "Overlap"]];
    for (const shift of shifts) {
      rows.push([
        DAYS[shift.day] ?? "Unknown day",
        employeeLabel(shift.employeeId),
        shift.label,
        shift.start,
        shift.end,
        overlapIds.has(shift.id) ? "Yes" : "No",
      ]);
    }
    downloadCsvFile("weekly-staff-roster.csv", rows);
  }

  return (
    <div className="space-y-5">
      <Notice>Roster names and shifts are saved only in this browser on this device. Export a CSV backup; clearing browser data can remove the schedule.</Notice>
      {storageWarning ? <Notice tone="warning">Saved roster data could not be read or written. Check this browser's storage settings before relying on this schedule.</Notice> : null}
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Team members</h2>
          <p className="mt-1 text-sm text-muted-foreground">Employee names stay on this device.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-60 flex-1"><Field label="Employee name" htmlFor="employee-name"><TextInput id="employee-name" value={employeeName} onChange={(event) => setEmployeeName(event.target.value.slice(0, 100))} maxLength={100} /></Field></div>
          <Button onClick={addEmployee}><Plus className="size-4" aria-hidden /> Add employee</Button>
        </div>
        {employees.length ? <ul className="divide-y divide-border border-y border-border">{employees.map((employee) => <li key={employee.id} className="flex items-center justify-between gap-3 py-2"><span className="font-medium text-foreground">{employee.name}</span><Button variant="ghost" onClick={() => removeEmployee(employee.id)} aria-label={`Remove ${employee.name}`}><Trash2 className="size-4" aria-hidden /></Button></li>)}</ul> : <p className="text-sm text-muted-foreground">Add a team member to start scheduling shifts.</p>}
      </Card>

      <Card className="space-y-5">
        <div><h2 className="text-lg font-semibold">Assign a weekly shift</h2><p className="mt-1 text-sm text-muted-foreground">End times earlier than start times are treated as overnight shifts.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Employee" htmlFor="shift-employee"><Select id="shift-employee" value={selectedEmployee} onChange={(event) => setSelectedEmployee(event.target.value)} disabled={employees.length === 0}><option value="">Choose employee</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</Select></Field>
          <Field label="Day" htmlFor="shift-day"><Select id="shift-day" value={day} onChange={(event) => setDay(event.target.value)}>{DAYS.map((name, index) => <option key={name} value={index}>{name}</option>)}</Select></Field>
          <Field label="Shift name" htmlFor="shift-label"><Select id="shift-label" value={shiftLabel} onChange={(event) => setShiftLabel(event.target.value)}><option>Day shift</option><option>Evening shift</option><option>Night shift</option><option>Custom shift</option></Select></Field>
          <Field label="Start time" htmlFor="shift-start"><TextInput id="shift-start" type="time" value={start} onChange={(event) => setStart(event.target.value)} /></Field>
          <Field label="End time" htmlFor="shift-end"><TextInput id="shift-end" type="time" value={end} onChange={(event) => setEnd(event.target.value)} /></Field>
        </div>
        {shiftLabel === "Custom shift" ? <Field label="Custom shift name" htmlFor="custom-shift-name"><TextInput id="custom-shift-name" value={shiftLabel === "Custom shift" ? "" : shiftLabel} onChange={(event) => setShiftLabel(event.target.value.slice(0, 60))} maxLength={60} placeholder="e.g. Stock count" /></Field> : null}
        {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
        <Button onClick={addShift} disabled={employees.length === 0}><Plus className="size-4" aria-hidden /> Add shift</Button>
      </Card>

      <section className="printable-document space-y-4" aria-labelledby="weekly-roster-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="weekly-roster-heading" className="text-xl font-bold">Weekly roster</h2><p className="mt-1 text-sm text-muted-foreground">Repeats weekly; dates and public holidays are not included.</p></div>
          <div className="flex flex-wrap gap-2 no-print"><Button variant="secondary" onClick={exportRoster}><Download className="size-4" aria-hidden /> Export CSV</Button><Button variant="ghost" onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Print roster</Button></div>
        </div>
        {overlapIds.size ? <Notice tone="warning">Overlapping assignments for the same employee are highlighted below. Review overnight shifts and week boundaries.</Notice> : null}
        {shifts.length ? <div className="divide-y divide-border border-y border-border">{DAYS.map((dayName, dayIndex) => {
          const dailyShifts = shifts.filter((shift) => shift.day === dayIndex).sort((a, b) => a.start.localeCompare(b.start));
          return <div key={dayName} className="grid gap-2 py-3 sm:grid-cols-[9rem_1fr]"><h3 className="font-semibold text-foreground">{dayName}</h3>{dailyShifts.length ? <ul className="space-y-2">{dailyShifts.map((shift) => <li key={shift.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 ${overlapIds.has(shift.id) ? "border-warning-border bg-warning-soft" : "border-border bg-card"}`}><span className="min-w-0 flex-1"><strong className="text-foreground">{employeeLabel(shift.employeeId)}</strong><span className="ml-2 text-sm text-muted-foreground">{shift.label} · {shift.start}–{shift.end}</span>{overlapIds.has(shift.id) ? <span className="ml-2 text-xs font-semibold text-warning-foreground">Overlap</span> : null}</span><Button className="no-print" variant="ghost" onClick={() => removeShift(shift.id)} aria-label={`Remove ${dayName} shift for ${employeeLabel(shift.employeeId)}`}><Trash2 className="size-4" aria-hidden /></Button></li>)}</ul> : <p className="text-sm text-muted-foreground">No shifts assigned.</p>}</div>;
        })}</div> : <p className="border-y border-border py-8 text-center text-sm text-muted-foreground">No shifts scheduled yet.</p>}
        <p className="text-xs text-muted-foreground">Overlap checks compare assignments for the same employee, including shifts that cross midnight or the end of the week.</p>
      </section>
    </div>
  );
}

function ExpenseTracker() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = readLocalData("alltools-business-expenses-v1", expensesSchema);
    if (stored.value) setExpenses(stored.value);
    setStorageWarning(stored.invalid);
    setLoaded(true);
  }, []);

  const currencies = useMemo(() => [...new Set(expenses.map((expense) => expense.currency))].sort(), [expenses]);
  const filtered = useMemo(() => expenses
    .filter((expense) => !fromDate || expense.date >= fromDate)
    .filter((expense) => !toDate || expense.date <= toDate)
    .filter((expense) => categoryFilter === "all" || expense.category === categoryFilter)
    .filter((expense) => currencyFilter === "all" || expense.currency === currencyFilter)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
  [expenses, fromDate, toDate, categoryFilter, currencyFilter]);

  const filteredTotals = useMemo(() => {
    const sums = new Map<string, number>();
    for (const expense of filtered) sums.set(expense.currency, (sums.get(expense.currency) ?? 0) + Math.round(expense.amount * 100));
    return [...sums.entries()].map(([code, cents]) => ({ code, amount: cents / 100 }));
  }, [filtered]);

  const monthEntries = useMemo(() => expenses.filter((expense) => selectedMonth && expense.date.startsWith(selectedMonth)), [expenses, selectedMonth]);
  const monthlyTotals = useMemo(() => {
    const currenciesByTotal = new Map<string, number>();
    const categoriesByTotal = new Map<string, number>();
    for (const expense of monthEntries) {
      const cents = Math.round(expense.amount * 100);
      currenciesByTotal.set(expense.currency, (currenciesByTotal.get(expense.currency) ?? 0) + cents);
      const key = `${expense.currency}\u0000${expense.category}`;
      categoriesByTotal.set(key, (categoriesByTotal.get(key) ?? 0) + cents);
    }
    return {
      currencies: [...currenciesByTotal.entries()].map(([code, cents]) => ({ code, amount: cents / 100 })),
      categories: [...categoriesByTotal.entries()].map(([key, cents]) => {
        const [code, label] = key.split("\u0000");
        return { code: code ?? "", label: label ?? "Other", amount: cents / 100 };
      }).sort((a, b) => a.code.localeCompare(b.code) || b.amount - a.amount),
    };
  }, [monthEntries]);

  function persist(next: Expense[]) {
    setExpenses(next);
    const saved = writeLocalData("alltools-business-expenses-v1", next);
    setStorageWarning(!saved);
  }

  function clearForm() {
    setEditingId(null);
    setDescription("");
    setCategory(EXPENSE_CATEGORIES[0]);
    setDate("");
    setAmount("");
    setCurrency("USD");
    setError(null);
  }

  function saveExpense() {
    const trimmedDescription = description.trim();
    const trimmedCurrency = currency.trim();
    const value = parseNumber(amount);
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    if (!trimmedDescription || trimmedDescription.length > 160) {
      setError("Enter an expense description between 1 and 160 characters.");
      return;
    }
    if (!date || !parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      setError("Choose a valid expense date.");
      return;
    }
    if (value === null || value < 0) {
      setError("Enter a valid non-negative amount.");
      return;
    }
    if (!trimmedCurrency || trimmedCurrency.length > 12) {
      setError("Enter a currency label between 1 and 12 characters.");
      return;
    }
    const expense: Expense = {
      id: editingId ?? makeId("expense"),
      description: trimmedDescription,
      category,
      date,
      amount: Math.round(value * 100) / 100,
      currency: trimmedCurrency,
    };
    if (!editingId && expenses.length >= 10000) {
      setError("The local expense list has reached its storage limit. Export and remove older records first.");
      return;
    }
    persist(editingId ? expenses.map((item) => item.id === editingId ? expense : item) : [...expenses, expense]);
    clearForm();
  }

  function beginEdit(expense: Expense) {
    setEditingId(expense.id);
    setDescription(expense.description);
    setCategory(expense.category);
    setDate(expense.date);
    setAmount(String(expense.amount));
    setCurrency(expense.currency);
    setError(null);
  }

  function exportExpenses() {
    downloadCsvFile("business-expenses.csv", [
      ["Date", "Description", "Category", "Amount", "Currency"],
      ...filtered.map((expense) => [expense.date, expense.description, expense.category, expense.amount, expense.currency]),
    ]);
  }

  const filterCategories = [...new Set(expenses.map((expense) => expense.category))].sort();

  return (
    <div className="space-y-5">
      <Notice>Expense records are saved only in this browser on this device. Clearing browser data may erase them; export a CSV backup regularly. Nothing is sent to analytics or an external service.</Notice>
      {storageWarning ? <Notice tone="warning">Saved expense data could not be read or written. Check this browser's storage settings before relying on these records.</Notice> : null}
      <Card className="space-y-5">
        <div><h2 className="text-lg font-semibold">{editingId ? "Edit expense" : "Add an expense"}</h2><p className="mt-1 text-sm text-muted-foreground">Amounts from different currencies are never added together.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Description" htmlFor="expense-description"><TextInput id="expense-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 160))} maxLength={160} /></Field>
          <Field label="Category" htmlFor="expense-category"><Select id="expense-category" value={category} onChange={(event) => setCategory(event.target.value)}>{EXPENSE_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Date" htmlFor="expense-date"><TextInput id="expense-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Amount" htmlFor="expense-amount"><TextInput id="expense-amount" type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
          <Field label="Currency label" htmlFor="expense-currency" hint="For example, KES, USD or EUR."><TextInput id="expense-currency" value={currency} onChange={(event) => setCurrency(event.target.value.slice(0, 12))} maxLength={12} /></Field>
        </div>
        {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
        <div className="flex flex-wrap gap-2"><Button onClick={saveExpense}>{editingId ? "Save changes" : "Add expense"}</Button>{editingId ? <Button variant="ghost" onClick={clearForm}>Cancel edit</Button> : null}</div>
      </Card>

      <section aria-labelledby="expense-summary-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="expense-summary-heading" className="text-xl font-bold">Expense summary</h2><p className="mt-1 text-sm text-muted-foreground">Filtered totals are grouped by currency.</p></div><Button variant="secondary" onClick={exportExpenses} disabled={filtered.length === 0}><Download className="size-4" aria-hidden /> Export filtered CSV</Button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="From date" htmlFor="filter-from"><TextInput id="filter-from" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></Field>
          <Field label="To date" htmlFor="filter-to"><TextInput id="filter-to" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></Field>
          <Field label="Category filter" htmlFor="filter-category"><Select id="filter-category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{filterCategories.map((item) => <option key={item}>{item}</option>)}</Select></Field>
          <Field label="Currency filter" htmlFor="filter-currency"><Select id="filter-currency" value={currencyFilter} onChange={(event) => setCurrencyFilter(event.target.value)}><option value="all">All currencies</option>{currencies.map((item) => <option key={item}>{item}</option>)}</Select></Field>
        </div>
        <div className="rounded-lg bg-muted p-4" aria-live="polite">
          <p className="text-sm font-semibold text-foreground">{filtered.length} {filtered.length === 1 ? "expense" : "expenses"} in view</p>
          {filteredTotals.length ? <dl className="mt-2 divide-y divide-border">{filteredTotals.map((item) => <div key={item.code} className="flex justify-between gap-3 py-2"><dt className="text-sm text-muted-foreground">Total in {item.code}</dt><dd className="font-semibold text-foreground">{displayedAmount(item.amount, item.code)}</dd></div>)}</dl> : <p className="mt-2 text-sm text-muted-foreground">No expenses match these filters.</p>}
        </div>
      </section>

      <section aria-labelledby="expense-records-heading">
        <h2 id="expense-records-heading" className="text-lg font-semibold">Records</h2>
        {filtered.length ? <div className="mt-3 overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[42rem] text-left text-sm"><thead className="bg-muted text-xs uppercase text-muted-foreground"><tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Description</th><th className="px-3 py-3">Category</th><th className="px-3 py-3 text-right">Amount</th><th className="px-3 py-3">Actions</th></tr></thead><tbody className="divide-y divide-border">{filtered.map((expense) => <tr key={expense.id}><td className="px-3 py-3 text-muted-foreground">{expense.date}</td><td className="px-3 py-3 font-medium text-foreground">{expense.description}</td><td className="px-3 py-3 text-muted-foreground">{expense.category}</td><td className="px-3 py-3 text-right font-medium text-foreground">{displayedAmount(expense.amount, expense.currency)}</td><td className="px-3 py-3"><div className="flex gap-2"><Button variant="secondary" onClick={() => beginEdit(expense)}>Edit</Button><Button variant="ghost" onClick={() => persist(expenses.filter((item) => item.id !== expense.id))} aria-label={`Delete ${expense.description}`}><Trash2 className="size-4" aria-hidden /></Button></div></td></tr>)}</tbody></table></div> : <p className="mt-3 border-y border-border py-6 text-center text-sm text-muted-foreground">{loaded ? "No expense records to show." : "Loading saved expenses…"}</p>}
      </section>

      <section aria-labelledby="monthly-expense-heading" className="space-y-3">
        <h2 id="monthly-expense-heading" className="text-lg font-semibold">Monthly summary</h2>
        <Field label="Month" htmlFor="expense-month"><TextInput id="expense-month" type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} /></Field>
        {selectedMonth ? monthEntries.length ? <div className="space-y-4"><div><h3 className="text-sm font-semibold">Totals by currency</h3><dl className="mt-2 divide-y divide-border border-y border-border">{monthlyTotals.currencies.map((item) => <div key={item.code} className="flex justify-between gap-3 py-2"><dt className="text-sm text-muted-foreground">{item.code}</dt><dd className="font-medium text-foreground">{displayedAmount(item.amount, item.code)}</dd></div>)}</dl></div><div><h3 className="text-sm font-semibold">Categories</h3><dl className="mt-2 divide-y divide-border border-y border-border">{monthlyTotals.categories.map((item) => <div key={`${item.code}-${item.label}`} className="flex justify-between gap-3 py-2"><dt className="text-sm text-muted-foreground">{item.label} · {item.code}</dt><dd className="font-medium text-foreground">{displayedAmount(item.amount, item.code)}</dd></div>)}</dl></div></div> : <p className="text-sm text-muted-foreground">No expenses recorded for {selectedMonth}.</p> : <p className="text-sm text-muted-foreground">Choose a month to view its totals and category breakdown.</p>}
      </section>
    </div>
  );
}

export function BusinessProductivityTool({ kind }: { kind: ProductivityKind }) {
  const tool = getTool(CONFIG[kind].slug);
  let content;
  if (kind === "business-names") content = <NameGenerator />;
  else if (kind === "shift-scheduler") content = <ShiftScheduler />;
  else content = <ExpenseTracker />;

  const copy = kind === "business-names"
    ? "Generate business name combinations from your own keywords and style, then save favorites locally."
    : kind === "shift-scheduler"
      ? "Build a weekly staff roster, flag overlapping assignments, and export a printable or CSV copy."
      : "Record and filter expenses, review monthly totals by currency, and export your records as CSV.";

  return (
    <ToolPage
      tool={tool}
      intro={`${copy} Private by design; saved information remains on this device.`}
      howItWorks={<><p>{copy}</p><p>Favorites, staff schedules and expense records use this browser's local storage only. These records are not synchronized or backed up online.</p></>}
      example={<p>Open the tool, add your own information and review the results or schedule. Export a CSV if you need a separate backup.</p>}
      tips={[
        "Check suggested business names with the appropriate business registry and trademark authority before use.",
        "Export a CSV backup before clearing browser data or moving to another device.",
        "Avoid entering confidential employee or financial details on a shared device.",
      ]}
      faqs={FAQS}
      related={CONFIG[kind].related}
      disclaimer={kind === "business-names" ? "Name ideas are not checked for business registration, trademark, domain or social-handle availability." : "Information is stored only in this browser. Keep your own backup and follow your local privacy and record-keeping requirements."}
    >
      {content}
    </ToolPage>
  );
}