// Import necessary modules and components
import "../styles/fullpayment.css";
import {
  RiHistoryLine,
  RiSearchLine,
  RiTimeLine,
  RiFileExcelLine,
  RiErrorWarningLine,
  RiInboxLine,
  RiWalletLine,
} from 'react-icons/ri';
import '../styles/AdminPages.css';
import * as XLSX from "xlsx";
import React, { useEffect, useState } from "react";
import ReactDOMServer from "react-dom/server";
import backgroundImage from "../assets/bgtest.png";
import { useRouter } from "next/router";
import { NavbarComponent } from "../components/Navbar.jsx";
import { supabase } from "../supabaseClient.js";
import { isDevAccount } from "../utils/authUtils";
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { sendEmailNotification } from '../api/emailNotificationService';

export default function FullPayment() {
  const [user, setUser] = useState();
  const [teacherAuth, setTeacherAuth] = useState([]);
  const [loading, setLoading] = useState(true); // Add loading state
  // Safely initialize router
    let router;
    let isRouterAvailable = false;
    
    try {
      router = useRouter();
      isRouterAvailable = router && router.push;
    } catch (error) {
      console.warn('NextRouter not available in this context');
    }
  const [pay, setPay] = useState([]);
  const [editedPayment, setEditedPayment] = useState(null); // Edited payment state
  const [searchTerm, setSearchTerm] = useState(""); // State for search filter
  const [termFilter, setTermFilter] = useState(""); // State for term filter
  const [totalAmountPaid, setTotalAmountPaid] = useState(0); // State for total amount paid

  useEffect(() => {
    const initializeData = async () => {
      try {
        // Get current user
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (!currentUser) {
          setLoading(false);
          return;
        }
        
        setUser(currentUser);
        
        // Fetch all required data in parallel
        const [teacherData] = await Promise.all([
          supabase.from('spring_teacherauth').select('email')
        ]);
        
        // Handle teacher auth data
        if (teacherData.error) throw teacherData.error;
        setTeacherAuth(teacherData.data || []);
        
        // Check if user is a teacher and redirect if needed
        const isTeacher = teacherData.data && teacherData.data.some(auth => auth.email === currentUser?.user_metadata?.email);
        if (isTeacher) {
          if (isRouterAvailable) {
            router.push('/home');
          } else {
            // Fallback to window.location for cases where router is not available
            window.location.href = '/home';
          }
          return;
        }
      } catch (error) {
        console.error('Error initializing data:', error);
      } finally {
        // Only set loading to false after all verification is complete
        setLoading(false);
      }
    };
    
    initializeData();
  }, [router]);

  useEffect(() => {
    // Fetch all payment records
    async function fetchPayments() {
      try {
        const { data, error } = await supabase.from("spring_paymentsinfo").select("*");
        if (error) throw error;
        if (data != null) {
          setPay(data);
          // Calculate total amount paid
          const total = data.reduce((sum, payment) => sum + parseFloat(payment.amountpaid || 0), 0);
          setTotalAmountPaid(total);
        }
      } catch (error) {
        console.error("Error fetching payments:", error);
        toast.error(error.message);
      }
    }
    fetchPayments();
  }, []);

  // Get current user's email for audit trail
  const getCurrentUserEmail = () => {
    return user?.user_metadata?.email || 'Unknown User';
  };

  const handleDelete = async (id) => {
    try {
      // First, get the payment details before deleting
      const { data: paymentData, error: fetchError } = await supabase
        .from("spring_paymentsinfo")
        .select('*')
        .eq("id", id)
        .single();
      
      if (fetchError) {
        toast.error("Error fetching payment details: " + fetchError.message);
        return;
      }
      
      const { error } = await supabase.from("spring_paymentsinfo").delete().eq("id", id);
      if (error) {
        toast.error("Error deleting payment: " + error.message);
        return;
      }
      setPay(pay.filter(payment => payment.id !== id));
      toast.success("Payment deleted successfully!");
      
      // Send email notification for deleted payment
      const currentUserEmail = getCurrentUserEmail();
      const emailSubject = 'Payment Record Deleted';
      const emailMessage = `A payment record has been deleted by ${currentUserEmail}:

Student Name: ${paymentData.name}
Class: ${paymentData.class}
Payment Type: ${paymentData.description}
Amount: ${paymentData.amountpaid}
Term: ${paymentData.currentterm}
Date: ${paymentData.date}`;
      await sendEmailNotification(supabase, emailSubject, emailMessage);
    } catch (error) {
      console.error("Error deleting payment:", error);
      toast.error("Error deleting payment: " + error.message);
    }
  };

  function handleEdit(payment) {
    // Set edited payment details
    setEditedPayment({ ...payment });
  }

  async function handleSave(paymentId) {
    // Save updated payment details
    const { data, error } = await supabase.from("spring_paymentsinfo").update(editedPayment).eq("id", paymentId);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Payment updated successfully!");
      setEditedPayment(null);
      window.location.reload();
    }
  };

  const [userauth, setUserAuth] = useState([]);

  useEffect(() => {
    // Fetch user authorization data
    const fetchUserAuth = async () => {
      try {
        const { data, error } = await supabase.from("spring_userauth").select("email");
        if (error) throw error;
        setUserAuth(data);
      } catch (error) {
        toast.error("Failed to fetch data. Please check your internet connection.");
      }
    };
    fetchUserAuth();
  }, []);


  const handleExportToExcel = () => {
    // Export payment data to Excel file
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(pay);
    XLSX.utils.book_append_sheet(wb, ws, "Payments");
    const fileName = `Payments_${new Date().toISOString().split("T")[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // Watermark component - creates subtle repeating school name text
const Watermark = ({ text, opacity = 0.03 }) => {
  // Create canvas for watermark pattern
  const canvasRef = React.useRef(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const fontSize = 24;
    ctx.font = `${fontSize}px Arial`;
    const textWidth = ctx.measureText(text).width;

    // Set canvas size to fit multiple repetitions
    canvas.width = textWidth * 4;
    canvas.height = fontSize * 6;

    // Fill with repeating pattern
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
    ctx.font = `${fontSize}px Arial`;

    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * textWidth + (row % 2) * (textWidth / 2);
        const y = row * fontSize * 1.5 + fontSize;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.3); // Slight diagonal angle
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
    }
  }, [text, opacity]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1
      }}
    />
  );
};

// Enhanced Receipt Component with school details and watermark
const ReceiptComponent = ({ payment, schoolSettings }) => {
  const schoolName = "Spring Montessori School";
  const schoolLogo = "/logo.png"; // School logo/icon
  const rhemaLogo = "/rhema.png"; // Developer logo

  const contact = schoolSettings?.contact || {};
  const address = contact.address || "";
  const phone = contact.phone || "";
  const email = contact.email || "";
  const website = contact.website || "";

  return (
    <div className="container mt-4" style={{ backgroundColor: "var(--container-bg, #f8f9fa)", padding: "20px", borderRadius: "5px" }}>
      <div className="receipt border p-4" style={{
        backgroundImage: `url(${backgroundImage})`,
        backgroundSize: "cover",
        color: "#333",
        position: 'relative',
        minHeight: '600px'
      }}>
        {/* Watermark - school name repeated, very light */}
        <Watermark text={schoolName} opacity={0.025} />

        {/* Receipt content - positioned above watermark */}
        <div style={{ position: 'relative', zIndex: 2, padding: '20px' }}>
          {/* Header with school logo and name */}
          <div className="text-center mb-4" style={{ borderBottom: '2px solid #001453', paddingBottom: '15px' }}>
            <img
              src={schoolLogo}
              alt="School Logo"
              crossOrigin="anonymous"
              style={{
                height: '70px',
                width: 'auto',
                background: '#fff',
                padding: '5px',
                borderRadius: '10px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }}
            />
            <h2 style={{
              color: '#001453',
              fontWeight: 'bold',
              marginTop: '10px',
              fontSize: '28px',
              textShadow: '1px 1px 2px rgba(0,0,0,0.1)'
            }}>
              {schoolName}
            </h2>
            <p style={{ color: '#666', fontSize: '14px', marginTop: '5px' }}>
              {address && <span>{address}</span>}
              {phone && <span style={{ marginLeft: '15px' }}>Tel: {phone}</span>}
              {email && <span style={{ marginLeft: '15px' }}>Email: {email}</span>}
            </p>
            {website && (
              <p style={{ color: '#666', fontSize: '12px', marginTop: '3px' }}>
                Web: {website}
              </p>
            )}
          </div>

          {/* Receipt title */}
          <div className="text-center mb-4">
            <h3 style={{
              color: '#0049b5',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              letterSpacing: '2px',
              borderBottom: '1px dashed #0049b5',
              paddingBottom: '10px',
              display: 'inline-block'
            }}>
              Official Receipt
            </h3>
          </div>

          {/* Receipt details grid */}
          <div className="row mb-4">
            <div className="col-6">
              <table className="table table-borderless" style={{ fontSize: '14px' }}>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 'bold', width: '120px', color: '#333' }}>Student Name:</td>
                    <td style={{ color: '#001453', fontWeight: '600', fontSize: '16px' }}>{payment.name}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 'bold', color: '#333' }}>Class:</td>
                    <td style={{ color: '#333' }}><span className="badge bg-primary" style={{ fontSize: '12px', padding: '4px 8px' }}>{payment.class}</span></td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 'bold', color: '#333' }}>Term:</td>
                    <td style={{ color: '#333' }}>{payment.currentterm}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="col-6 text-end">
              <table className="table table-borderless" style={{ fontSize: '14px' }}>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 'bold', width: '120px', color: '#333', textAlign: 'right' }}>Invoice No:</td>
                    <td style={{ color: '#001453', fontWeight: '600', fontSize: '16px', textAlign: 'right' }}>{payment.invoiceno}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 'bold', color: '#333', textAlign: 'right' }}>Date:</td>
                    <td style={{ color: '#333', textAlign: 'right' }}>{payment.date}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 'bold', color: '#333', textAlign: 'right' }}>Payment Type:</td>
                    <td style={{ color: '#333', textAlign: 'right' }}>{payment.description}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Amount section - highlighted */}
          <div className="row mb-4" style={{ background: 'linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)', borderRadius: '8px', padding: '20px', border: '1px solid #dee2e6' }}>
            <div className="col-12 text-center">
              <div style={{ fontSize: '14px', color: '#666', textTransform: 'uppercase', letterSpacing: '1px' }}>Amount Paid</div>
              <div style={{
                fontSize: '36px',
                fontWeight: 'bold',
                color: '#001453',
                textShadow: '1px 1px 2px rgba(0,0,0,0.1)',
                marginTop: '5px'
              }}>
                ₦ {Number(payment.amountpaid || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Description section */}
          <div className="row mb-4">
            <div className="col-12">
              <table className="table table-borderless" style={{ fontSize: '14px' }}>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 'bold', width: '180px', color: '#333' }}>Payment Description:</td>
                    <td style={{ color: '#333' }}>{payment.paymentdescription}</td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 'bold', color: '#333' }}>Description:</td>
                    <td style={{ color: '#333' }}>{payment.description}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <hr style={{ borderColor: '#dee2e6', margin: '20px 0' }} />

          {/* Footer */}
          <div className="text-center" style={{ marginTop: '30px' }}>
            <div style={{
              backgroundColor: '#001453',
              padding: '15px',
              borderRadius: '8px',
              color: 'white',
              fontWeight: 'bold',
              fontSize: '18px'
            }}>
              Thank you for doing business with {schoolName}!
            </div>
            <p style={{ marginTop: '15px', color: '#666', fontSize: '12px' }}>
              This receipt is computer generated and valid without signature.
            </p>
            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px' }}>
              <img
                src={rhemaLogo}
                alt="Rhema Expert Solutions"
                crossOrigin="anonymous"
                style={{ height: '35px', background: '#fff', borderRadius: '50%', padding: '3px', objectFit: 'cover' }}
              />
              <span style={{ color: '#999', fontSize: '11px' }}>Developed by Rhema Expert Solutions</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function handlePrintReceipt(payment) {
  // Fetch school settings first
  const fetchSchoolSettings = async () => {
    try {
      const { data } = await supabase
        .from("spring_settings")
        .select("contactContent")
        .limit(1);
      return (data && data[0]?.contactContent) || {};
    } catch (e) {
      console.error("Failed to fetch school settings:", e);
      return {};
    }
  };

  fetchSchoolSettings().then(schoolSettings => {
    // Print receipt for a payment
    const Receipt = () => <ReceiptComponent payment={payment} schoolSettings={schoolSettings} />;

    const printWindow = window.open("", "_blank");
    printWindow.document.write("<html><head><title>Receipt</title>");
    printWindow.document.write('<link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/4.5.2/css/bootstrap.min.css">');
    printWindow.document.write(
      '<style>@media print { .receipt { background-image: url(' + backgroundImage + '); background-size: cover; } @page { margin: 0; } body { margin: 0; padding: 20px; } }</style>'
    );
    printWindow.document.write("</head><body>");
    printWindow.document.write(ReactDOMServer.renderToString(<Receipt />));
    printWindow.document.write("</body></html>");
    printWindow.document.close();
    printWindow.print();
  });
}

  // Filter payments based on search term and term filter
  const filteredPayments = pay.filter((payment) => {
    const matchesSearch = payment.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.class.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.description.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesTerm = termFilter ? payment.currentterm.includes(termFilter) : true;

    return matchesSearch && matchesTerm;
  });

  return (
    <>
      <ToastContainer />
      {/* Show loading indicator while verifying credentials */}
      {loading ? (
        <div className="ap-loading">
          <div className="ap-spinner" />
          <div>Verifying credentials...</div>
        </div>
      ) : ((userauth && userauth.some && userauth.some(auth => auth.email === user?.user_metadata?.email)) || isDevAccount(user?.user_metadata?.email)) ? (
        <div className="ap-page">
          <div className="ap-head">
            <div>
              <h1 className="ap-title">
                <span className="ap-title-ic"><RiHistoryLine /></span>
                Full Payment Record
              </h1>
              <p className="ap-sub">Every payment ever recorded — search, edit, print or export.</p>
            </div>
            <div className="ap-pills">
              <span className="ap-pill"><RiInboxLine /> {filteredPayments.length} record(s)</span>
              <span className="ap-pill blue">
                <RiWalletLine /> ₦ {totalAmountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="ap-toolbar">
            <div className="ap-search">
              <RiSearchLine />
              <input
                type="text"
                placeholder="Search by name, class, or description"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ap-input"
              />
            </div>
            <div className="ap-search">
              <RiTimeLine />
              <input
                type="text"
                placeholder="Filter by term"
                value={termFilter}
                onChange={(e) => setTermFilter(e.target.value)}
                className="ap-input"
              />
            </div>
            {(userauth && userauth.some && userauth.some(auth => auth.email === user?.user_metadata?.email)) || isDevAccount(user?.user_metadata?.email) ? (
              <button onClick={handleExportToExcel} className="ap-btn green">
                <RiFileExcelLine /> Export to Excel
              </button>
            ) : (
              <button className="ap-btn ghost" disabled>Only For Admins</button>
            )}
          </div>

          <div className="ap-card">
            <div className="ap-card-head">
              <span className="ic"><RiHistoryLine /></span>
              Payment Records
              <span className="ap-card-sub">{filteredPayments.length} shown of {pay.length} total</span>
            </div>
            {filteredPayments.length === 0 ? (
              <div className="ap-empty">
                <RiInboxLine />
                No payments match the current filters.
              </div>
            ) : (
              <div className="ap-tablewrap">
                <table className="ap-table">
                  <thead>
                    <tr>
                      <th>Serial No</th>
                      <th>Name</th>
                      <th>Class</th>
                      <th>Description</th>
                      <th>Term</th>
                      <th>Amount Paid</th>
                      <th>Date</th>
                      <th>Invoice No</th>
                      <th>Payment Description</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((payment, index) => (
                      <tr key={payment.id}>
                        {editedPayment && editedPayment.id === payment.id ? (
                          <>
                            <td className="ap-num">{index + 1}</td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.name}
                                onChange={(e) => setEditedPayment({ ...editedPayment, name: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.class}
                                onChange={(e) => setEditedPayment({ ...editedPayment, class: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.description}
                                onChange={(e) => setEditedPayment({ ...editedPayment, description: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.currentterm}
                                onChange={(e) => setEditedPayment({ ...editedPayment, currentterm: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.amountpaid}
                                onChange={(e) => setEditedPayment({ ...editedPayment, amountpaid: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.date}
                                onChange={(e) => setEditedPayment({ ...editedPayment, date: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.invoiceno}
                                onChange={(e) => setEditedPayment({ ...editedPayment, invoiceno: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                value={editedPayment.paymentdescription}
                                onChange={(e) => setEditedPayment({ ...editedPayment, paymentdescription: e.target.value })}
                                className="form-control"
                              />
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <button onClick={() => handleSave(payment.id)} className="ap-btn primary sm">
                                Save
                              </button>{' '}
                              <button onClick={() => setEditedPayment(null)} className="ap-btn ghost sm">
                                Cancel
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="ap-num">{index + 1}</td>
                            <td>{payment.name}</td>
                            <td><span className="ap-badge info">{payment.class}</span></td>
                            <td>{payment.description}</td>
                            <td>{payment.currentterm}</td>
                            <td className="ap-money">₦ {Number(payment.amountpaid || 0).toLocaleString()}</td>
                            <td>{payment.date}</td>
                            <td className="ap-num">{payment.invoiceno}</td>
                            <td>{payment.paymentdescription}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              {(userauth && userauth.some && userauth.some(auth => auth.email === user?.user_metadata?.email)) || isDevAccount(user?.user_metadata?.email) ? (
                                <>
                                  <button onClick={() => handleEdit(payment)} className="ap-btn blue sm">
                                    Edit
                                  </button>{' '}
                                  <button onClick={() => handleDelete(payment.id)} className="ap-btn red sm">
                                    Delete
                                  </button>{' '}
                                  <button onClick={() => handlePrintReceipt(payment)} className="ap-btn soft sm">
                                    Print Receipt
                                  </button>
                                </>
                              ) : (
                                <button className="ap-btn ghost sm" disabled>Only For Admins</button>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: 10,
                padding: '12px 16px',
                borderTop: '1px solid var(--card-border, #e5e7eb)',
                background: 'linear-gradient(120deg, rgba(0, 20, 83, 0.06), rgba(0, 73, 181, 0.06))',
              }}
            >
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Total Amount Paid:</span>
              <span className="ap-money" style={{ color: '#0d55a8', fontSize: '1.05rem' }}>₦ {totalAmountPaid.toFixed(2)}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="ap-denied">
          <RiErrorWarningLine />
          <h2>User not authorised</h2>
          <p>Please login with proper credentials or check your internet connection.</p>
          <button
            onClick={() => {
              if (isRouterAvailable) {
                router.push('/login');
              } else {
                // Fallback to window.location for cases where router is not available
                window.location.href = '/login';
              }
            }}
            className="ap-btn primary"
          >
            Go to Login
          </button>
        </div>
      )}
    </>
  );
}