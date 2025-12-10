import React, { useEffect, useMemo, useState } from "react";
import { fetchEmails, ingestEmail } from "./api";
import "./styles.css";

import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Pie } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const day = 1000 * 60 * 60 * 24;
  const days = Math.floor(diffMs / day);
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return `${months} month${months > 1 ? "s" : ""} ago`;
}

const CATEGORY_CONFIG = [
  { key: "all", label: "All Mail", dot: "all" },
  { key: "starred", label: "Starred", dot: "starred" },
  { key: "urgent", label: "Urgent", dot: "urgent" },
  { key: "deadline", label: "Deadlines", dot: "deadlines" },
  { key: "bills", label: "Bills & Payments", dot: "bills" },
  { key: "college", label: "Work / College", dot: "work" },
  { key: "newsletter", label: "Newsletters", dot: "newsletters" },
  { key: "spam", label: "Spam", dot: "spam" },
];

// multiple demo emails so it doesn't look same every time
const DEMO_EMAILS = [
  {
    subject: "URGENT: Final Project Submission Deadline Extended",
    body: "Due to system maintenance, the final project submission deadline has been extended to 15 January 5 PM. Please upload your report before the new deadline.",
    from_email: "professor@college.edu",
    to_email: "you@example.com",
  },
  {
    subject: "Your January Electricity Bill – Due Feb 1st",
    body: "Your electricity bill for January 2024 is ready. Amount due: ₹1274.65. Please pay on or before 1 February to avoid late charges.",
    from_email: "billing@electric-company.com",
    to_email: "you@example.com",
  },
  {
    subject: "Your Amazon Order Has Shipped",
    body: "Hello, your order #123-456 has been shipped and will arrive on 10 December.",
    from_email: "shipment-tracking@amazon.in",
    to_email: "you@example.com",
  },
  {
    subject: "Netflix – New shows picked just for you",
    body: "Based on your viewing history, we think you'll love these new releases this weekend.",
    from_email: "info@mailer.netflix.com",
    to_email: "you@example.com",
  },
];

export default function App() {
  const [emails, setEmails] = useState([]);
  const [selectedEmailId, setSelectedEmailId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [theme, setTheme] = useState("dark");
  const [loading, setLoading] = useState(false);
  const [readIds, setReadIds] = useState([]);
  const [completedIds, setCompletedIds] = useState([]);
  const [starredIds, setStarredIds] = useState([]);
  const [error, setError] = useState("");

  // NEW: profile info (editable in Settings)
  const [profile, setProfile] = useState({
    name: "Student (Demo)",
    email: "you@example.com",
  });

  // NEW: state for Add Email form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEmail, setNewEmail] = useState({
    from_email: "",
    to_email: "you@example.com",
    subject: "",
    body: "",
  });

  // NEW: Settings & Analytics modals
  const [showSettings, setShowSettings] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    loadEmails();
  }, []);

  // whenever profile email changes, use it as default "to_email" in Add Email form
  useEffect(() => {
    setNewEmail((prev) => ({ ...prev, to_email: profile.email }));
  }, [profile.email]);

  async function loadEmails() {
    try {
      setLoading(true);
      const data = await fetchEmails(undefined, "priority");
      setEmails(data);
    } catch (e) {
      console.error(e);
      setError("Failed to load emails");
    } finally {
      setLoading(false);
    }
  }

  const selectedEmail = emails.find((e) => e.id === selectedEmailId) || null;

  const filteredEmails = useMemo(() => {
    let list = [...emails];

    // remove completed from main list
    list = list.filter((e) => !completedIds.includes(e.id));

    if (categoryFilter !== "all" && categoryFilter !== "starred") {
      list = list.filter((e) => e.category === categoryFilter);
    }
    if (categoryFilter === "starred") {
      list = list.filter((e) => starredIds.includes(e.id));
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(
        (e) =>
          e.subject.toLowerCase().includes(q) ||
          e.body.toLowerCase().includes(q) ||
          e.from_email.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => b.priority_score - a.priority_score);
    return list;
  }, [emails, completedIds, categoryFilter, searchTerm, starredIds]);

  // Analytics (used for cards + pie chart)
  const stats = useMemo(() => {
    const total = emails.length;
    const unread = emails.filter((e) => !readIds.includes(e.id)).length;
    const urgent = emails.filter(
      (e) => e.category === "urgent" || e.priority_score >= 0.8
    ).length;
    const deadlines = emails.filter((e) => e.has_deadline).length;
    const avgPriority =
      total === 0
        ? 0
        : Math.round(
            (emails.reduce((acc, e) => acc + e.priority_score, 0) / total) *
              100
          );

    return { total, unread, urgent, deadlines, avgPriority };
  }, [emails, readIds]);

  const pendingTasks = useMemo(
    () =>
      emails.filter(
        (e) =>
          !completedIds.includes(e.id) &&
          (e.tasks?.length || e.has_deadline)
      ),
    [emails, completedIds]
  );

  const completedTasks = useMemo(
    () => emails.filter((e) => completedIds.includes(e.id)),
    [emails, completedIds]
  );

  function handleSelectEmail(email) {
    setSelectedEmailId(email.id);
    setError("");
    setReadIds((prev) =>
      prev.includes(email.id) ? prev : [...prev, email.id]
    );
  }

  function toggleComplete(id) {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleStar(id) {
    setStarredIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // DEMO EMAIL: pick a random sample each time
  async function handleQuickDemoIngest() {
    try {
      setError("");
      setLoading(true);
      const randomSample =
        DEMO_EMAILS[Math.floor(Math.random() * DEMO_EMAILS.length)];
      // make demo go to current profile email
      await ingestEmail({ ...randomSample, to_email: profile.email });
      await loadEmails();
    } catch (e) {
      console.error(e);
      setError("Failed to ingest demo email");
    } finally {
      setLoading(false);
    }
  }

  // handle real email input
  async function handleAddEmail() {
    if (
      !newEmail.subject.trim() ||
      !newEmail.body.trim() ||
      !newEmail.from_email.trim() ||
      !newEmail.to_email.trim()
    ) {
      setError("Please fill all fields before saving.");
      return;
    }

    try {
      setError("");
      setLoading(true);
      await ingestEmail(newEmail);
      await loadEmails();
      setNewEmail({
        from_email: "",
        to_email: profile.email,
        subject: "",
        body: "",
      });
      setShowAddForm(false);
    } catch (e) {
      console.error(e);
      setError("Failed to save email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-root">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">✉️</div>
            <div>
              <div className="logo-text-title">SmartInbox</div>
              <div className="logo-text-sub">
                AI-powered · {profile.name}
              </div>
            </div>
          </div>
          <button
            className="theme-toggle-btn"
            onClick={() =>
              setTheme((t) => (t === "dark" ? "light" : "dark"))
            }
          >
            <span>{theme === "dark" ? "🌙" : "☀️"}</span>{" "}
            {theme === "dark" ? "Dark" : "Light"}
          </button>
        </div>

        <div className="sidebar-section-title">Categories</div>
        <ul className="category-list">
          {CATEGORY_CONFIG.map((cat) => {
            const count =
              cat.key === "all"
                ? emails.length
                : cat.key === "starred"
                ? starredIds.length
                : emails.filter((e) => e.category === cat.key).length;

            return (
              <li
                key={cat.key}
                className={
                  "category-item" +
                  (categoryFilter === cat.key ? " active" : "")
                }
                onClick={() => setCategoryFilter(cat.key)}
              >
                <span>
                  <span className={`category-dot ${cat.dot}`} />
                  {cat.label}
                </span>
                <span>{count}</span>
              </li>
            );
          })}
        </ul>

        <div className="sidebar-footer">
          <div
            className="sidebar-link"
            onClick={() => setShowSettings(true)}
          >
            ⚙️ Settings
          </div>
          <div
            className="sidebar-link"
            onClick={() => setShowAnalyticsModal(true)}
          >
            📊 Analytics & Reports
          </div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="main">
        {/* TOP ROW: stats + search + buttons */}
        <div className="top-row">
          <div className="stats-grid">
            <StatCard label="Total Emails" value={stats.total} />
            <StatCard label="Unread" value={stats.unread} />
            <StatCard label="Urgent" value={stats.urgent} />
            <StatCard label="Deadlines" value={stats.deadlines} />
            <StatCard
              label="Avg Priority"
              value={`${stats.avgPriority}%`}
              sub="based on AI score"
            />
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div className="search-bar">
              <span style={{ fontSize: 14 }}>🔍</span>
              <input
                className="search-input"
                placeholder="Search emails, tasks, or dates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button className="compose-btn" onClick={handleQuickDemoIngest}>
              + Demo Email
            </button>
            <button
              className="compose-btn"
              style={{ background: "#22c55e" }}
              onClick={() => setShowAddForm((v) => !v)}
            >
              + Add Email
            </button>
          </div>
        </div>

        {error && (
          <div style={{ color: "tomato", fontSize: 12, marginTop: 6 }}>
            {error}
          </div>
        )}

        {/* ADD EMAIL FORM */}
        {showAddForm && (
          <div
            style={{
              marginTop: 8,
              padding: 10,
              borderRadius: 12,
              border: "1px solid var(--border-subtle)",
              background: "var(--bg-soft)",
              fontSize: 13,
            }}
          >
            <div style={{ marginBottom: 6, fontWeight: 500 }}>
              Import a real email
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 8,
                marginBottom: 8,
              }}
            >
              <input
                placeholder="From (sender email)"
                style={{
                  padding: 6,
                  borderRadius: 6,
                  border: "1px solid var(--border-subtle)",
                  background: "transparent",
                  color: "var(--text)",
                  fontSize: 13,
                }}
                value={newEmail.from_email}
                onChange={(e) =>
                  setNewEmail({ ...newEmail, from_email: e.target.value })
                }
              />
              <input
                placeholder="To (your email)"
                style={{
                  padding: 6,
                  borderRadius: 6,
                  border: "1px solid var(--border-subtle)",
                  background: "transparent",
                  color: "var(--text)",
                  fontSize: 13,
                }}
                value={newEmail.to_email}
                onChange={(e) =>
                  setNewEmail({ ...newEmail, to_email: e.target.value })
                }
              />
              <input
                placeholder="Subject"
                style={{
                  gridColumn: "1 / span 2",
                  padding: 6,
                  borderRadius: 6,
                  border: "1px solid var(--border-subtle)",
                  background: "transparent",
                  color: "var(--text)",
                  fontSize: 13,
                }}
                value={newEmail.subject}
                onChange={(e) =>
                  setNewEmail({ ...newEmail, subject: e.target.value })
                }
              />
            </div>
            <textarea
              placeholder="Paste email body here..."
              rows={4}
              style={{
                width: "100%",
                padding: 6,
                borderRadius: 6,
                border: "1px solid var(--border-subtle)",
                background: "transparent",
                color: "var(--text)",
                resize: "vertical",
                fontSize: 13,
              }}
              value={newEmail.body}
              onChange={(e) =>
                setNewEmail({ ...newEmail, body: e.target.value })
              }
            />
            <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
              <button
                className="compose-btn"
                onClick={handleAddEmail}
                disabled={loading}
              >
                Save to SmartInbox
              </button>
              <button
                className="btn-outline"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* MAIN CONTENT ROW */}
        <div className="content-row">
          {/* Email list */}
          <section className="email-list">
            <div className="email-list-header">
              <span>
                {categoryFilter === "all"
                  ? "All Mail"
                  : CATEGORY_CONFIG.find((c) => c.key === categoryFilter)
                      ?.label}
              </span>
            </div>
            <div className="email-list-body">
              {loading && filteredEmails.length === 0 && (
                <div style={{ padding: 12, fontSize: 12 }}>
                  Loading emails...
                </div>
              )}
              {!loading && filteredEmails.length === 0 && (
                <div style={{ padding: 12, fontSize: 12 }}>
                  No emails to show. Try adding a demo or real email.
                </div>
              )}
              {filteredEmails.map((email) => {
                const isSelected = email.id === selectedEmailId;
                const isRead = readIds.includes(email.id);
                const isHigh = email.priority_score >= 0.8;
                const isLow = email.priority_score <= 0.4;

                return (
                  <div
                    key={email.id}
                    className={
                      "email-row" + (isSelected ? " selected" : "")
                    }
                    onClick={() => handleSelectEmail(email)}
                  >
                    <div className="email-row-top">
                      <div className="email-sender">
                        {email.from_email}
                        {!isRead && (
                          <span
                            style={{
                              fontSize: 10,
                              marginLeft: 6,
                              color: "#60a5fa",
                            }}
                          >
                            ●
                          </span>
                        )}
                      </div>
                      <div className="email-meta">
                        <span>{timeAgo(email.received_at)}</span>
                        <span
                          className={
                            "priority-pill" +
                            (isHigh ? " high" : isLow ? " low" : "")
                          }
                        >
                          {Math.round(email.priority_score * 100)}%
                        </span>
                      </div>
                    </div>
                    <div className="email-subject">
                      {email.subject}
                    </div>
                    <div className="email-preview">{email.summary}</div>
                    <div className="email-tags">
                      <span className="tag-pill">
                        {email.category || "other"}
                      </span>
                      {email.has_deadline && (
                        <span className="deadline-pill">
                          ⏰ deadline detected
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Email detail */}
          <section className="email-detail">
            {!selectedEmail ? (
              <div className="email-detail-empty">
                Select an email to view details
              </div>
            ) : (
              <>
                <div className="email-detail-header">
                  <div className="email-detail-subject">
                    {selectedEmail.subject}
                  </div>
                  <div className="email-detail-meta">
                    <div>
                      <strong>{selectedEmail.from_email}</strong> →{" "}
                      {selectedEmail.to_email}
                      <div style={{ fontSize: 11, marginTop: 2 }}>
                        {new Date(
                          selectedEmail.received_at
                        ).toLocaleString()}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div
                        className="priority-pill"
                        style={{ display: "inline-block" }}
                      >
                        Priority{" "}
                        {Math.round(
                          selectedEmail.priority_score * 100
                        )}
                        %
                      </div>
                      {selectedEmail.has_deadline && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--warning)",
                            marginTop: 4,
                          }}
                        >
                          ⏰ Deadline:{" "}
                          {selectedEmail.deadline
                            ? new Date(
                                selectedEmail.deadline
                              ).toLocaleString()
                            : "Detected"}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="detail-actions">
                    <button
                      className="btn-outline"
                      onClick={() => toggleStar(selectedEmail.id)}
                    >
                      {starredIds.includes(selectedEmail.id)
                        ? "★ Starred"
                        : "☆ Star"}
                    </button>
                    <button
                      className="btn-outline complete"
                      onClick={() => toggleComplete(selectedEmail.id)}
                    >
                      {completedIds.includes(selectedEmail.id)
                        ? "✓ Mark as pending"
                        : "✓ Mark as completed"}
                    </button>
                  </div>
                </div>
                <div className="email-detail-body">
                  {selectedEmail.tasks?.length > 0 && (
                    <div
                      style={{
                        marginBottom: 10,
                        padding: 8,
                        borderRadius: 10,
                        background: "rgba(15,23,42,0.9)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          marginBottom: 4,
                        }}
                      >
                        Extracted tasks ({selectedEmail.tasks.length})
                      </div>
                      <ul style={{ paddingLeft: 16, margin: 0 }}>
                        {selectedEmail.tasks.map((t, idx) => (
                          <li key={idx} style={{ fontSize: 12 }}>
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selectedEmail.body}
                </div>
              </>
            )}
          </section>

          {/* Tasks panel */}
          <section className="tasks-panel">
            <div className="tasks-panel-header">
              <span>Tasks & Deadlines</span>
              <span>
                {pendingTasks.length} pending ·{" "}
                {completedTasks.length} completed
              </span>
            </div>
            <div className="tasks-panel-body">
              <div className="tasks-section-title">Pending</div>
              {pendingTasks.length === 0 && (
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  No pending tasks detected.
                </div>
              )}
              {pendingTasks.map((e) => (
                <div key={e.id} className="task-item">
                  <div className="task-title">
                    {e.subject.length > 50
                      ? e.subject.slice(0, 50) + "..."
                      : e.subject}
                  </div>
                  <div className="task-meta">
                    <span className="task-badge">
                      {e.has_deadline ? "Deadline" : "Task"} ·{" "}
                      {e.category}
                    </span>
                    <span>{timeAgo(e.received_at)}</span>
                  </div>
                </div>
              ))}

              <div className="tasks-section-title">Completed</div>
              {completedTasks.length === 0 && (
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  No completed emails yet.
                </div>
              )}
              {completedTasks.map((e) => (
                <div key={e.id} className="task-item">
                  <div className="task-title">{e.subject}</div>
                  <div className="task-meta">
                    <span className="completed-label">✓ Completed</span>
                    <span>{timeAgo(e.received_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* SETTINGS MODAL */}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          profile={profile}
          onUpdateProfile={setProfile}
        />
      )}

      {/* ANALYTICS MODAL */}
      {showAnalyticsModal && (
        <AnalyticsModal
          onClose={() => setShowAnalyticsModal(false)}
          stats={stats}
          completedCount={completedTasks.length}
          urgentCount={stats.urgent}
          deadlinesCount={stats.deadlines}
          total={stats.total}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, sub }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value-row">
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

// SETTINGS MODAL WITH EDITABLE PROFILE
function SettingsModal({ onClose, profile, onUpdateProfile }) {
  const [draft, setDraft] = useState(profile);
  const [saved, setSaved] = useState(false);

  function handleSave() {
    onUpdateProfile(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="overlay">
      <div className="modal modal-wide">
        <div className="modal-header">
          <div>
            <div className="modal-title">Settings</div>
            <div className="modal-subtitle">
              Personal preferences & app info
            </div>
          </div>
          <button className="btn-outline" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-section">
          <div className="modal-section-title">Profile</div>
          <div className="modal-form-grid">
            <div className="modal-field">
              <label>Name</label>
              <input
                value={draft.name}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, name: e.target.value }))
                }
              />
            </div>
            <div className="modal-field">
              <label>Primary email</label>
              <input
                value={draft.email}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, email: e.target.value }))
                }
              />
            </div>
          </div>
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button className="compose-btn" onClick={handleSave}>
              Save profile
            </button>
            {saved && (
              <span style={{ fontSize: 11, color: "var(--success)" }}>
                ✓ Saved – used for default “To” address
              </span>
            )}
          </div>
        </div>

        <div className="modal-section">
          <div className="modal-section-title">Smart Inbox Settings</div>
          <ul className="modal-list">
            <li>• Prioritize urgent & deadline emails on top.</li>
            <li>• Extract tasks from emails and show them in Tasks panel.</li>
            <li>• Calculate AI priority score for each email.</li>
          </ul>
        </div>
        <div className="modal-section">
          <div className="modal-section-title">About</div>
          <div className="modal-row">
            <span>Version</span>
            <span>v1.0.0 (Prototype)</span>
          </div>
          <div className="modal-row">
            <span>Tech stack</span>
            <span>FastAPI · React · Python · ML rules</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ANALYTICS MODAL (BIGGER REPORT)
function AnalyticsModal({
  onClose,
  stats,
  completedCount,
  urgentCount,
  deadlinesCount,
  total,
}) {
  const unread = stats.unread;
  const readTotal = total - unread;
  const activeRead = Math.max(readTotal - completedCount, 0);

  const pieData = {
    labels: ["Unread", "Read", "Completed"],
    datasets: [
      {
        data: [unread, activeRead, completedCount],
        backgroundColor: ["#f97316", "#22c55e", "#3b82f6"],
        borderColor: ["#020617", "#020617", "#020617"],
        borderWidth: 2,
      },
    ],
  };

  const pieOptions = {
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: "#e5e7eb", boxWidth: 12, font: { size: 11 } },
      },
    },
  };

  return (
    <div className="overlay">
      <div className="modal modal-extra-wide">
        <div className="modal-header">
          <div>
            <div className="modal-title">Analytics & Reports</div>
            <div className="modal-subtitle">
              Snapshot of your SmartInbox activity
            </div>
          </div>
          <button className="btn-outline" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-section analytics-layout">
          <div className="analytics-left">
            <div className="modal-section-title">
              Overall email distribution
            </div>
            {total === 0 ? (
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                No emails yet. Add some demo/real emails to see analytics.
              </div>
            ) : (
              <div style={{ maxWidth: 360, margin: "4px auto 0" }}>
                <Pie data={pieData} options={pieOptions} />
              </div>
            )}
          </div>

          <div className="analytics-right">
            <div className="modal-section-title">Key metrics</div>
            <div className="analytics-grid">
              <Metric label="Total emails" value={total} />
              <Metric label="Unread" value={unread} />
              <Metric label="Completed" value={completedCount} />
              <Metric label="Urgent" value={urgentCount} />
              <Metric label="With deadlines" value={deadlinesCount} />
              <Metric
                label="Avg priority"
                value={`${stats.avgPriority}%`}
              />
            </div>

            <div className="modal-section" style={{ marginTop: 10 }}>
              <div className="modal-section-title">Insights</div>
              <ul className="modal-list">
                <li>
                  • You have <strong>{urgentCount}</strong> urgent emails and{" "}
                  <strong>{deadlinesCount}</strong> emails with deadlines.
                </li>
                <li>
                  • <strong>{completedCount}</strong> emails are marked as
                  completed tasks.
                </li>
                <li>
                  • Average AI priority score is{" "}
                  <strong>{stats.avgPriority}%</strong>.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="metric-card">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
    </div>
  );
}
