"use client";

// AdminAccounts — developer-only provisioning of dashboard admins.
//
// A dashboard admin is a Supabase Auth login plus a row in spring_userauth.
// This page creates both together, lets a developer change the login email or
// reset the password, and remove the admin again. The matching API route
// (/api/admin-accounts) re-checks requireDevCaller for every operation, so
// hiding the sidebar entry is convenience — not the security boundary.

import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { supabase } from "../supabaseClient.js";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  RiShieldUserLine,
  RiShieldCheckLine,
  RiAddLine,
  RiSearchLine,
  RiEditLine,
  RiDeleteBinLine,
  RiLockPasswordLine,
  RiEyeLine,
  RiEyeOffLine,
  RiMailLine,
  RiUserLine,
  RiErrorWarningLine,
  RiCloseLine,
  RiInboxLine,
  RiLoader4Line,
  RiRefreshLine,
} from "react-icons/ri";
import "../styles/AdminPages.css";
import { fetchAuthRoles, isDev } from "../utils/authUtils";
import { logAction } from "../api/auditLog.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm = { name: "", email: "", password: "", confirm: "" };

const fmtDate = (value) => {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const fmtDateTime = (value) => {
  if (!value) return "Never";
  try {
    return new Date(value).toLocaleString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
};

const initialsOf = (name, email) => {
  const label = String(name || email || "?").trim();
  const parts = label.split(/[\s@._-]+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("") || "?";
};

export default function AdminAccounts() {
  const [user, setUser] = useState(null);
  const [roles, setRoles] = useState({ adminEmails: [], devEmails: [] });
  const [ready, setReady] = useState(false);

  const [admins, setAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const [confirm, setConfirm] = useState(null); // { admin, busy }

  const email = user?.user_metadata?.email || user?.email || "";
  const allowed = isDev(email, roles.devEmails);
  const actorRole = "super_admin";

  useEffect(() => {
    let alive = true;
    const init = async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (!alive) return;
        setUser(currentUser);
        const nextRoles = await fetchAuthRoles(supabase);
        if (alive) setRoles(nextRoles);
      } catch (e) {
        console.error(e);
      } finally {
        if (alive) setReady(true);
      }
    };
    init();
    return () => { alive = false; };
  }, []);

  const api = async (url, method, body) => {
    const { data: { session: sess } } = await supabase.auth.getSession();
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sess?.access_token || ""}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
    return json;
  };

  const load = async () => {
    setLoadingAdmins(true);
    setLoadError("");
    try {
      const json = await api("/api/admin-accounts", "GET");
      setAdmins(Array.isArray(json.admins) ? json.admins : []);
    } catch (e) {
      console.error(e);
      setLoadError(e.message);
      toast.error("Could not load admins: " + e.message);
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => {
    if (allowed) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return admins;
    return admins.filter(
      (a) => String(a.name || "").toLowerCase().includes(q) || String(a.email || "").toLowerCase().includes(q)
    );
  }, [admins, search]);

  const withLogin = admins.filter((a) => a.hasLogin).length;
  const missingLogin = admins.length - withLogin;

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowPassword(false);
    setFormOpen(true);
  };

  const openEdit = (admin) => {
    setEditing(admin);
    setForm({ name: admin.name || "", email: admin.email || "", password: "", confirm: "" });
    setShowPassword(false);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  const handleSave = async () => {
    const cleanEmail = form.email.trim().toLowerCase();
    const password = form.password || "";
    const name = form.name.trim();

    if (!EMAIL_RE.test(cleanEmail)) {
      toast.error("Enter a valid email address");
      return;
    }
    if (!editing || password) {
      if (password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }
      if (password !== form.confirm) {
        toast.error("The two passwords do not match");
        return;
      }
    }

    setSaving(true);
    try {
      if (editing) {
        const payload = {
          email: editing.email,
          newEmail: cleanEmail,
          name,
          ...(password ? { password } : {}),
        };
        const json = await api("/api/admin-accounts", "PATCH", payload);
        logAction(supabase, {
          email, role: actorRole, action: "admin_update", targetTable: "spring_userauth",
          recordId: cleanEmail, details: { before: editing.email, after: cleanEmail, passwordChanged: !!password },
        });
        toast.success("Admin account updated");
        if (json.warning) toast.warn(json.warning);
      } else {
        await api("/api/admin-accounts", "POST", { email: cleanEmail, password, name });
        logAction(supabase, {
          email, role: actorRole, action: "admin_add", targetTable: "spring_userauth",
          recordId: cleanEmail, details: { email: cleanEmail, name },
        });
        toast.success("Admin account created");
      }
      setFormOpen(false);
      await load();
    } catch (e) {
      console.error(e);
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm?.admin) return;
    setConfirm((c) => (c ? { ...c, busy: true } : c));
    try {
      const target = confirm.admin;
      const json = await api("/api/admin-accounts", "DELETE", { email: target.email });
      logAction(supabase, {
        email, role: actorRole, action: "admin_delete", targetTable: "spring_userauth",
        recordId: target.email, details: { name: target.name, loginDeleted: json.loginDeleted },
      });
      toast.success(
        json.loginDeleted
          ? "Admin removed and login deleted"
          : "Admin access removed — the shared staff/secretary login was kept"
      );
      setConfirm(null);
      await load();
    } catch (e) {
      console.error(e);
      toast.error(e.message);
      setConfirm((c) => (c ? { ...c, busy: false } : c));
    }
  };

  if (!ready) {
    return (
      <>
        <ToastContainer />
        <div className="ap-loading">
          <div className="ap-spinner" />
          <div>Verifying credentials...</div>
        </div>
      </>
    );
  }

  if (!allowed) {
    return (
      <>
        <ToastContainer />
        <div className="ap-denied">
          <RiErrorWarningLine />
          <h2>Not authorised</h2>
          <p>Admin account management is limited to developers (devauth users).</p>
          <button className="ap-btn ghost" onClick={() => (window.location.href = "/home")}>
            Back to Dashboard
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <ToastContainer />
      <div className="ap-page">
        <div className="ap-head">
          <div>
            <h1 className="ap-title">
              <span className="ap-title-ic blue"><RiShieldUserLine /></span>
              Admin Accounts
            </h1>
            <p className="ap-sub">
              Create dashboard admins with their email and password, update their login, or remove access.
            </p>
          </div>
          <div className="ap-actions">
            <span className="ap-pill blue"><RiShieldCheckLine /> Developer only</span>
            <button className="ap-btn primary" onClick={openCreate}>
              <RiAddLine /> New Admin
            </button>
          </div>
        </div>

        <div className="ap-stats">
          <div className="ap-stat">
            <span className="k">Total admins</span>
            <span className="v blue">{admins.length}</span>
          </div>
          <div className="ap-stat">
            <span className="k">Login ready</span>
            <span className="v">{withLogin}</span>
          </div>
          <div className="ap-stat">
            <span className="k">Missing login</span>
            <span className="v amber">{missingLogin}</span>
          </div>
        </div>

        <div className="ap-toolbar">
          <div className="ap-search">
            <RiSearchLine />
            <input
              type="text"
              placeholder="Search by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ap-input"
            />
          </div>
          <button className="ap-btn ghost" onClick={load} disabled={loadingAdmins}>
            <RiRefreshLine /> Refresh
          </button>
        </div>

        {loadError && (
          <div className="ap-hint" style={{ margin: "0 0 10px", display: "flex", alignItems: "center", gap: 6, color: "#a13834" }}>
            <RiErrorWarningLine /> {loadError}
          </div>
        )}

        {loadingAdmins ? (
          <div className="ap-loading">
            <div className="ap-spinner" />
            <div>Loading admins...</div>
          </div>
        ) : (
          <div className="ap-card">
            <div className="ap-card-head">
              <span className="ic blue"><RiShieldUserLine /></span>
              Dashboard Admins
              <span className="ap-card-sub">{filtered.length} shown of {admins.length} total</span>
            </div>
            {filtered.length === 0 ? (
              <div className="ap-empty">
                <RiInboxLine /> {admins.length ? "No admins match your search." : "No admin accounts yet — create the first one."}
              </div>
            ) : (
              <div className="ap-tablewrap">
                <table className="ap-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Admin</th>
                      <th>Login</th>
                      <th>Created</th>
                      <th>Last sign in</th>
                      <th style={{ minWidth: 200 }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((admin, i) => (
                      <tr key={admin.email}>
                        <td className="ap-num">{i + 1}</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span
                              aria-hidden="true"
                              style={{
                                width: 36, height: 36, borderRadius: "50%", flex: "0 0 auto",
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                fontWeight: 800, fontSize: 13, color: "#fff",
                                background: "linear-gradient(120deg, #1c5eb8, #4e9f38)",
                              }}
                            >
                              {initialsOf(admin.name, admin.email)}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700 }}>{admin.name || "—"}</div>
                              <div className="ap-hint" style={{ margin: 0 }}>{admin.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {admin.hasLogin ? (
                            <span className="ap-badge ok"><RiShieldCheckLine /> Active login</span>
                          ) : (
                            <span className="ap-badge warn"><RiErrorWarningLine /> No login</span>
                          )}
                        </td>
                        <td>{fmtDate(admin.createdAt)}</td>
                        <td>{fmtDateTime(admin.lastSignInAt)}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button className="ap-btn sm ghost" onClick={() => openEdit(admin)}>
                              <RiEditLine /> Edit
                            </button>
                            <button
                              className="ap-btn sm ghost"
                              style={{ color: "#a13834" }}
                              onClick={() => setConfirm({ admin, busy: false })}
                            >
                              <RiDeleteBinLine /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / edit admin */}
      <Modal show={formOpen} onHide={closeForm} centered contentClassName="ap-modal-content">
        <Modal.Header className="ap-modal-head blue" closeButton closeVariant="white">
          <Modal.Title style={{ fontSize: "1.05rem", fontWeight: 800 }}>
            {editing ? `Edit ${editing.name || editing.email}` : "New Admin Account"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="ap-modal-body">
          <div className="ap-form-grid">
            <div className="ap-field" style={{ gridColumn: "1 / -1" }}>
              <label className="ap-label">Full Name</label>
              <div style={{ position: "relative" }}>
                <RiUserLine style={{ position: "absolute", left: 12, top: 12, opacity: 0.55 }} />
                <input
                  className="ap-input"
                  style={{ paddingLeft: 36 }}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Mrs. Jane Doe"
                />
              </div>
              <span className="ap-hint">Optional — shown beside the email in this list.</span>
            </div>

            <div className="ap-field" style={{ gridColumn: "1 / -1" }}>
              <label className="ap-label">Email Address *</label>
              <div style={{ position: "relative" }}>
                <RiMailLine style={{ position: "absolute", left: 12, top: 12, opacity: 0.55 }} />
                <input
                  className="ap-input"
                  style={{ paddingLeft: 36 }}
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="admin@springschool.com"
                  autoComplete="off"
                />
              </div>
              {editing && (
                <span className="ap-hint">Changing this also changes the email used to sign in to the dashboard.</span>
              )}
            </div>

            <div className="ap-field">
              <label className="ap-label">
                {editing ? "New Password" : "Password *"}
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ position: "relative", flex: 1 }}>
                  <RiLockPasswordLine style={{ position: "absolute", left: 12, top: 12, opacity: 0.55 }} />
                  <input
                    className="ap-input"
                    style={{ paddingLeft: 36, paddingRight: 38 }}
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={editing ? "Leave blank to keep current" : "At least 6 characters"}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                    style={{ position: "absolute", right: 6, top: 6, border: 0, background: "transparent", padding: 6, cursor: "pointer", color: "inherit" }}
                  >
                    {showPassword ? <RiEyeOffLine /> : <RiEyeLine />}
                  </button>
                </div>
              </div>
              {editing && <span className="ap-hint">Leave blank to keep the existing password.</span>}
            </div>

            <div className="ap-field">
              <label className="ap-label">Confirm Password {(!editing || form.password) ? "*" : ""}</label>
              <input
                className="ap-input"
                type={showPassword ? "text" : "password"}
                value={form.confirm}
                onChange={(e) => setForm({ ...form, confirm: e.target.value })}
                placeholder="Re-enter the password"
                autoComplete="new-password"
                disabled={!!editing && !form.password}
              />
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer className="ap-modal-foot">
          <button className="ap-btn ghost" onClick={closeForm} disabled={saving}>
            <RiCloseLine /> Cancel
          </button>
          <button className="ap-btn primary" onClick={handleSave} disabled={saving}>
            {saving ? <><RiLoader4Line /> Saving...</> : editing ? "Save Changes" : "Create Admin"}
          </button>
        </Modal.Footer>
      </Modal>

      {/* Delete confirmation */}
      <Modal show={!!confirm} onHide={() => !confirm?.busy && setConfirm(null)} centered contentClassName="ap-modal-content">
        {confirm && (
          <>
            <Modal.Header className="ap-modal-head red" closeButton closeVariant="white">
              <Modal.Title style={{ fontSize: "1.05rem", fontWeight: 800 }}>
                <RiErrorWarningLine /> Delete admin?
              </Modal.Title>
            </Modal.Header>
            <Modal.Body className="ap-modal-body">
              <p style={{ marginTop: 0 }}>
                Remove dashboard access for <strong>{confirm.admin.name || confirm.admin.email}</strong>?
              </p>
              <p className="ap-hint" style={{ marginBottom: 0 }}>
                Their admin role is deleted and their login is removed. If the same email is also used for the
                staff or secretary portal, that login is kept and only the admin role is removed.
              </p>
            </Modal.Body>
            <Modal.Footer className="ap-modal-foot">
              <button className="ap-btn ghost" onClick={() => setConfirm(null)} disabled={confirm.busy}>
                <RiCloseLine /> Cancel
              </button>
              <button className="ap-btn red" onClick={handleDelete} disabled={confirm.busy}>
                {confirm.busy ? <><RiLoader4Line /> Deleting...</> : <><RiDeleteBinLine /> Delete Admin</>}
              </button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </>
  );
}
