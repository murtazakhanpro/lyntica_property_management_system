import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowDownUp,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  FileText,
  Filter,
  Home,
  LayoutDashboard,
  LoaderCircle,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type LedgerRow = {
  id: number;
  tenant_name: string;
  phone: string;
  city: string;
  property_type: string;
  society: string;
  unit: string;
  month: string;
  rent: number;
  electricity: number;
  gas: number;
  water: number;
  arrears: number;
  amount_due: number;
  amount_paid: number;
  balance: number;
  payment_status: "Paid" | "Partial" | "Overdue";
  days_overdue: number;
  occupied: boolean;
  area_sqft: number;
  estimated_value: number;
};

type Portfolio = {
  agency: string;
  agencies: string[];
  months: string[];
  cities: string[];
  property_types: string[];
  rows: LedgerRow[];
  kpis: {
    billed: number;
    collected: number;
    pending: number;
    collection_efficiency: number;
    occupancy_rate: number;
    utility_recovery_ratio: number;
  };
  monthly_breakdown: Array<{
    month: string;
    rent: number;
    electricity: number;
    gas: number;
    water: number;
    arrears: number;
  }>;
  aging: Array<{ name: string; value: number }>;
  yield_by_society: Array<{ society: string; yield: number }>;
  total_tenants: number;
  total_units: number;
};

type Filters = {
  city: string;
  property_type: string;
  month: string;
  payment_status: string;
  agency: string;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(value);

const agingColors = ["#16a679", "#f0a534", "#f47543", "#d94c68"];
const api = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
};

export default function App() {
  const [filters, setFilters] = useState<Filters>({
    city: "All",
    property_type: "All",
    month: "October 2026",
    payment_status: "All",
    agency: "Lyntica Properties",
  });
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dark, setDark] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<keyof LedgerRow>("tenant_name");
  const [sortAscending, setSortAscending] = useState(true);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerMode, setAnswerMode] = useState("");
  const [asking, setAsking] = useState(false);
  const [reminderRow, setReminderRow] = useState<LedgerRow | null>(null);
  const [reminder, setReminder] = useState("");
  const [reminderMode, setReminderMode] = useState("");
  const [language, setLanguage] = useState("English");
  const [tone, setTone] = useState("polite");
  const [reminding, setReminding] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams(filters);
    api<Portfolio>(`/api/portfolio?${params}`)
      .then((data) => {
        setPortfolio(data);
        setRows(data.rows);
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const visibleRows = useMemo(() => {
    const search = query.trim().toLowerCase();
    return [...rows]
      .filter((row) =>
        !search ||
        [row.tenant_name, row.unit, row.society, row.city].some((value) =>
          value.toLowerCase().includes(search),
        ),
      )
      .sort((left, right) => {
        const a = left[sortBy];
        const b = right[sortBy];
        const result =
          typeof a === "number" && typeof b === "number"
            ? a - b
            : String(a).localeCompare(String(b));
        return sortAscending ? result : -result;
      });
  }, [rows, query, sortBy, sortAscending]);

  const dashboard = useMemo(() => {
    const billed = rows.reduce((total, row) => total + row.amount_due, 0);
    const collected = rows.reduce((total, row) => total + Math.min(row.amount_paid, row.amount_due), 0);
    const utilities = rows.reduce((total, row) => total + row.electricity + row.gas + row.water, 0);
    const recovered = rows.reduce((total, row) => {
      const charges = row.electricity + row.gas + row.water;
      return total + Math.min(Math.max(row.amount_paid - row.rent - row.arrears, 0), charges);
    }, 0);
    const aging = { Paid: 0, Partial: 0, "Overdue (1–30 days)": 0, "Critical (30+ days)": 0 };
    rows.forEach((row) => {
      if (row.payment_status === "Paid") aging.Paid += 1;
      else if (row.days_overdue > 30 && row.balance) aging["Critical (30+ days)"] += 1;
      else if (row.days_overdue > 0) aging["Overdue (1–30 days)"] += 1;
      else aging.Partial += 1;
    });
    return {
      kpis: {
        billed,
        collected,
        pending: Math.max(billed - collected, 0),
        collection_efficiency: billed ? Math.round(collected / billed * 1000) / 10 : 0,
        occupancy_rate: rows.length ? Math.round(rows.filter((row) => row.occupied).length / rows.length * 1000) / 10 : 0,
        utility_recovery_ratio: utilities ? Math.round(recovered / utilities * 1000) / 10 : 0,
      },
      aging: Object.entries(aging).map(([name, value]) => ({ name, value })),
      tenants: new Set(rows.map((row) => row.tenant_name)).size,
    };
  }, [rows]);

  const setFilter = (key: keyof Filters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));

  const askCopilot = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAnswer("");
    try {
      const result = await api<{ answer: string; mode: string }>("/api/ask", {
        method: "POST",
        body: JSON.stringify({
          question,
          city: filters.city,
          property_type: filters.property_type,
          month: filters.month,
          payment_status: filters.payment_status,
          agency: filters.agency,
        }),
      });
      setAnswer(result.answer);
      setAnswerMode(result.mode);
    } catch (reason) {
      setAnswer(reason instanceof Error ? reason.message : "Could not complete the query.");
      setAnswerMode("error");
    } finally {
      setAsking(false);
    }
  };

  const generateReminder = async () => {
    if (!reminderRow) return;
    setReminding(true);
    setReminder("");
    try {
      const result = await api<{ message: string; mode: string; whatsapp_url: string }>(
        "/api/reminders",
        {
          method: "POST",
          body: JSON.stringify({
            tenant_name: reminderRow.tenant_name,
            phone: reminderRow.phone,
            month: reminderRow.month,
            amount: reminderRow.balance,
            language,
            tone,
            items: [
              { label: "Monthly rent", amount: reminderRow.rent },
              { label: "Utilities", amount: reminderRow.electricity + reminderRow.gas + reminderRow.water },
              { label: "Previous arrears", amount: reminderRow.arrears },
            ],
          }),
        },
      );
      setReminder(result.message);
      setReminderMode(result.mode);
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : "Reminder could not be generated.");
    } finally {
      setReminding(false);
    }
  };

  const openWhatsApp = () => {
    if (!reminderRow || !reminder) return;
    const digits = reminderRow.phone.replace(/[+\-\s]/g, "");
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(reminder)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const exportExcel = async () => {
    try {
      const { strToU8, zipSync } = await import("fflate");
      const columns = [
        ["Tenant", "tenant_name"], ["Contact", "phone"], ["City", "city"],
        ["Property", "property_type"], ["Society", "society"], ["Unit", "unit"],
        ["Month", "month"], ["Base rent (PKR)", "rent"],
        ["Electricity (PKR)", "electricity"], ["Gas (PKR)", "gas"],
        ["Water (PKR)", "water"], ["Arrears (PKR)", "arrears"],
        ["Amount due (PKR)", "amount_due"], ["Amount paid (PKR)", "amount_paid"],
        ["Outstanding (PKR)", "balance"], ["Status", "payment_status"],
      ] as const;
      const escapeXml = (value: string) =>
        value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
      const cellRef = (columnIndex: number, rowIndex: number) => {
        let column = "";
        let current = columnIndex + 1;
        while (current > 0) {
          current -= 1;
          column = String.fromCharCode(65 + current % 26) + column;
          current = Math.floor(current / 26);
        }
        return `${column}${rowIndex}`;
      };
      const values = [
        columns.map(([label]) => label),
        ...visibleRows.map((row) => columns.map(([, key]) => row[key])),
      ];
      const sheetRows = values.map((valuesInRow, rowIndex) => {
        const cells = valuesInRow.map((value, columnIndex) => {
          const reference = cellRef(columnIndex, rowIndex + 1);
          if (typeof value === "number") return `<c r="${reference}"><v>${value}</v></c>`;
          return `<c r="${reference}" t="inlineStr"><is><t>${escapeXml(String(value))}</t></is></c>`;
        }).join("");
        return `<row r="${rowIndex + 1}">${cells}</row>`;
      }).join("");
      const files: Record<string, Uint8Array> = {
        "[Content_Types].xml": strToU8(
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          "</Types>",
        ),
        "_rels/.rels": strToU8(
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          "</Relationships>",
        ),
        "xl/workbook.xml": strToU8(
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets><sheet name="Tenant ledger" sheetId="1" r:id="rId1"/></sheets></workbook>',
        ),
        "xl/_rels/workbook.xml.rels": strToU8(
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          "</Relationships>",
        ),
        "xl/worksheets/sheet1.xml": strToU8(
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          `<sheetData>${sheetRows}</sheetData></worksheet>`,
        ),
      };
      const file = zipSync(files, { level: 6 });
      const url = URL.createObjectURL(new Blob([file], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "lyntica-tenant-ledger.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } catch (reason) {
      setToast(reason instanceof Error ? reason.message : "Excel export could not be generated.");
    }
  };

  const downloadChallan = async (row: LedgerRow) => {
    const [{ default: jsPDF }, { default: QRCode }] = await Promise.all([
      import("jspdf"),
      import("qrcode"),
    ]);
    const document = new jsPDF();
    const verification = `LYN-${row.id}-${row.month.replace(/\s/g, "")}-${row.amount_due}`;
    const qr = await QRCode.toDataURL(verification, { margin: 1, width: 180 });
    document.setFillColor(16, 166, 121);
    document.rect(0, 0, 210, 35, "F");
    document.setTextColor(255, 255, 255);
    document.setFontSize(18);
    document.text("LYNTICA", 16, 17);
    document.setFontSize(9);
    document.text("PROPERTY MANAGEMENT  /  RENT CHALLAN", 16, 26);
    document.setTextColor(34, 48, 63);
    document.setFontSize(12);
    document.text("PAYMENT VOUCHER", 16, 50);
    document.setFontSize(10);
    document.text(`Reference: ${verification}`, 16, 60);
    document.text(`Tenant: ${row.tenant_name}`, 16, 72);
    document.text(`Property: ${row.unit}, ${row.city}`, 16, 82);
    document.text(`Billing period: ${row.month}`, 16, 92);
    document.setDrawColor(220, 226, 232);
    document.line(16, 101, 194, 101);
    const lineItems = [
      ["Monthly rent", row.rent],
      ["Electricity", row.electricity],
      ["Gas", row.gas],
      ["Water", row.water],
      ["Previous arrears", row.arrears],
    ];
    let y = 113;
    lineItems.forEach(([label, amount]) => {
      document.text(String(label), 16, y);
      document.text(`PKR ${Number(amount).toLocaleString("en-PK")}`, 194, y, { align: "right" });
      y += 10;
    });
    document.setFont("helvetica", "bold");
    document.text("TOTAL PAYABLE", 16, y + 5);
    document.text(`PKR ${row.amount_due.toLocaleString("en-PK")}`, 194, y + 5, { align: "right" });
    document.addImage(qr, "PNG", 158, 220, 30, 30);
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.text("Demo reference code only", 152, 255);
    document.text("Demo document — not a payment receipt or verification link.", 16, 276);
    document.save(`lyntica-challan-${row.id}.pdf`);
  };

  const toggleStatus = (id: number) => {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== id) return row;
        const nextStatus: LedgerRow["payment_status"] =
          row.payment_status === "Paid" ? (row.balance ? "Overdue" : "Partial") : "Paid";
        const amountPaid = nextStatus === "Paid" ? row.amount_due : 0;
        return {
          ...row,
          payment_status: nextStatus,
          amount_paid: amountPaid,
          balance: nextStatus === "Paid" ? 0 : row.amount_due,
        };
      }),
    );
    setToast("Status changed in this demo session only.");
  };

  if (!portfolio && loading) {
    return <div className="screen-loading"><LoaderCircle className="spin" /> Preparing Lyntica BI…</div>;
  }

  if (error && !portfolio) {
    return (
      <div className="screen-error">
        <Building2 size={30} />
        <h1>Could not load Lyntica BI</h1>
        <p>{error}</p>
        <p>Start the FastAPI service on port 8000, then refresh.</p>
      </div>
    );
  }

  const data = portfolio!;
  const kpis = dashboard.kpis;
  const chartRows = data.monthly_breakdown.map((item) => ({
    ...item,
    month: item.month,
  }));
  const utilityRatio = kpis.utility_recovery_ratio;

  return (
    <div className={`app-shell ${dark ? "dark" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Building2 size={20} /></div>
          <div><strong>lyntica</strong><small>PROPERTY INTELLIGENCE</small></div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <button className="nav-item active"><LayoutDashboard size={17} /> Overview</button>
        <button className="nav-item" onClick={() => document.getElementById("ledger")?.scrollIntoView({ behavior: "smooth" })}>
          <Users size={17} /> Tenant ledger
        </button>
        <button className="nav-item" onClick={() => setCopilotOpen(true)}><Sparkles size={17} /> AI Co-Pilot <span className="nav-new">NEW</span></button>
        <div className="nav-caption portfolio-caption">PORTFOLIO</div>
        <button className="nav-item"><Home size={17} /> Properties</button>
        <button className="nav-item"><Wallet size={17} /> Collections</button>
        <button className="nav-item"><Activity size={17} /> Reports</button>
        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon"><CircleHelp size={17} /></div>
            <strong>Need a hand?</strong>
            <span>Explore the demo workspace</span>
            <button onClick={() => setCopilotOpen(true)}>Ask Lyntica <ArrowUpRight size={13} /></button>
          </div>
          <div className="profile">
            <div className="avatar">MK</div>
            <div><strong>Murtaza Khan</strong><small>Portfolio admin</small></div>
            <MoreHorizontal size={18} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="slash">/</span><strong>Executive overview</strong></div>
          <div className="top-actions">
            <label className="agency-switch">
              <Building2 size={15} />
              <select value={filters.agency} onChange={(event) => setFilter("agency", event.target.value)}>
                {data.agencies.map((agency) => <option key={agency}>{agency}</option>)}
              </select>
              <ChevronDown size={13} />
            </label>
            <span className="top-divider" />
            <button className="icon-button" aria-label="Toggle dark mode" onClick={() => setDark((value) => !value)}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button className="notification-button" onClick={() => setToast("You’re all caught up.")} aria-label="Notifications">
              <span />
              <Activity size={17} />
            </button>
            <div className="avatar top-avatar">MK</div>
          </div>
        </header>

        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> PORTFOLIO ANALYTICS <span className="eyebrow-date"><CalendarDays size={13} /> {filters.month}</span></div>
              <h1>Executive overview</h1>
              <p>Portfolio performance, collections and tenant health at a glance.</p>
            </div>
            <div className="heading-actions">
              <span className="demo-pill"><span /> DEMO DATA</span>
              <button className="button button-outline" onClick={exportExcel}><ArrowDownToLine size={15} /> Export report</button>
              <button className="button button-primary" onClick={() => setCopilotOpen(true)}><Sparkles size={15} /> Ask Lyntica</button>
            </div>
          </div>

          <section className="filter-bar">
            <div className="filter-title"><Filter size={15} /><span>FILTERS</span></div>
            <FilterSelect label="CITY" value={filters.city} options={["All", ...data.cities]} onChange={(value) => setFilter("city", value)} />
            <FilterSelect label="PROPERTY TYPE" value={filters.property_type} options={["All", ...data.property_types]} onChange={(value) => setFilter("property_type", value)} />
            <FilterSelect label="BILLING MONTH" value={filters.month} options={["All", ...data.months]} onChange={(value) => setFilter("month", value)} />
            <FilterSelect label="PAYMENT STATUS" value={filters.payment_status} options={["All", "Paid", "Partial", "Overdue", "Critical"]} onChange={(value) => setFilter("payment_status", value)} />
            <button className="clear-filter" onClick={() => setFilters({ ...filters, city: "All", property_type: "All", month: "October 2026", payment_status: "All" })}>Reset</button>
          </section>

          <div className="demo-note"><ShieldCheck size={14} /> Demo portfolio is preloaded with fictional Pakistani properties. Ledger edits are temporary and reset on refresh.</div>

          <section className="kpi-grid">
            <KpiCard label="MONTHLY RENT BILLED" value={money(kpis.billed)} change="Across selected portfolio" icon={<Wallet size={17} />} accent="green" foot={<><span className="kpi-bar green-bar" /> Rent + utilities + arrears</>} />
            <KpiCard label="COLLECTED THIS PERIOD" value={money(kpis.collected)} change={`${money(kpis.pending)} still outstanding`} icon={<ArrowDownToLine size={17} />} accent="blue" foot={<><span className="positive-dot" /> Payment received</>} />
            <KpiCard label="COLLECTION EFFICIENCY" value={`${kpis.collection_efficiency}%`} change="Collected / billed" icon={<Activity size={17} />} accent="purple" foot={<div className="mini-progress"><span style={{ width: `${kpis.collection_efficiency}%` }} /></div>} />
            <KpiCard label="ACTIVE OCCUPANCY" value={`${kpis.occupancy_rate}%`} change={`${rows.filter((row) => row.occupied).length} occupied ledger units`} icon={<Home size={17} />} accent="orange" foot={<><span className="kpi-bar orange-bar" /> Portfolio occupancy</>} />
            <KpiCard label="UTILITY RECOVERY" value={`${utilityRatio}%`} change="Utilities recovered to date" icon={<Activity size={17} />} accent="teal" foot={<><span className="kpi-bar teal-bar" /> Electricity · gas · water</>} />
          </section>

          <section className="chart-grid">
            <div className="panel revenue-panel">
              <div className="panel-heading">
                <div><h2>Revenue composition</h2><p>Monthly billed breakdown · PKR</p></div>
                <button className="panel-menu" aria-label="Chart options"><MoreHorizontal size={18} /></button>
              </div>
              <div className="chart-legend">
                <LegendDot color="#17a77a" label="Base rent" />
                <LegendDot color="#3b82f6" label="Electricity" />
                <LegendDot color="#8b77e8" label="Gas" />
                <LegendDot color="#f0a63c" label="Water" />
                <LegendDot color="#ea7082" label="Arrears" />
              </div>
              <div className="chart-wrap revenue-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartRows} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rentFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#17a77a" stopOpacity={0.19} /><stop offset="95%" stopColor="#17a77a" stopOpacity={0} /></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--grid)" />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 10 }} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
                    <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", background: "var(--panel)", color: "var(--text)" }} />
                    <Area type="monotone" dataKey="rent" name="Base rent" stackId="1" stroke="#17a77a" fill="url(#rentFill)" strokeWidth={2.5} />
                    <Area type="monotone" dataKey="electricity" name="Electricity" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.8} />
                    <Area type="monotone" dataKey="gas" name="Gas" stackId="1" stroke="#8b77e8" fill="#8b77e8" fillOpacity={0.78} />
                    <Area type="monotone" dataKey="water" name="Water" stackId="1" stroke="#f0a63c" fill="#f0a63c" fillOpacity={0.85} />
                    <Area type="monotone" dataKey="arrears" name="Arrears" stackId="1" stroke="#ea7082" fill="#ea7082" fillOpacity={0.82} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-footnote"><span className="chart-foot-icon"><Activity size={13} /></span> Utility and arrears values shown from loaded demo ledgers</div>
            </div>

            <div className="panel collection-panel">
              <div className="panel-heading">
                <div><h2>Collection health</h2><p>Tenant payment aging</p></div>
                <span className="small-period">THIS PERIOD <ChevronDown size={12} /></span>
              </div>
              <div className="donut-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={dashboard.aging} dataKey="value" nameKey="name" innerRadius={66} outerRadius={88} paddingAngle={4} stroke="none" cornerRadius={5}>
                      {dashboard.aging.map((entry, index) => <Cell key={entry.name} fill={agingColors[index]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} tenants`, "Accounts"]} contentStyle={{ borderRadius: 10, border: "1px solid var(--border)", background: "var(--panel)", color: "var(--text)" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center"><strong>{dashboard.tenants}</strong><span>tenants</span></div>
              </div>
              <div className="aging-list">
                {dashboard.aging.map((entry, index) => (
                  <div className="aging-row" key={entry.name}>
                    <span className="aging-label"><i style={{ backgroundColor: agingColors[index] }} />{entry.name}</span>
                    <strong>{entry.value}</strong>
                  </div>
                ))}
              </div>
              <div className="collection-bottom"><span>Open balance</span><strong>{money(kpis.pending)}</strong></div>
            </div>
          </section>

          <section className="panel yield-panel">
            <div className="panel-heading">
              <div><h2>Portfolio yield by area</h2><p>Estimated annual rental yield · selected portfolio</p></div>
              <span className="chart-tag"><Activity size={13} /> GROSS YIELD</span>
            </div>
            <div className="yield-grid">
              {data.yield_by_society.slice(0, 7).map((item) => (
                <div className="yield-item" key={item.society}>
                  <div className="yield-top"><span>{item.society}</span><strong>{item.yield}%</strong></div>
                  <div className="yield-track"><span style={{ width: `${Math.min(item.yield / 8 * 100, 100)}%` }} /></div>
                </div>
              ))}
              {!data.yield_by_society.length && <span className="empty-chart">No area yield data for these filters.</span>}
            </div>
          </section>

          <section className="panel ledger-panel" id="ledger">
            <div className="ledger-heading">
              <div><div className="ledger-title-line"><h2>Tenant ledger</h2><span className="count-badge">{visibleRows.length}</span></div><p>Search, review and manage monthly tenant accounts.</p></div>
              <div className="ledger-actions">
                <label className="search-box"><Search size={15} /><input placeholder="Search tenant, unit, area…" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>⌘ K</kbd></label>
                <button className="button button-outline compact" onClick={exportExcel}><Download size={14} /> Export XLSX</button>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr>
                  <SortableHeader label="TENANT / UNIT" sortKey="tenant_name" sortBy={sortBy} onSort={(key) => { setSortBy(key); setSortAscending((current) => sortBy === key ? !current : true); }} />
                  <SortableHeader label="AREA" sortKey="city" sortBy={sortBy} onSort={(key) => { setSortBy(key); setSortAscending((current) => sortBy === key ? !current : true); }} />
                  <SortableHeader label="BILLED" sortKey="amount_due" sortBy={sortBy} onSort={(key) => { setSortBy(key); setSortAscending((current) => sortBy === key ? !current : true); }} />
                  <SortableHeader label="COLLECTED" sortKey="amount_paid" sortBy={sortBy} onSort={(key) => { setSortBy(key); setSortAscending((current) => sortBy === key ? !current : true); }} />
                  <SortableHeader label="OUTSTANDING" sortKey="balance" sortBy={sortBy} onSort={(key) => { setSortBy(key); setSortAscending((current) => sortBy === key ? !current : true); }} />
                  <th>STATUS</th><th className="actions-head">ACTIONS</th>
                </tr></thead>
                <tbody>
                  {visibleRows.map((row) => (
                    <tr key={row.id}>
                      <td><div className="tenant-cell"><div className={`tenant-avatar avatar-${row.id % 5}`}>{row.tenant_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div><strong>{row.tenant_name}</strong><span>{row.unit}</span></div></div></td>
                      <td><strong className="city-name">{row.city}</strong><span className="cell-sub">{row.society} · {row.property_type}</span></td>
                      <td className="numeric-cell">{money(row.amount_due)}</td>
                      <td className="numeric-cell">{money(row.amount_paid)}</td>
                      <td className={`numeric-cell ${row.balance ? "balance-value" : ""}`}>{money(row.balance)}</td>
                      <td><StatusBadge row={row} /></td>
                      <td><div className="row-actions">
                        <button title="Toggle demo payment status" aria-label={`Toggle ${row.tenant_name} status`} className="action-button check-action" onClick={() => toggleStatus(row.id)}><Check size={15} /></button>
                        <button title={row.balance ? "Generate payment reminder" : "No outstanding balance"} aria-label={`Remind ${row.tenant_name}`} className="action-button" disabled={!row.balance} onClick={() => { setReminderRow(row); setReminder(""); setReminderMode(""); }}><MessageCircle size={15} /></button>
                        <button title="Download invoice challan" aria-label={`Download ${row.tenant_name} challan`} className="action-button" onClick={() => void downloadChallan(row).catch(() => setToast("PDF challan could not be generated."))}><FileText size={15} /></button>
                      </div></td>
                    </tr>
                  ))}
                  {!visibleRows.length && <tr><td className="empty-row" colSpan={7}>No tenants match the selected filters.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Showing <strong>{visibleRows.length ? 1 : 0}–{visibleRows.length}</strong> of <strong>{rows.length}</strong> results</span><button onClick={exportExcel}><ArrowDownToLine size={13} /> Export filtered ledger</button></div>
          </section>
          <footer className="page-footer"><span>LYNTICA BI <i /> Portfolio operations, made clearer.</span><span>Demo workspace · PKR <i /> Data resets on reload</span></footer>
        </div>
      </main>

      {copilotOpen && (
        <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCopilotOpen(false); }}>
          <aside className="copilot-drawer">
            <div className="drawer-heading"><div className="copilot-mark"><Sparkles size={17} /></div><div><strong>Lyntica Co-Pilot</strong><span>Portfolio intelligence</span></div><button className="icon-button" onClick={() => setCopilotOpen(false)} aria-label="Close Co-Pilot"><X size={18} /></button></div>
            <div className="copilot-welcome"><div className="copilot-orb"><Sparkles size={20} /></div><h2>Ask your portfolio anything.</h2><p>Get a quick read on collections, arrears and portfolio activity.</p></div>
            <div className="suggestion-list">
              <button onClick={() => setQuestion("Which tenants in DHA have arrears over PKR 50,000?")}><span>COLLECTIONS</span>Which tenants in DHA have arrears over PKR 50,000?<ArrowUpRight size={14} /></button>
              <button onClick={() => setQuestion("Summarize utility bills across the portfolio")}><span>PORTFOLIO</span>Summarize utility bills across the portfolio<ArrowUpRight size={14} /></button>
            </div>
            <form className="ask-form" onSubmit={(event) => void askCopilot(event)}>
              <label htmlFor="question">YOUR QUESTION</label>
              <textarea id="question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about arrears, rent collection or portfolio trends…" rows={3} />
              <div className="ask-form-bottom"><span><ShieldCheck size={13} /> Uses current dashboard filters</span><button disabled={asking || !question.trim()} aria-label="Ask question">{asking ? <LoaderCircle className="spin" size={16} /> : <Send size={15} />}</button></div>
            </form>
            {answer && <div className={`answer-card ${answerMode === "error" ? "answer-error" : ""}`}><div><Sparkles size={14} /> Lyntica insight <span>{answerMode === "llm" ? "AI" : "DEMO"}</span></div><p>{answer}</p></div>}
            <div className="drawer-disclaimer"><ShieldCheck size={14} /> Demo insights may use mock responses. Verify financial decisions against source records.</div>
          </aside>
        </div>
      )}

      {reminderRow && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setReminderRow(null); }}>
          <div className="reminder-modal">
            <div className="modal-heading"><div><div className="modal-icon"><MessageCircle size={17} /></div><h2>Payment reminder</h2><p>{reminderRow.tenant_name} · {reminderRow.unit}</p></div><button className="icon-button" onClick={() => setReminderRow(null)} aria-label="Close reminder"><X size={18} /></button></div>
            <div className="reminder-amount"><span>OUTSTANDING BALANCE</span><strong>{money(reminderRow.balance)}</strong><small>{reminderRow.month}</small></div>
            <div className="reminder-options">
              <label>Language<select value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Roman Urdu</option></select></label>
              <label>Tone<select value={tone} onChange={(event) => setTone(event.target.value)}><option value="polite">Polite</option><option value="firm">Firm</option><option value="formal">Formal</option></select></label>
            </div>
            {!reminder && <button className="button button-primary generate-button" disabled={reminding} onClick={() => void generateReminder()}>{reminding ? <LoaderCircle className="spin" size={15} /> : <Sparkles size={15} />} Generate reminder</button>}
            {reminder && <><div className="reminder-preview"><div className="preview-label">MESSAGE PREVIEW <span>{reminderMode === "llm" ? "AI GENERATED" : "DEMO TEMPLATE"}</span></div><p>{reminder}</p></div><div className="modal-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard.writeText(reminder).then(() => setToast("Reminder copied to clipboard.")).catch(() => setToast("Could not copy reminder.")); }}>Copy text</button><button className="button button-primary" onClick={openWhatsApp}><MessageCircle size={15} /> Open WhatsApp</button></div></>}
            <p className="modal-disclaimer">Review the message before sending. No messages are sent automatically.</p>
          </div>
        </div>
      )}

      {toast && <div className="toast"><Check size={15} />{toast}<button onClick={() => setToast("")} aria-label="Dismiss"><X size={14} /></button></div>}
      {loading && <div className="refresh-indicator"><LoaderCircle size={13} className="spin" /> Updating filters</div>}
    </div>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="filter-select"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={13} /></label>;
}

function KpiCard({ label, value, change, icon, accent, foot }: { label: string; value: string; change: string; icon: React.ReactNode; accent: string; foot: React.ReactNode }) {
  return <div className={`kpi-card accent-${accent}`}><div className="kpi-top"><span>{label}</span><i>{icon}</i></div><strong className="kpi-value">{value}</strong><div className="kpi-change">{change}</div><div className="kpi-foot">{foot}</div></div>;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return <span className="legend-item"><i style={{ background: color }} />{label}</span>;
}

function SortableHeader({ label, sortKey, sortBy, onSort }: { label: string; sortKey: keyof LedgerRow; sortBy: keyof LedgerRow; onSort: (key: keyof LedgerRow) => void }) {
  return <th><button className="sort-header" onClick={() => onSort(sortKey)}>{label}<ArrowDownUp size={11} className={sortBy === sortKey ? "sort-active" : ""} /></button></th>;
}

function StatusBadge({ row }: { row: LedgerRow }) {
  if (row.payment_status === "Paid") return <span className="status-badge paid"><i /> Paid</span>;
  if (row.days_overdue > 30 && row.balance) return <span className="status-badge critical"><i /> Critical</span>;
  if (row.payment_status === "Partial") return <span className="status-badge partial"><i /> Partial</span>;
  return <span className="status-badge overdue"><i /> Overdue</span>;
}
