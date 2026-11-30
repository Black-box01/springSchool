"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Container, Row, Col, Card, Button, Form, Spinner, Modal } from "react-bootstrap";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  RiDownloadLine,
  RiKeyLine,
  RiRefreshLine,
  RiSearchLine,
  RiShieldCheckLine,
} from "react-icons/ri";
import { supabase } from "../supabaseClient.js";
import { fetchAuthRoles, isAdmin, isDev } from "../utils/authUtils";

const SCHOOL_NAME = "Spring Montessori School";
const DEV_SUPPORT_EMAIL = "rhemaexpertsolutions@gmail.com";
const CARD_W_MM = 85.6;
const CARD_H_MM = 54;
const CARD_W = `${CARD_W_MM}mm`;
const CARD_H = `${CARD_H_MM}mm`;
const PAGE_SIZE = 250;
const GRID_SIZE = 12;

const STUDENT_PORTAL_URL = "https://student.springmontessorischool.com";

const pinOf = (student) => String(student?.token || "").trim().toUpperCase();
const fileSafe = (value) =>
  String(value || "card").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "card";

const nameSize = (value) => {
  const length = String(value || "").length;
  if (length > 30) return "2.3mm";
  if (length > 22) return "2.7mm";
  return "3.1mm";
};

const pinSize = (value) => {
  const length = String(value || "").length;
  if (length > 14) return "3.8mm";
  if (length > 10) return "4.8mm";
  if (length > 7) return "5.8mm";
  return "7mm";
};

const styles = {
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: "2.8mm",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    background: "#ffffff",
    color: "#101828",
    border: "0.3mm solid #d0d5dd",
    boxShadow: "0 2mm 5mm rgba(16, 24, 40, 0.16)",
    fontFamily: "Arial, Helvetica, sans-serif",
    position: "relative",
  },
  topAccent: {
    height: "1.2mm",
    flex: "0 0 1.2mm",
    background: "linear-gradient(90deg, #001453 0%, #0049b5 62%, #f4b400 100%)",
  },
  layout: {
    flex: 1,
    minHeight: 0,
    display: "flex",
  },
  main: {
    width: "60mm",
    padding: "2.5mm 3.5mm 2mm",
    display: "flex",
    flexDirection: "column",
    gap: "1.4mm",
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: "2.5mm",
    minHeight: "9mm",
  },
  logo: {
    height: "9mm",
    width: "auto",
    flex: "0 0 auto",
    objectFit: "contain",
  },
  schoolName: {
    fontSize: "3.1mm",
    lineHeight: 1.08,
    fontWeight: 800,
    color: "#001453",
    letterSpacing: "-0.05mm",
  },
  cardTitle: {
    marginTop: "0.8mm",
    fontSize: "1.85mm",
    lineHeight: 1.2,
    fontWeight: 800,
    letterSpacing: "0.28mm",
    color: "#b77900",
    textTransform: "uppercase",
  },
  studentRow: {
    display: "grid",
    gridTemplateColumns: "1.65fr 1fr",
    gap: "2mm",
  },
  infoBlock: {
    minWidth: 0,
    padding: "1.1mm 1.5mm",
    background: "#f4f7fc",
    borderLeft: "0.7mm solid #f4b400",
    borderRadius: "0 1.2mm 1.2mm 0",
  },
  infoLabel: {
    fontSize: "1.3mm",
    lineHeight: 1.2,
    fontWeight: 700,
    letterSpacing: "0.18mm",
    color: "#667085",
    textTransform: "uppercase",
  },
  infoValue: {
    marginTop: "0.45mm",
    fontSize: "2.6mm",
    lineHeight: 1.15,
    fontWeight: 800,
    color: "#001453",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  pinPanel: {
    height: "13mm",
    flex: "0 0 13mm",
    display: "flex",
    alignItems: "center",
    gap: "2.7mm",
    padding: "1.2mm 2.6mm",
    borderRadius: "1.8mm",
    background: "linear-gradient(135deg, #001453 0%, #0049b5 100%)",
    boxShadow: "0 1.2mm 2.8mm rgba(0, 20, 83, 0.24)",
    position: "relative",
    overflow: "hidden",
  },
  pinPanelAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: "1.2mm",
    background: "#f4b400",
  },
  pinLabel: {
    fontSize: "3mm",
    lineHeight: 1,
    fontWeight: 800,
    letterSpacing: "0.25mm",
    color: "#ffd166",
  },
  pinValue: {
    fontFamily: "'Courier New', Courier, monospace",
    lineHeight: 1,
    fontWeight: 900,
    letterSpacing: "0.55mm",
    color: "#ffffff",
    textShadow: "0 0.35mm 0.8mm rgba(0, 0, 0, 0.28)",
    whiteSpace: "nowrap",
  },
  pinHint: {
    marginLeft: "auto",
    maxWidth: "12mm",
    fontSize: "1.25mm",
    lineHeight: 1.25,
    fontWeight: 700,
    letterSpacing: "0.12mm",
    color: "#c7d2fe",
    textAlign: "right",
    textTransform: "uppercase",
  },
  howTo: {
    padding: "0.2mm 0.3mm 0",
  },
  sectionLabel: {
    fontSize: "1.55mm",
    lineHeight: 1.2,
    fontWeight: 800,
    letterSpacing: "0.22mm",
    color: "#001453",
    textTransform: "uppercase",
  },
  steps: {
    marginTop: "0.8mm",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "1mm",
    fontSize: "1.55mm",
    lineHeight: 1.25,
    color: "#475467",
  },
  step: {
    display: "flex",
    alignItems: "center",
    gap: "0.8mm",
    minWidth: 0,
  },
  stepNumber: {
    width: "3.3mm",
    height: "3.3mm",
    flex: "0 0 3.3mm",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    background: "#fff3cf",
    color: "#9a6700",
    fontSize: "1.45mm",
    fontWeight: 800,
  },
  note: {
    marginTop: "auto",
    fontSize: "1.45mm",
    lineHeight: 1.3,
    color: "#667085",
  },
  photoPanel: {
    flex: 1,
    minWidth: 0,
    position: "relative",
    overflow: "hidden",
    background: "#001453",
  },
  photo: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: "center 28%",
  },
  photoOverlay: {
    position: "absolute",
    inset: 0,
    background:
      "linear-gradient(180deg, rgba(0, 20, 83, 0.28) 0%, rgba(0, 20, 83, 0.82) 58%, rgba(0, 20, 83, 0.97) 100%)",
  },
  photoContent: {
    position: "absolute",
    inset: 0,
    padding: "2.8mm 2.4mm 2.2mm",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    color: "#ffffff",
  },
  contact: {
    marginTop: "auto",
    width: "100%",
    fontSize: "1.35mm",
    lineHeight: 1.35,
    color: "#e4e7ec",
    overflow: "hidden",
    display: "-webkit-box",
    WebkitLineClamp: 5,
    WebkitBoxOrient: "vertical",
    wordBreak: "break-word",
  },
  contactLine: {
    marginTop: "0.55mm",
  },
  footer: {
    height: "3.8mm",
    flex: "0 0 3.8mm",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "2mm",
    padding: "0 3mm",
    background: "#001453",
    color: "#dbeafe",
    fontSize: "1.25mm",
    lineHeight: 1,
    letterSpacing: "0.05mm",
  },
};

function ScratchCard({ student, schoolSettings, innerRef }) {
  const pin = pinOf(student);
  const name = student?.name || "Unnamed Student";
  const studentClass = student?.class || "—";
  const contact = schoolSettings?.contact || {};
  const session = schoolSettings?.session || "";

  return (
    <div style={styles.card} ref={innerRef}>
      <div style={styles.topAccent} />
      <div style={styles.layout}>
        <div style={styles.main}>
          <div style={styles.header}>
            <img src="/logo.png" alt="Spring Montessori School logo" crossOrigin="anonymous" style={styles.logo} />
            <div style={{ minWidth: 0 }}>
              <div style={styles.schoolName}>{SCHOOL_NAME}</div>
              <div style={styles.cardTitle}>
                Result Scratch Card{session ? ` · ${session}` : ""}
              </div>
            </div>
          </div>

          <div style={styles.studentRow}>
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Student Name</div>
              <div style={{ ...styles.infoValue, fontSize: nameSize(name) }} title={name}>
                {name}
              </div>
            </div>
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Class</div>
              <div style={styles.infoValue} title={studentClass}>
                {studentClass}
              </div>
            </div>
          </div>

          <div style={styles.pinPanel}>
            <div style={styles.pinPanelAccent} />
            <div style={styles.pinLabel}>PIN</div>
            <div
              style={{
                ...styles.pinValue,
                fontSize: pin ? pinSize(pin) : "3.9mm",
                color: pin ? "#ffffff" : "#fecaca",
                letterSpacing: pin ? "0.55mm" : "0.18mm",
              }}
            >
              {pin || "NOT ASSIGNED"}
            </div>
            <div style={styles.pinHint}>Keep private</div>
          </div>

          <div style={styles.howTo}>
            <div style={styles.sectionLabel}>How to use</div>
            <div style={styles.steps}>
              <div style={{ ...styles.step, flex: "1 1 58%" }}>
                <span style={styles.stepNumber}>1</span>
                <span style={{ fontSize: "1.3mm", lineHeight: 1.2, wordBreak: "break-all" }}>
                  {STUDENT_PORTAL_URL}
                </span>
              </div>
              <div style={styles.step}>
                <span style={styles.stepNumber}>2</span>
                <span>Select Result</span>
              </div>
              <div style={styles.step}>
                <span style={styles.stepNumber}>3</span>
                <span>Enter PIN</span>
              </div>
            </div>
          </div>

          <div style={styles.note}>
            This card is for the named student only. Do not share your PIN.
          </div>
        </div>

        <div style={styles.photoPanel}>
          <img
            src="/site/gallery-graduation.jpg"
            alt="Spring Montessori School pupils"
            crossOrigin="anonymous"
            style={styles.photo}
          />
          <div style={styles.photoOverlay} />
          <div style={styles.photoContent}>
            <div style={styles.contact}>
              {contact.address && <div>{contact.address}</div>}
              {contact.phone && <div style={styles.contactLine}>Tel: {contact.phone}</div>}
              {contact.email && <div style={styles.contactLine}>{contact.email}</div>}
            </div>
          </div>
        </div>
      </div>

      <div style={styles.footer}>
        <span>Powered by Rhema Expert Solutions</span>
        <span>{DEV_SUPPORT_EMAIL}</span>
      </div>
    </div>
  );
}

const ScratchCards = () => {
  const [user, setUser] = useState(null);
  const [roles, setRoles] = useState({ adminEmails: [], devEmails: [], disabledEmails: [] });
  const [ready, setReady] = useState(false);
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [schoolSettings, setSchoolSettings] = useState({ session: "", contact: {} });
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [pinFilter, setPinFilter] = useState("all");
  const [selected, setSelected] = useState({});
  const [gridPage, setGridPage] = useState(0);
  const [preview, setPreview] = useState(null);
  const [busyPdf, setBusyPdf] = useState(false);
  const exportRefs = useRef({});

  const email = user?.user_metadata?.email || user?.email;
  const allowed =
    isAdmin(email, roles.adminEmails, roles.disabledEmails) ||
    isDev(email, roles.devEmails, roles.disabledEmails);

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        setUser(currentUser);
        setRoles(await fetchAuthRoles(supabase));
      } catch (error) {
        console.error(error);
      } finally {
        setReady(true);
      }
    };
    init();
  }, []);

  const loadSettings = useCallback(async () => {
    const { data, error } = await supabase
      .from("spring_settings")
      .select("session, contactContent")
      .limit(1);
    if (error) throw error;
    const row = (data && data[0]) || {};
    setSchoolSettings({
      session: row.session || "",
      contact: row.contactContent && typeof row.contactContent === "object" ? row.contactContent : {},
    });
  }, []);

  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const allRows = [];
      let from = 0;
      while (true) {
        const { data, error } = await supabase
          .from("spring_student")
          .select("id, name, class, token, admission_number")
          .order("id")
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw error;
        const rows = data || [];
        allRows.push(...rows);
        if (rows.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
      setStudents(allRows);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load students: " + error.message);
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    Promise.all([loadSettings(), loadStudents()]).catch((error) => {
      console.error(error);
      toast.error("Failed to load scratch card data: " + error.message);
    });
  }, [allowed, loadSettings, loadStudents]);

  const classOptions = useMemo(
    () =>
      [...new Set(students.map((student) => student.class).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
      ),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return students.filter((student) => {
      const pin = pinOf(student);
      if (classFilter !== "all" && student.class !== classFilter) return false;
      if (pinFilter === "with" && !pin) return false;
      if (pinFilter === "missing" && pin) return false;
      if (!query) return true;
      return [student.name, student.class, student.admission_number, pin]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [students, searchTerm, classFilter, pinFilter]);

  const hasActiveFilters = Boolean(searchTerm.trim() || classFilter !== "all" || pinFilter !== "all");
  const selectedList = filteredStudents.filter((student) => selected[student.id]);
  const allChecked = filteredStudents.length > 0 && filteredStudents.every((student) => selected[student.id]);
  const missingPinCount = students.filter((student) => !pinOf(student)).length;
  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / GRID_SIZE));
  const activePage = Math.min(gridPage, pageCount - 1);
  const pagedList = filteredStudents.slice(activePage * GRID_SIZE, activePage * GRID_SIZE + GRID_SIZE);

  const resetFilters = () => {
    setSearchTerm("");
    setClassFilter("all");
    setPinFilter("all");
    setGridPage(0);
    setSelected({});
  };

  const toggle = (id) => setSelected((previous) => ({ ...previous, [id]: !previous[id] }));

  const toggleAll = () => {
    setSelected((previous) => {
      const next = { ...previous };
      if (allChecked) filteredStudents.forEach((student) => delete next[student.id]);
      else filteredStudents.forEach((student) => { next[student.id] = true; });
      return next;
    });
  };

  const goGridPage = (page) => {
    setGridPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const downloadPdf = async (list, label) => {
    if (list.length === 0) {
      toast.warn("No scratch cards selected");
      return;
    }
    const missing = list.filter((student) => !pinOf(student));
    if (missing.length > 0) {
      toast.error(`${missing.length} student(s) have no token. Assign a PIN before exporting scratch cards.`);
      return;
    }

    setBusyPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const doc = new jsPDF({ unit: "mm", format: [CARD_W_MM, CARD_H_MM], orientation: "landscape" });
      let exported = 0;
      for (let index = 0; index < list.length; index++) {
        const student = list[index];
        const node = exportRefs.current[String(student.id)];
        if (!node) continue;
        const canvas = await html2canvas(node, { scale: 4, useCORS: true, backgroundColor: "#ffffff" });
        if (exported > 0) doc.addPage([CARD_W_MM, CARD_H_MM], "landscape");
        doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, CARD_W_MM, CARD_H_MM);
        exported++;
      }
      if (exported === 0) throw new Error("No printable scratch cards were found.");
      const filename = list.length === 1 ? `ScratchCard-${fileSafe(list[0].name)}.pdf` : `scratch-cards-${fileSafe(label)}.pdf`;
      doc.save(filename);
      toast.success(`${exported} scratch card${exported === 1 ? "" : "s"} downloaded`);
    } catch (error) {
      console.error(error);
      toast.error("PDF generation failed: " + error.message);
    } finally {
      setBusyPdf(false);
    }
  };

  if (!ready) return <div className="p-5 text-center"><Spinner animation="border" /></div>;
  if (!allowed) {
    return (
      <div className="p-5 text-center">
        <h4>Access denied</h4>
        <p className="text-muted mb-0">This page is reserved for administrators and the developer account.</p>
      </div>
    );
  }

  return (
    <Container className="py-4" style={{ maxWidth: 1180 }}>
      <ToastContainer />
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
        <div>
          <h3 className="mb-1 d-flex align-items-center gap-2">
            <RiKeyLine /> Student Scratch Cards
          </h3>
          <div className="text-muted small">
            {students.length} student{students.length === 1 ? "" : "s"} loaded
            {missingPinCount > 0 && ` · ${missingPinCount} missing PIN${missingPinCount === 1 ? "" : "s"}`}
          </div>
        </div>
        <div className="d-flex gap-2 flex-wrap align-items-center">
          <Button variant="outline-secondary" size="sm" onClick={() => Promise.all([loadSettings(), loadStudents()])} disabled={loadingStudents}>
            {loadingStudents ? <Spinner size="sm" animation="border" /> : <RiRefreshLine />} Refresh
          </Button>
          <Button variant="outline-primary" size="sm" onClick={toggleAll} disabled={filteredStudents.length === 0}>
            {allChecked ? "Deselect Filtered" : "Select Filtered"}
          </Button>
          <Button
            variant="success"
            size="sm"
            disabled={busyPdf || selectedList.length === 0}
            onClick={() => downloadPdf(selectedList, "selected")}
          >
            {busyPdf ? <Spinner size="sm" animation="border" /> : <RiDownloadLine />} Download Selected ({selectedList.length})
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={busyPdf || filteredStudents.length === 0}
            onClick={() => downloadPdf(filteredStudents, hasActiveFilters ? "filtered" : "all")}
          >
            {busyPdf ? <Spinner size="sm" animation="border" /> : <RiDownloadLine />}
            {hasActiveFilters ? "Download Filtered" : "Download All"} ({filteredStudents.length})
          </Button>
        </div>
      </div>

      <Card className="mb-3" style={{ borderRadius: "0.9rem", borderColor: "#e4e7ec" }}>
        <Card.Body>
          <div className="row g-2 align-items-end">
            <div className="col-md-5">
              <Form.Label className="small fw-semibold">Search</Form.Label>
              <div className="position-relative">
                <RiSearchLine style={{ position: "absolute", left: 12, top: 10, color: "#667085", zIndex: 2 }} />
                <Form.Control
                  size="sm"
                  placeholder="Name, class, admission number or PIN..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setGridPage(0);
                    setSelected({});
                  }}
                  style={{ paddingLeft: 34 }}
                />
              </div>
            </div>
            <div className="col-md-3">
              <Form.Label className="small fw-semibold">Class</Form.Label>
              <Form.Select
                size="sm"
                value={classFilter}
                onChange={(event) => {
                  setClassFilter(event.target.value);
                  setGridPage(0);
                  setSelected({});
                }}
              >
                <option value="all">All classes</option>
                {classOptions.map((className) => <option key={className} value={className}>{className}</option>)}
              </Form.Select>
            </div>
            <div className="col-md-2">
              <Form.Label className="small fw-semibold">PIN status</Form.Label>
              <Form.Select
                size="sm"
                value={pinFilter}
                onChange={(event) => {
                  setPinFilter(event.target.value);
                  setGridPage(0);
                  setSelected({});
                }}
              >
                <option value="all">All students</option>
                <option value="with">With PIN</option>
                <option value="missing">Missing PIN</option>
              </Form.Select>
            </div>
            <div className="col-md-2">
              <Button variant="outline-secondary" size="sm" className="w-100" onClick={resetFilters} disabled={!hasActiveFilters}>
                Clear filters
              </Button>
            </div>
          </div>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3 small text-muted">
            <span>Showing {filteredStudents.length} matching student{filteredStudents.length === 1 ? "" : "s"}</span>
            <span className="d-inline-flex align-items-center gap-1">
              <RiShieldCheckLine /> Single-sided card · PINs print in uppercase
            </span>
          </div>
        </Card.Body>
      </Card>

      {loadingStudents && students.length === 0 ? (
        <div className="text-center py-5"><Spinner animation="border" /></div>
      ) : (
        <>
          <Row xs={1} sm={2} lg={3} className="g-3">
            {pagedList.map((student) => (
              <Col key={student.id}>
                <Card
                  className="h-100 text-center"
                  style={selected[student.id]
                    ? { borderColor: "#198754", boxShadow: "0 0 0 2px rgba(25, 135, 84, 0.22)" }
                    : { borderColor: "#e4e7ec" }}
                >
                  <Card.Body style={{ padding: 10 }}>
                    <div style={{ position: "relative", cursor: "pointer" }} onClick={() => setPreview(student)}>
                      <div style={{ width: "53.1mm", height: "33.5mm", overflow: "hidden", margin: "0 auto", pointerEvents: "none" }}>
                        <div style={{ transform: "scale(0.62)", transformOrigin: "top left" }}>
                          <ScratchCard student={student} schoolSettings={schoolSettings} />
                        </div>
                      </div>
                      <Form.Check
                        type="checkbox"
                        className={"idcard-select-check" + (selected[student.id] ? " checked" : "")}
                        checked={!!selected[student.id]}
                        onClick={(event) => event.stopPropagation()}
                        onChange={() => toggle(student.id)}
                        label="Select"
                      />
                    </div>
                    <div className="d-flex justify-content-between align-items-center gap-2 mt-2 small">
                      <span className="text-muted text-truncate">{student.class || "No class"}</span>
                      {pinOf(student) ? (
                        <span className="text-success fw-semibold text-nowrap">PIN ready</span>
                      ) : (
                        <span className="text-danger fw-semibold text-nowrap">PIN missing</span>
                      )}
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>

          {filteredStudents.length === 0 && (
            <div className="text-center text-muted py-5">
              No students match the current filters.
            </div>
          )}

          {pageCount > 1 && (
            <div className="d-flex justify-content-center align-items-center gap-2 flex-wrap my-4">
              <Button size="sm" variant="outline-secondary" disabled={activePage === 0} onClick={() => goGridPage(activePage - 1)}>
                Previous
              </Button>
              <span className="small text-muted">Page {activePage + 1} of {pageCount}</span>
              <Button size="sm" variant="outline-secondary" disabled={activePage >= pageCount - 1} onClick={() => goGridPage(activePage + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}

      <Modal show={!!preview} onHide={() => setPreview(null)} size="lg" centered>
        {preview && (
          <>
            <Modal.Header closeButton>
              <Modal.Title style={{ fontSize: 18 }}>Scratch Card Preview — {preview.name}</Modal.Title>
            </Modal.Header>
            <Modal.Body className="d-flex justify-content-center" style={{ background: "#f2f4f7", overflowX: "auto" }}>
              <ScratchCard student={preview} schoolSettings={schoolSettings} />
            </Modal.Body>
            <Modal.Footer className="justify-content-between">
              <span className="text-muted small">Front only · actual print size</span>
              <Button
                variant="success"
                size="sm"
                disabled={busyPdf || !pinOf(preview)}
                onClick={() => downloadPdf([preview], preview.name)}
              >
                {busyPdf ? <Spinner size="sm" animation="border" /> : <RiDownloadLine />} Download PDF
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>

      <div style={{ position: "fixed", left: -9999, top: 0 }} aria-hidden="true">
        {students.map((student) => (
          <ScratchCard
            key={student.id}
            student={student}
            schoolSettings={schoolSettings}
            innerRef={(element) => { exportRefs.current[String(student.id)] = element; }}
          />
        ))}
      </div>
    </Container>
  );
};

export default ScratchCards;
