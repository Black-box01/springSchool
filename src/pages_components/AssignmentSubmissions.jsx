"use client";

// Admin-side "Assignment Submissions": view the work students have submitted
// against EVERY class/subject assignment in the school (not just the viewing
// admin's own). Mirrors the staff-portal Submissions page but is scoped to the
// whole school so the admin can audit and review any submission.
//
// Requires the spring_assignment_submissions table
// (src/api/spring_assignment_submissions_setup.sql) plus spring_assignments.
import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient.js";
import { logAction } from "../api/auditLog.js";
import { toast } from "react-toastify";
import {
  RiFileTextLine,
  RiSearchLine,
  RiRefreshLine,
  RiCheckLine,
  RiDownloadLine,
} from "react-icons/ri";
import "../styles/AdminPages.css";

// Canonical class label (mirrors src/utils/classOptions.js / the API route).
const CLASS_OPTIONS = [
  'Creche', 'PreNursery1', 'PreNursery2', 'Nursery 1', 'Nursery 2', 'Nursery 3',
  'Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6',
];
const canonClass = (v) => {
  if (!v) return '';
  const s = String(v).trim();
  const m = CLASS_OPTIONS.find((c) => c.toLowerCase().replace(/[^a-z0-9]/g, '') === s.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return m || s;
};

// One submission row with its own inline Show more/less answer toggle.
const SubmissionRow = ({ s, a, onReviewed }) => {
  const [expanded, setExpanded] = useState(false);
  const answer = s.submission_text || "";
  const list = Array.isArray(s.attachments) && s.attachments.length
    ? s.attachments
    : s.file_url ? [{ url: s.file_url, name: "attached file", type: "file" }] : [];
  return (
    <tr key={s.id}>
      <td><b>{s.student_name}</b></td>
      <td>{s.class || canonClass(a.class) || "—"}</td>
      <td>{s.subject || a.subject || "—"}</td>
      <td style={{ maxWidth: 340 }}>
        {answer ? (
          <span style={{ whiteSpace: "pre-wrap", display: "-webkit-box", overflow: "hidden", WebkitLineClamp: expanded ? 999 : 3, WebkitBoxOrient: "vertical" }}>
            {expanded ? answer : (answer.length > 140 ? answer.slice(0, 140) + "…" : answer)}
          </span>
        ) : (
          <span className="ap-muted">—</span>
        )}
        {answer && answer.length > 140 && (
          <button
            className="ap-btn sm ghost"
            style={{ marginTop: 4, fontSize: "0.75rem", display: "block" }}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </td>
      <td>
        {list.length ? (
          <div className="d-flex flex-wrap gap-1" style={{ maxWidth: 220 }}>
            {list.map((att, i) =>
              att.type === "image" ? (
                <a key={att.url + i} href={att.url} target="_blank" rel="noopener noreferrer" title={att.name || "image"}>
                  <img src={att.url} alt={att.name || "image"} style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 6, border: "1px solid #e5e7eb", display: "block" }} />
                </a>
              ) : (
                <a key={att.url + i} className="ap-btn sm ghost" href={att.url} target="_blank" rel="noopener noreferrer" style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <RiDownloadLine /> {att.name || "Open"}
                </a>
              )
            )}
          </div>
        ) : (
          <span className="ap-muted">—</span>
        )}
      </td>
      <td>{s.submitted_at ? new Date(s.submitted_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
      <td><span className={"ap-badge " + (s.status === "reviewed" ? "info" : "neutral")}>{s.status || "submitted"}</span></td>
      <td className="text-end">
        {s.status !== "reviewed" && (
          <button className="ap-btn sm primary" onClick={() => onReviewed(s)}><RiCheckLine /> Reviewed</button>
        )}
      </td>
    </tr>
  );
};

export default function AssignmentSubmissions() {
  const [assignments, setAssignments] = useState([]);
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [termFilter, setTermFilter] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [aRes, sRes] = await Promise.all([
        supabase.from("spring_assignments").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("spring_assignment_submissions").select("*").order("submitted_at", { ascending: false }).limit(2000),
      ]);
      if (aRes.error) throw aRes.error;
      if (sRes.error) throw sRes.error;
      setAssignments(aRes.data || []);
      setSubs(sRes.data || []);
    } catch (e) {
      toast.error("Could not load submissions: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const asgById = useMemo(() => {
    const m = {};
    for (const a of assignments) m[a.id] = a;
    return m;
  }, [assignments]);

  const grouped = useMemo(() => {
    const byAsg = {};
    for (const s of subs) (byAsg[s.assignment_id] ||= []).push(s);
    const q = search.trim().toLowerCase();
    const cf = classFilter.trim();
    const sf = statusFilter.trim();
    return assignments
      .map((a) => {
        const rows = (byAsg[a.id] || []).filter((s) => {
          const hay = JSON.stringify(s).toLowerCase();
          if (q && !hay.includes(q)) return false;
          if (cf && canonClass(s.class || a.class) !== canonClass(cf)) return false;
          if (sf && String(s.status || "").toLowerCase() !== sf.toLowerCase()) return false;
          if (tf && s.term !== tf) return false;
          return true;
        });
        return { a, rows };
      })
      .filter((g) => g.rows.length);
  }, [subs, assignments, search, classFilter, statusFilter, termFilter]);

  const totalPending = useMemo(() => subs.filter((s) => s.status !== "reviewed").length, [subs]);

  const markReviewed = async (s) => {
    const { error } = await supabase
      .from("spring_assignment_submissions")
      .update({ status: "reviewed", updated_at: new Date().toISOString() })
      .eq("id", s.id);
    if (error) { toast.error(error.message); return; }
    const a = asgById[s.assignment_id];
    logAction(supabase, {
      action: "assignment_submission_review", targetTable: "spring_assignment_submissions",
      recordId: s.id, details: { student: s.student_name, assignment: a ? a.title : null, class: s.class || a?.class },
    });
    setSubs((list) => list.map((x) => (x.id === s.id ? { ...x, status: "reviewed" } : x)));
    toast.success(`Marked ${s.student_name}'s work reviewed.`);
  };

  if (loading) {
    return (
      <div className="ap-card"><div className="ap-loading"><div className="ap-spinner" /> Loading submissions…</div></div>
    );
  }

  return (
    <div>
      <div className="ap-head">
        <div>
          <h1 className="ap-title"><span className="ap-title-ic"><RiFileTextLine /></span>Assignment Submissions</h1>
          <p className="ap-sub">Student work submitted against every class/subject assignment in the school.</p>
        </div>
        <div className="ap-actions">
          <span className="ap-pill amber">{totalPending} to review</span>
          <span className="ap-pill blue">{subs.length} total</span>
        </div>
      </div>

      <div className="ap-toolbar">
        <div className="ap-search">
          <RiSearchLine />
          <input className="ap-input" placeholder="Search by student, class, subject or assignment…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="ap-input" value={classFilter} onChange={(e) => setClassFilter(e.target.value)} style={{ maxWidth: 170 }}>
          <option value="">All classes</option>
          {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="ap-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ maxWidth: 150 }}>
          <option value="">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="reviewed">Reviewed</option>
        </select>
        <button className="ap-btn" onClick={load}><RiRefreshLine /> Refresh</button>
      </div>

      {grouped.length === 0 ? (
        <div className="ap-card"><div className="ap-empty">No submissions match the current filters.</div></div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {grouped.map(({ a, rows }) => (
            <div className="ap-card" key={a.id}>
              <div className="ap-card-head">
                <span>{a.title || "Untitled"}</span>
                <span className="ap-muted ms-auto" style={{ fontSize: "0.78rem" }}>
                  {[canonClass(a.class), a.subject, a.assignment_type && a.assignment_type !== "assignment" ? a.assignment_type : null].filter(Boolean).join(" · ")} · {rows.length} submission{rows.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="ap-tablewrap">
                <table className="ap-table">
                  <thead>
                    <tr>
                      <th>Student</th><th>Class</th><th>Subject</th><th>Answer</th><th>File</th>
                      <th>Submitted</th><th>Status</th><th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => (
                      <SubmissionRow key={s.id} s={s} a={a} onReviewed={markReviewed} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
