import "bootstrap/dist/css/bootstrap.min.css";
import React, { useEffect, useState } from "react";
import backgroundImage from "../assets/bgtest.png";
import { useRouter } from "next/navigation";
import { v4 as uuid } from "uuid";
import { supabase } from "../supabaseClient.js";
import { isDevAccount } from "../utils/authUtils";
import { CLASS_OPTIONS, canonClass, canonicalizeClasses } from "../utils/classOptions";
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { sendEmailNotification } from "../api/emailNotificationService";
import { logAction } from "../api/auditLog";
import "../styles/NewPayment.css";
import {
  RiMoneyDollarCircleLine,
  RiWalletLine,
  RiCheckboxCircleLine,
  RiSecurePaymentLine,
  RiReceiptLine,
  RiUploadCloud2Line,
  RiErrorWarningLine,
  RiGroupLine,
  RiUserLine,
  RiSearchLine,
  RiAddLine,
  RiDeleteBinLine,
  RiCloseLine,
} from 'react-icons/ri';
import "../styles/AdminPages.css";

const normClassKey = (value) => canonClass(value).toLowerCase().replace(/[^a-z0-9]/g, "");
const normTextKey = (value) => String(value || "").trim().toLowerCase();
const hasStudentId = (value) => value !== null && value !== undefined && String(value).trim() !== "";

const studentPaymentKey = (studentId, className, description) =>
  `id:${String(studentId)}|${normClassKey(className)}|${normTextKey(description)}`;

const legacyPaymentKey = (name, className, description) =>
  `legacy:${normTextKey(name)}|${normClassKey(className)}|${normTextKey(description)}`;

const paymentRowKey = (row) => hasStudentId(row?.studentid)
  ? studentPaymentKey(row.studentid, row.class, row.description)
  : legacyPaymentKey(row?.name, row?.class, row?.description);

const amountNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

// Split a total in minor units so every student receives a valid two-decimal
// amount and the rounded shares always add back to the exact entered total.
const splitAmount = (value, count) => {
  const totalMinor = Math.max(0, Math.round(amountNumber(value) * 100));
  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor % count;
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 100);
};

const aggregatePaymentRows = (rows) => {
  const merged = new Map();
  for (const row of rows) {
    const key = paymentRowKey(row);
    const existing = merged.get(key);
    if (existing) {
      existing.amountpaid = Number((amountNumber(existing.amountpaid) + amountNumber(row.amountpaid)).toFixed(2));
    } else {
      merged.set(key, { ...row, amountpaid: amountNumber(row.amountpaid) });
    }
  }
  return [...merged.values()];
};

const NewPayment = () => {
    const [user, setUser] = useState();
    const [teacherAuth, setTeacherAuth] = useState([]);
    const [userAuth, setUserAuthState] = useState([]);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    const formattedDate = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

    const [selectedPayments, setSelectedPayments] = useState([]);
    const [paymentAmounts, setPaymentAmounts] = useState({});
    const [currentTerm, setCurrentTerm] = useState('');
    const [name, setName] = useState('');
    const [newclass, setNewClass] = useState('');
    const [newSex, setNewSex] = useState('');
    const [newInvoiceNO, setNewInvoiceNO] = useState('');
    const [newDate, setNewDate] = useState(formattedDate);
    const [newPaymentDescription, setNewPaymentDescription] = useState('');
    const [studentsOptions, setStudentsOptions] = useState([]);
    const [students, setStudents] = useState([]);
    const [paymentMode, setPaymentMode] = useState("single");
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);
    const [bulkClassFilter, setBulkClassFilter] = useState("");
    const [bulkSearch, setBulkSearch] = useState("");
    const [bulkAllocations, setBulkAllocations] = useState([]);
    const [bulkSexOverrides, setBulkSexOverrides] = useState({});
    const [processing, setProcessing] = useState(false);
    const [image, setImage] = useState(null);
    const [receiptImageUrl, setReceiptImageUrl] = useState(null);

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
                const [userData, teacherData] = await Promise.all([
                    supabase.from('spring_userauth').select('email'),
                    supabase.from('spring_teacherauth').select('email')
                ]);
                
                // Handle user auth data
                if (userData.error) throw userData.error;
                setUserAuthState(userData.data || []);
                
                // Handle teacher auth data
                if (teacherData.error) throw teacherData.error;
                setTeacherAuth(teacherData.data || []);
                
                // Check if user is a teacher and redirect if needed
                const isTeacher = teacherData.data && teacherData.data.some(auth => auth.email === currentUser?.user_metadata?.email);
                if (isTeacher) {
                    router.push('/home');
                    return;
                }
                
                // Fetch students data
                const { data: studentsData, error: studentsError } = await supabase
                    .from('spring_student')
                    .select('id, name, class, sex');
                if (studentsError) throw studentsError;
                const sortedStudents = [...(studentsData || [])]
                    .filter((student) => student?.name)
                    .sort((a, b) =>
                        normClassKey(a.class).localeCompare(normClassKey(b.class)) ||
                        String(a.name).localeCompare(String(b.name))
                    );
                setStudents(sortedStudents);
                setStudentsOptions(sortedStudents.map((student) => student.name).sort((a, b) => a.localeCompare(b)));
                
                InvoiceGenerator();
            } catch (error) {
                console.error('Error initializing data:', error);
                toast.error("Failed to fetch data. Please check your internet connection.");
            } finally {
                // Only set loading to false after all verification is complete
                setLoading(false);
            }
        };
        
        initializeData();
    }, [router]);

    // Check if the current user is a teacher
    const isTeacher = user && teacherAuth && teacherAuth.some && teacherAuth.some(auth => auth.email === user?.user_metadata?.email);
    
    // If user is a teacher, redirect to home - this useEffect is no longer needed since we handle it in initializeData
    
    const InvoiceGenerator = () => {
        const randomCode = Math.floor(100000 + Math.random() * 900000);
        setNewInvoiceNO(randomCode);
    };

    const handlePaymentCheckboxChange = (payment) => {
        setSelectedPayments((prevSelected) => {
            if (prevSelected.includes(payment)) {
                const updatedSelected = prevSelected.filter((item) => item !== payment);
                const updatedAmounts = { ...paymentAmounts };
                delete updatedAmounts[payment];
                setPaymentAmounts(updatedAmounts);
                return updatedSelected;
            } else {
                return [...prevSelected, payment];
            }
        });
    };

    const handleAmountChange = (payment, amount) => {
        setPaymentAmounts((prev) => ({
            ...prev,
            [payment]: amount,
        }));
    };

    // Get current user's email for audit trail
    const getCurrentUserEmail = () => {
        return user?.user_metadata?.email || 'Unknown User';
    };

    // Resolve the acting user's role for audit logging
    const getAuditRole = () => {
        const em = getCurrentUserEmail();
        if ((userAuth || []).some((a) => a.email === em)) return "admin";
        if ((teacherAuth || []).some((a) => a.email === em)) return "teacher";
        return "";
    };

    const notifyPayment = (action, paymentData, recordId, sendNotification = true) => {
        const currentUserEmail = getCurrentUserEmail();
        const subject = action === "payment_update" ? "Payment Updated" : "New Payment Created";
        const message = `${action === "payment_update" ? "A payment record has been updated" : "A new payment record has been created"} by ${currentUserEmail}:

Student Name: ${paymentData.name}
Class: ${paymentData.class}
Payment Type: ${paymentData.description}
Amount: ${paymentData.amountpaid}
Term: ${paymentData.currentterm}
Invoice: ${paymentData.invoiceno}
Date: ${paymentData.date}`;
        if (sendNotification) {
            sendEmailNotification(supabase, subject, message);
        }

        logAction(supabase, {
            email: currentUserEmail,
            role: getAuditRole(),
            action,
            targetTable: "spring_paymentsinfo",
            recordId,
            details: {
                name: paymentData.name,
                class: paymentData.class,
                studentid: paymentData.studentid || null,
                description: paymentData.description,
                amountpaid: paymentData.amountpaid,
                term: paymentData.currentterm,
                invoiceno: paymentData.invoiceno,
            },
        });
    };

    // Persist a single-student or bulk batch against the existing cumulative
    // payment model. Existing rows are matched by stable student id first, then
    // by the legacy name/class/title/term key. Notification failures never turn
    // a successful database write into a failed payment.
    const persistPayments = async (paymentsToUpload, receiptImageUrl, bulk = false) => {
        const { data: existingPayments, error: fetchError } = await supabase
            .from("spring_paymentsinfo")
            .select("*")
            .ilike("currentterm", currentTerm)
            .order("id", { ascending: true });

        if (fetchError) throw new Error(`Could not load existing payments: ${fetchError.message}`);

        const byStudent = new Map();
        // Only genuinely legacy rows belong in this fallback. Keeping id-bearing
        // rows here would let two students with the same name/class update each
        // other's payment records.
        const byLegacy = new Map();
        const byIdentity = new Map();
        for (const row of existingPayments || []) {
            if (hasStudentId(row.studentid)) {
                const key = studentPaymentKey(row.studentid, row.class, row.description);
                if (!byStudent.has(key)) byStudent.set(key, row);
            }
            const legacyKey = legacyPaymentKey(row.name, row.class, row.description);
            if (!hasStudentId(row.studentid) && !byLegacy.has(legacyKey)) {
                byLegacy.set(legacyKey, row);
            }
            if (!byIdentity.has(legacyKey)) byIdentity.set(legacyKey, row);
        }

        const successful = [];
        const failed = [];

        for (const paymentData of paymentsToUpload) {
            try {
                const existing = hasStudentId(paymentData.studentid)
                    ? byStudent.get(studentPaymentKey(paymentData.studentid, paymentData.class, paymentData.description)) ||
                        byLegacy.get(legacyPaymentKey(paymentData.name, paymentData.class, paymentData.description))
                    : byIdentity.get(legacyPaymentKey(paymentData.name, paymentData.class, paymentData.description)) ||
                        byLegacy.get(legacyPaymentKey(paymentData.name, paymentData.class, paymentData.description));

                if (existing) {
                    const updatedAmount = Number((amountNumber(existing.amountpaid) + amountNumber(paymentData.amountpaid)).toFixed(2));
                    const { error: updateError } = await supabase
                        .from("spring_paymentsinfo")
                        .update({
                            amountpaid: updatedAmount,
                            date: newDate,
                            invoiceno: paymentData.invoiceno || existing.invoiceno,
                            paymentdescription: newPaymentDescription || existing.paymentdescription,
                            receiptimage: receiptImageUrl || existing.receiptimage,
                            ...(hasStudentId(paymentData.studentid) ? { studentid: paymentData.studentid } : {}),
                        })
                        .eq("id", existing.id);

                    if (updateError) throw new Error(updateError.message);
                    existing.amountpaid = updatedAmount;
                    if (hasStudentId(paymentData.studentid)) {
                        existing.studentid = paymentData.studentid;
                        byStudent.set(studentPaymentKey(existing.studentid, existing.class, existing.description), existing);
                        byLegacy.delete(legacyPaymentKey(existing.name, existing.class, existing.description));
                    }
                    successful.push(paymentData);
                    notifyPayment("payment_update", paymentData, existing.id, !bulk);
                } else {
                    const { data: inserted, error: insertError } = await supabase
                        .from("spring_paymentsinfo")
                        .insert([paymentData])
                        .select("id")
                        .single();

                    if (insertError) throw new Error(insertError.message);
                    const savedRow = { ...paymentData, id: inserted?.id };
                    const legacyKey = legacyPaymentKey(savedRow.name, savedRow.class, savedRow.description);
                    if (hasStudentId(savedRow.studentid)) {
                        byStudent.set(studentPaymentKey(savedRow.studentid, savedRow.class, savedRow.description), savedRow);
                    } else if (!byLegacy.has(legacyKey)) {
                        byLegacy.set(legacyKey, savedRow);
                    }
                    if (!byIdentity.has(legacyKey)) byIdentity.set(legacyKey, savedRow);
                    successful.push(paymentData);
                    notifyPayment("payment_create", paymentData, inserted?.id, !bulk);
                }
            } catch (error) {
                failed.push({ ...paymentData, error: error.message });
            }
        }

        if (bulk && successful.length > 0) {
            const total = successful.reduce((sum, row) => sum + amountNumber(row.amountpaid), 0);
            sendEmailNotification(
                supabase,
                "Bulk Payment Recorded",
                `${successful.length} payment record(s) totalling ₦${total.toLocaleString()} were recorded by ${getCurrentUserEmail()} for ${currentTerm}, invoice ${newInvoiceNO}.`
            );
        }

        return { successful, failed };
    };

    let printWindowRef = null;

    const printReceipt = (receiptData) => {
        if (printWindowRef && !printWindowRef.closed) {
            printWindowRef.focus();
            return;
        }

        printWindowRef = window.open("", "_blank");
        if (printWindowRef) {
            printWindowRef.document.write(`
            <html>
  <head>
    <title>Receipt</title>
    <link
      rel="stylesheet"
      href="https://stackpath.bootstrapcdn.com/bootstrap/4.5.2/css/bootstrap.min.css"
    />
    <style>
      body {
        font-family: Arial, sans-serif;
        margin: 0;
        padding: 20px;
      }
      .receipt {
        margin: 20px;
        padding: 20px;
        border: 1px solid #ccc;
        border-radius: 5px;
        background-image: url('${backgroundImage}');
        background-size: cover;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
      }
      .receipt h2 {
        text-align: center;
        margin-top: 130px;
        font-weight: 900;
        color: green;
      }
      .form-group {
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        padding: 20px;
        padding-right: 70px
      }
      .receipt h5 {
        margin: 5px 0;
      }
      .receipt .header {
        font-weight: bold;
        margin-top: 15px;
        margin-bottom: 15px;
      }
      .receipt .footer {
        margin-top: 20px;
        text-align: center;
        background-color: rgb(3, 148, 25);
        padding: 10px;
        font-size: 20px;
        color: white;
        font-weight: bold;
      }
        span{
        margin-left: 30px;
        padding: 3px 10px;
        font-weight: 700;
        }
        .span{
        width: 150px;
        font-weight: 400;
        }
    </style>
  </head>
  <body>
    <div class="receipt">
      <h2 class="mb-4">Receipt</h2>
      <div class="form-group">
      <h5 class="header"><span class='span'>Name: </span><span>${receiptData.name}</span></h5>
      <h5 class="header"><span class='span'>Description: </span><span>${receiptData.description}</span></h5>
      <h5 class="header"><span class='span'>Term: </span><span>${receiptData.currentterm}</span></h5>
      <h5 class="header"><span class='span'>Invoice No: </span><span>${receiptData.invoiceno}</span></h5>
      <h5 class="header"><span class='span'>Class: </span><span>${receiptData.class}</span></h5>
      <h5 class="header"><span class='span'>Amount Paid: </span><span>${receiptData.amountpaid}</span></h5>
      <h5 class="header"><span class='span'>Date: </span><span>${receiptData.date}</span></h5>
      <h5 class="header">
        <span class='span'>Payment Description: </span><span>${receiptData.paymentdescription}</span>
      </h5>
      </div>
      <div class="footer">Thank you for doing business!</div>
    </div>
  </body>
</html>
        `);

            printWindowRef.document.close();

            const intervalCheck = setInterval(() => {
                const receiptElem = printWindowRef.document.querySelector(".receipt");
                if (receiptElem && getComputedStyle(receiptElem).backgroundImage !== "none") {
                    clearInterval(intervalCheck);
                    setTimeout(() => {
                        printWindowRef.print();
                    }, 500);
                }
            }, 100);
        } else {
            toast.error("Failed to open print window. Please check your browser settings.");
        }
    };

    // Canonical Creche → Year 12 list (see utils/classOptions.js)
    const classOptions = CLASS_OPTIONS;

    const sexOptions = ['Male', 'Female'];

    const paymentOptions = [
        'School Fees', 'Skill acquisition', 'Exam fee', 'Nursery Uniform', 'Primary Uniform', 'Js Uniform', 'Ss Uniform',
        'PreNursery1 Textbook', 'PreNursery2 Textbook', 'Nursery Textbook', 'Primary Textbook', 'Js Textbook', 'Ss Textbook',
        'Nursery Exercise Book', 'Primary Exercise Book', 'Secondary Exercise Book', 'Waec Fee Art', 'Waec Fee Science',
        'Bus Fee', 'Excursion Fee', 'Party Fee', 'Inter-house Sport Fee', 'Development Levy', 'Medicals', 'PTA', 'Admission Form'
    ];

    const currentTermOptions = ['1st Term', '2nd Term', '3rd Term'];

    const paymentDescriptionOptions = ['Paid via Cash', 'Paid via POS', 'Paid via Bank Transfer', 'Paid via Bank Deposit'];

    const formItems = [
        { type: "studentsdropdown", label: "NAME", placeholder: "Select Student Name", value: name, setValue: setName, option: studentsOptions },
        { type: "dropdown", label: "CLASS", value: newclass, setValue: setNewClass, placeholder: "Select Student Class", option: classOptions },
        { type: "termdropdown", label: "CURRENT TERM", placeholder: "Select Current Term", value: currentTerm, setValue: setCurrentTerm, option: currentTermOptions },
        { type: "sexDropdown", label: "GENDER", value: newSex, setValue: setNewSex, placeholder: "Select Student Gender", option: sexOptions },
        { type: "input", label: "INVOICE NO", placeholder: "Enter invoice/receipt number", value: newInvoiceNO, setValue: setNewInvoiceNO },
        { type: "display", label: "DATE", placeholder: "DATE", value: newDate, setValue: setNewDate },
        { type: "paymentDescriptionDropdown", label: "PAYMENT DESCRIPTION", placeholder: "Enter payment description", value: newPaymentDescription, setValue: setNewPaymentDescription, option: paymentDescriptionOptions },
    ];

    const bulkFormItems = formItems.filter(
        (item) => !["NAME", "CLASS", "GENDER"].includes(item.label)
    );

    const uploadImage = async () => {
        if (!image) return null;

        try {
            const fileExt = image.name.split('.').pop();
            const fileName = `${uuid()}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;

            const { data, error } = await supabase
                .storage
                .from('images')
                .upload(filePath, image);

            if (error) {
                toast.error('Error uploading image: ' + error.message);
                return null;
            } else {
                // Get the public URL of the uploaded image using the correct CDN URL
                const publicUrl = `https://btnatydmfunhwgoeguus.supabase.co/storage/v1/object/public/images/${filePath}`;
                
                setReceiptImageUrl(publicUrl);
                toast.success('Image uploaded successfully!');
                return publicUrl; // Return the image URL
            }
        } catch (error) {
            toast.error('Error uploading image: ' + error.message);
            return null;
        }
    };

    const selectedTotal = selectedPayments.reduce((sum, p) => sum + (amountNumber(paymentAmounts[p])), 0);

    const bulkClassOptions = canonicalizeClasses(students.map((student) => student.class));
    const selectedStudents = selectedStudentIds
        .map((id) => students.find((student) => String(student.id) === String(id)))
        .filter(Boolean);
    const selectedStudentMap = new Map(selectedStudents.map((student) => [String(student.id), student]));
    const visibleBulkStudents = students.filter((student) => {
        const matchesClass = !bulkClassFilter || normClassKey(student.class) === normClassKey(bulkClassFilter);
        const query = normTextKey(bulkSearch);
        const matchesSearch = !query || normTextKey(student.name).includes(query) || normTextKey(student.class).includes(query);
        return matchesClass && matchesSearch;
    });
    const allVisibleSelected = visibleBulkStudents.length > 0 &&
        visibleBulkStudents.every((student) => selectedStudentIds.includes(String(student.id)));

    const getBulkSex = (student) => bulkSexOverrides[String(student.id)] || student.sex || "";

    const toggleBulkStudent = (studentId) => {
        const key = String(studentId);
        const next = selectedStudentIds.includes(key)
            ? selectedStudentIds.filter((id) => id !== key)
            : [...selectedStudentIds, key];
        setSelectedStudentIds(next);
        setBulkAllocations((prev) => prev
            .map((allocation) => ({
                ...allocation,
                studentIds: allocation.studentIds.filter((id) => next.includes(id)),
            }))
            .filter((allocation) => allocation.studentIds.length > 0)
        );
    };

    const toggleAllVisibleStudents = () => {
        const visibleIds = visibleBulkStudents.map((student) => String(student.id));
        const next = allVisibleSelected
            ? selectedStudentIds.filter((id) => !visibleIds.includes(id))
            : [...new Set([...selectedStudentIds, ...visibleIds])];
        setSelectedStudentIds(next);
        setBulkAllocations((prev) => prev
            .map((allocation) => ({
                ...allocation,
                studentIds: allocation.studentIds.filter((id) => next.includes(id)),
            }))
            .filter((allocation) => allocation.studentIds.length > 0)
        );
    };

    const clearBulkStudents = () => {
        setSelectedStudentIds([]);
        setBulkAllocations([]);
        setBulkSexOverrides({});
    };

    const addBulkAllocation = () => {
        if (selectedStudentIds.length === 0) {
            toast.error("Select at least one student first");
            return;
        }
        setBulkAllocations((prev) => [
            ...prev,
            {
                id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                payment: "",
                mode: "per_student",
                amount: "",
                studentIds: [...selectedStudentIds],
                amounts: {},
            },
        ]);
    };

    const updateBulkAllocation = (allocationId, changes) => {
        setBulkAllocations((prev) => prev.map((allocation) =>
            allocation.id === allocationId ? { ...allocation, ...changes } : allocation
        ));
    };

    const removeBulkAllocation = (allocationId) => {
        setBulkAllocations((prev) => prev.filter((allocation) => allocation.id !== allocationId));
    };

    const toggleAllocationStudent = (allocationId, studentId) => {
        const key = String(studentId);
        setBulkAllocations((prev) => prev.map((allocation) => {
            if (allocation.id !== allocationId) return allocation;
            const studentIds = allocation.studentIds.includes(key)
                ? allocation.studentIds.filter((id) => id !== key)
                : [...allocation.studentIds, key];
            return { ...allocation, studentIds };
        }));
    };

    const setAllocationTargets = (allocationId, studentIds) => {
        updateBulkAllocation(allocationId, { studentIds });
    };

    const getAllocationBreakdown = (allocation) => {
        const targets = allocation.studentIds
            .map((id) => selectedStudentMap.get(id))
            .filter(Boolean);
        let rows;
        if (allocation.mode === "custom") {
            rows = targets.map((student) => ({
                student,
                amount: amountNumber(allocation.amounts[String(student.id)]),
            }));
        } else if (allocation.mode === "split_total") {
            const shares = splitAmount(allocation.amount, targets.length);
            rows = targets.map((student, index) => ({ student, amount: shares[index] }));
        } else {
            rows = targets.map((student) => ({ student, amount: amountNumber(allocation.amount) }));
        }
        return { targets, rows, total: rows.reduce((sum, row) => sum + row.amount, 0) };
    };

    const bulkPreviewRows = aggregatePaymentRows(
        bulkAllocations.flatMap((allocation) => {
            if (!allocation.payment) return [];
            return getAllocationBreakdown(allocation).rows
                .filter((row) => row.amount > 0)
                .map((row) => ({
                    studentid: String(row.student.id),
                    name: row.student.name,
                    class: canonClass(row.student.class),
                    sex: getBulkSex(row.student),
                    description: allocation.payment,
                    amountpaid: row.amount,
                }));
        })
    );
    const bulkTotal = bulkPreviewRows.reduce((sum, row) => sum + amountNumber(row.amountpaid), 0);
    const bulkCoveredStudentIds = new Set(bulkPreviewRows.map((row) => String(row.studentid)));
    const bulkStudentsWithoutPayment = selectedStudents.filter(
        (student) => !bulkCoveredStudentIds.has(String(student.id))
    );

    const buildSinglePaymentRows = () => {
        if (selectedPayments.length === 0 || !currentTerm || !name || !newclass || !newSex || !newInvoiceNO || !newDate) {
            toast.error("Please complete the student, term, invoice and date fields");
            return null;
        }
        const invalidPayment = selectedPayments.find((payment) => amountNumber(paymentAmounts[payment]) <= 0);
        if (invalidPayment) {
            toast.error(`Enter an amount greater than zero for ${invalidPayment}`);
            return null;
        }
        const matchedStudents = students.filter((student) =>
            normTextKey(student.name) === normTextKey(name) && normClassKey(student.class) === normClassKey(newclass)
        );
        const studentId = matchedStudents.length === 1 ? String(matchedStudents[0].id) : null;
        return aggregatePaymentRows(selectedPayments.map((payment) => ({
            studentid: studentId,
            description: payment,
            currentterm: currentTerm,
            name,
            class: canonClass(newclass),
            sex: newSex,
            invoiceno: newInvoiceNO,
            date: newDate,
            amountpaid: amountNumber(paymentAmounts[payment]),
            paymentdescription: newPaymentDescription,
            user_id: user.id,
        })));
    };

    const buildBulkPaymentRows = () => {
        if (selectedStudents.length === 0) {
            toast.error("Select at least one student");
            return null;
        }
        if (!currentTerm || !newInvoiceNO || !newDate) {
            toast.error("Please complete the term, invoice and date fields");
            return null;
        }
        if (bulkAllocations.length === 0) {
            toast.error("Add at least one payment allocation");
            return null;
        }

        const rows = [];
        const covered = new Set();
        for (const allocation of bulkAllocations) {
            if (!allocation.payment) {
                toast.error("Choose a payment title for every allocation");
                return null;
            }
            const { targets, rows: amountRows } = getAllocationBreakdown(allocation);
            if (targets.length === 0) {
                toast.error(`Select at least one student for ${allocation.payment}`);
                return null;
            }
            if (allocation.mode !== "custom" && amountNumber(allocation.amount) <= 0) {
                toast.error(`Enter an amount greater than zero for ${allocation.payment}`);
                return null;
            }
            for (const row of amountRows) {
                if (row.amount <= 0) {
                    toast.error(`Every targeted student needs an amount greater than zero for ${allocation.payment}`);
                    return null;
                }
                if (!row.student.class) {
                    toast.error(`${row.student.name} has no class on the student record`);
                    return null;
                }
                const sex = getBulkSex(row.student);
                if (!sex) {
                    toast.error(`Choose a gender for ${row.student.name} before recording payment`);
                    return null;
                }
                covered.add(String(row.student.id));
                rows.push({
                    studentid: String(row.student.id),
                    description: allocation.payment,
                    currentterm: currentTerm,
                    name: row.student.name,
                    class: canonClass(row.student.class),
                    sex,
                    invoiceno: newInvoiceNO,
                    date: newDate,
                    amountpaid: row.amount,
                    paymentdescription: newPaymentDescription,
                    user_id: user.id,
                });
            }
        }

        const uncovered = selectedStudents.find((student) => !covered.has(String(student.id)));
        if (uncovered) {
            toast.error(`${uncovered.name} has no payment allocation. Assign a payment or deselect the student.`);
            return null;
        }
        return aggregatePaymentRows(rows);
    };

    const resetPaymentForm = () => {
        setSelectedPayments([]);
        setPaymentAmounts({});
        setCurrentTerm("");
        setName("");
        setNewClass("");
        setNewSex("");
        setNewInvoiceNO("");
        setNewPaymentDescription("");
        setNewDate(formattedDate);
        setSelectedStudentIds([]);
        setBulkAllocations([]);
        setBulkSexOverrides({});
        setBulkClassFilter("");
        setBulkSearch("");
        setImage(null);
        setReceiptImageUrl(null);
        InvoiceGenerator();
    };

    const retainFailedBulkRows = (failedRows) => {
        const failedKeys = new Set(failedRows.map(paymentRowKey));
        const remaining = bulkAllocations
            .map((allocation) => ({
                ...allocation,
                studentIds: allocation.studentIds.filter((studentId) => {
                    const student = selectedStudentMap.get(studentId);
                    return student && failedKeys.has(paymentRowKey({
                        studentid: studentId,
                        class: student.class,
                        description: allocation.payment,
                    }));
                }),
            }))
            .filter((allocation) => allocation.studentIds.length > 0);
        setBulkAllocations(remaining);
        setSelectedStudentIds([...new Set(remaining.flatMap((allocation) => allocation.studentIds))]);
    };

    const handleSubmit = async () => {
        if (processing) return;
        const rows = paymentMode === "bulk" ? buildBulkPaymentRows() : buildSinglePaymentRows();
        if (!rows) return;

        setProcessing(true);
        try {
            const imageUrl = image ? await uploadImage() : receiptImageUrl;
            if (image && !imageUrl) {
                toast.error("Receipt upload failed. No payments were recorded.");
                return;
            }
            const withReceipt = rows.map((row) => ({ ...row, receiptimage: imageUrl || null }));
            const { successful, failed } = await persistPayments(withReceipt, imageUrl, paymentMode === "bulk");

            if (failed.length === 0) {
                toast.success(paymentMode === "bulk"
                    ? `${successful.length} payment record(s) recorded successfully`
                    : `${successful.length} payment record(s) saved successfully`);
                resetPaymentForm();
                router.push("/payments");
                return;
            }

            if (paymentMode === "bulk") {
                retainFailedBulkRows(failed);
            } else {
                const failedDescriptions = new Set(failed.map((row) => row.description));
                setSelectedPayments((prev) => prev.filter((payment) => failedDescriptions.has(payment)));
                setPaymentAmounts(Object.fromEntries(
                    Object.entries(paymentAmounts).filter(([payment]) => failedDescriptions.has(payment))
                ));
            }
            toast.error(`${successful.length} payment record(s) saved, ${failed.length} failed. Only the failed items remain for retry.`);
            failed.slice(0, 3).forEach((row) => toast.error(`${row.name} · ${row.description}: ${row.error}`));
        } catch (error) {
            console.error("Error handling payment creation:", error);
            toast.error("Error creating payments: " + error.message);
        } finally {
            setProcessing(false);
        }
    };

    const renderFormFields = (items, prefix) => items.map((item, index) => (
        <label className="ap-field" key={`${prefix}-${index}`}>
            <span className="ap-label">{item.label}</span>
            {item.type === "dropdown" ||
                item.type === "termdropdown" ||
                item.type === "studentsdropdown" ||
                item.type === "sexDropdown" ||
                item.type === "paymentDescriptionDropdown" ? (
                <select
                    id={`${prefix}-${index}`}
                    className="ap-input"
                    value={item.value}
                    onChange={(e) => item.setValue(e.target.value)}
                >
                    <option value="" disabled>{item.placeholder}</option>
                    {item.option && item.option.map((op, idx) => <option key={idx} value={op}>{op}</option>)}
                </select>
            ) : (
                <input
                    type={item.mainType || "text"}
                    id={`${prefix}-${index}`}
                    className="ap-input"
                    placeholder={item.placeholder}
                    value={item.value}
                    onChange={(e) => item.setValue(e.target.value)}
                />
            )}
        </label>
    ));

    return (
        <>
            <ToastContainer />
            {loading ? (
                <div className="ap-loading">
                    <div className="ap-spinner" />
                    <div>Verifying credentials...</div>
                </div>
            ) : user && Object.keys(user).length !== 0 && ((userAuth && userAuth.some && userAuth.some(auth => auth.email === user?.user_metadata?.email)) || isDevAccount(user?.user_metadata?.email)) ? (
                <div className="ap-page">
                    <div className="ap-head">
                        <div>
                            <h1 className="ap-title">
                                <span className="ap-title-ic"><RiMoneyDollarCircleLine /></span>
                                Record New Payment
                            </h1>
                            <p className="ap-sub">Record one student or allocate payments across multiple students.</p>
                        </div>
                        <div className="ap-pills">
                            {paymentMode === "bulk" ? (
                                <>
                                    <span className="ap-pill"><RiGroupLine /> {selectedStudents.length} student(s) selected</span>
                                    <span className="ap-pill blue"><RiWalletLine /> ₦ {bulkTotal.toLocaleString()}</span>
                                </>
                            ) : (
                                <>
                                    <span className="ap-pill"><RiCheckboxCircleLine /> {selectedPayments.length} item(s) selected</span>
                                    <span className="ap-pill blue"><RiWalletLine /> ₦ {selectedTotal.toLocaleString()}</span>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="bulk-mode-switch" role="tablist" aria-label="Payment recording mode">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={paymentMode === "single"}
                            className={paymentMode === "single" ? "active" : ""}
                            onClick={() => setPaymentMode("single")}
                            disabled={processing}
                        >
                            <RiUserLine /> Single Student
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={paymentMode === "bulk"}
                            className={paymentMode === "bulk" ? "active" : ""}
                            onClick={() => setPaymentMode("bulk")}
                            disabled={processing}
                        >
                            <RiGroupLine /> Multiple Students
                        </button>
                    </div>

                    <form onSubmit={(event) => event.preventDefault()}>
                        <fieldset className="bulk-payment-fieldset" disabled={processing}>
                        {paymentMode === "single" ? (
                            <>
                                {/* Payment Options Grid */}
                                <div className="ap-card">
                                    <div className="ap-card-head">
                                        <span className="ic"><RiWalletLine /></span>
                                        Select Payment Titles &amp; Enter Amounts
                                        <span className="ap-card-sub">{selectedPayments.length} selected</span>
                                    </div>
                                    <div className="ap-card-body">
                                        <div className="ap-form-grid three">
                                            {paymentOptions.map((payment, index) => (
                                                <div
                                                    key={index}
                                                    className="ap-field"
                                                    style={{ padding: '9px 11px', border: '1px solid var(--card-border, #e5e7eb)', borderRadius: 10, marginBottom: 0 }}
                                                >
                                                    <label className="ap-label" htmlFor={`payment-${index}`} style={{ cursor: 'pointer', textTransform: 'none', fontSize: '0.8rem', letterSpacing: 0 }}>
                                                        <input
                                                            type="checkbox"
                                                            className="form-check-input me-2"
                                                            id={`payment-${index}`}
                                                            checked={selectedPayments.includes(payment)}
                                                            onChange={() => handlePaymentCheckboxChange(payment)}
                                                        />
                                                        {payment}
                                                    </label>
                                                    {selectedPayments.includes(payment) && (
                                                        <input
                                                            type="number"
                                                            min="0.01"
                                                            step="0.01"
                                                            className="ap-input"
                                                            placeholder={`Amount for ${payment}`}
                                                            value={paymentAmounts[payment] || ""}
                                                            onChange={(e) => handleAmountChange(payment, e.target.value)}
                                                        />
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="ap-card">
                                    <div className="ap-card-head">
                                        <span className="ic blue"><RiSecurePaymentLine /></span>
                                        Student Details
                                    </div>
                                    <div className="ap-card-body">
                                        <div className="ap-form-grid">
                                            {renderFormFields(formItems.slice(0, 3), "single-student")}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                {/* Bulk student selection */}
                                <div className="ap-card">
                                    <div className="ap-card-head">
                                        <span className="ic blue"><RiGroupLine /></span>
                                        Select Students
                                        <span className="ap-card-sub">{selectedStudents.length} selected</span>
                                    </div>
                                    <div className="ap-card-body">
                                        <div className="bulk-selection-toolbar">
                                            <div className="ap-search">
                                                <RiSearchLine />
                                                <input
                                                    type="text"
                                                    className="ap-input"
                                                    placeholder="Search by student name or class"
                                                    value={bulkSearch}
                                                    onChange={(event) => setBulkSearch(event.target.value)}
                                                    aria-label="Search students for bulk payment"
                                                />
                                            </div>
                                            <select
                                                className="ap-input"
                                                value={bulkClassFilter}
                                                onChange={(event) => setBulkClassFilter(event.target.value)}
                                                aria-label="Filter students by class"
                                            >
                                                <option value="">All classes</option>
                                                {bulkClassOptions.map((className) => <option key={className} value={className}>{className}</option>)}
                                            </select>
                                            <button type="button" className="ap-btn soft" onClick={toggleAllVisibleStudents}>
                                                {allVisibleSelected ? "Clear visible" : "Select visible"}
                                            </button>
                                            <button type="button" className="ap-btn ghost" onClick={clearBulkStudents} disabled={selectedStudents.length === 0}>
                                                Clear all
                                            </button>
                                        </div>

                                        <div className="bulk-student-list">
                                            {visibleBulkStudents.length === 0 ? (
                                                <div className="ap-empty">No students match the current filters.</div>
                                            ) : visibleBulkStudents.map((student) => {
                                                const key = String(student.id);
                                                const selected = selectedStudentIds.includes(key);
                                                return (
                                                    <div className={`bulk-student-row ${selected ? "selected" : ""}`} key={key}>
                                                        <label className="bulk-student-check">
                                                            <input
                                                                type="checkbox"
                                                                checked={selected}
                                                                onChange={() => toggleBulkStudent(key)}
                                                            />
                                                            <span>
                                                                <strong>{student.name}</strong>
                                                                <small>{canonClass(student.class) || "No class on record"}</small>
                                                            </span>
                                                        </label>
                                                        {selected && !getBulkSex(student) ? (
                                                            <select
                                                                className="ap-input bulk-sex-select"
                                                                value=""
                                                                onChange={(event) => setBulkSexOverrides((prev) => ({ ...prev, [key]: event.target.value }))}
                                                                aria-label={`Gender for ${student.name}`}
                                                            >
                                                                <option value="" disabled>Choose gender</option>
                                                                {sexOptions.map((sex) => <option key={sex} value={sex}>{sex}</option>)}
                                                            </select>
                                                        ) : (
                                                            <span className="ap-badge neutral">{getBulkSex(student) || "—"}</span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {selectedStudents.length > 0 && (
                                            <div className="bulk-selected-strip">
                                                {selectedStudents.map((student) => (
                                                    <span className="bulk-selected-chip" key={student.id}>
                                                        {student.name} · {canonClass(student.class)}
                                                        <button type="button" onClick={() => toggleBulkStudent(student.id)} aria-label={`Remove ${student.name}`}>
                                                            <RiCloseLine />
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Payment allocation builder */}
                                <div className="ap-card">
                                    <div className="ap-card-head">
                                        <span className="ic amber"><RiWalletLine /></span>
                                        Payment Allocations
                                        <button type="button" className="ap-btn soft bulk-add-allocation" onClick={addBulkAllocation}>
                                            <RiAddLine /> Add Allocation
                                        </button>
                                    </div>
                                    <div className="ap-card-body">
                                        {bulkAllocations.length === 0 ? (
                                            <div className="ap-empty">
                                                <RiWalletLine />
                                                <div>Select students, then add a payment allocation. One allocation can target one or many students.</div>
                                            </div>
                                        ) : bulkAllocations.map((allocation, allocationIndex) => {
                                            const breakdown = getAllocationBreakdown(allocation);
                                            const targetedStudents = selectedStudents.filter((student) => allocation.studentIds.includes(String(student.id)));
                                            return (
                                                <div className="bulk-allocation" key={allocation.id}>
                                                    <div className="bulk-allocation-head">
                                                        <strong>Allocation {allocationIndex + 1}</strong>
                                                        <button type="button" className="ap-btn red" onClick={() => removeBulkAllocation(allocation.id)}>
                                                            <RiDeleteBinLine /> Remove
                                                        </button>
                                                    </div>
                                                    <div className="bulk-allocation-grid">
                                                        <label className="ap-field">
                                                            <span className="ap-label">Payment title</span>
                                                            <select
                                                                className="ap-input"
                                                                value={allocation.payment}
                                                                onChange={(event) => updateBulkAllocation(allocation.id, { payment: event.target.value })}
                                                            >
                                                                <option value="" disabled>Select payment title</option>
                                                                {paymentOptions.map((payment) => <option key={payment} value={payment}>{payment}</option>)}
                                                            </select>
                                                        </label>
                                                        <label className="ap-field">
                                                            <span className="ap-label">Amount mode</span>
                                                            <select
                                                                className="ap-input"
                                                                value={allocation.mode}
                                                                onChange={(event) => updateBulkAllocation(allocation.id, { mode: event.target.value })}
                                                            >
                                                                <option value="per_student">Same amount for each student</option>
                                                                <option value="split_total">Split one total equally</option>
                                                                <option value="custom">Custom amount per student</option>
                                                            </select>
                                                        </label>
                                                        {allocation.mode !== "custom" && (
                                                            <label className="ap-field">
                                                                <span className="ap-label">{allocation.mode === "split_total" ? "Total to split" : "Amount per student"}</span>
                                                                <input
                                                                    type="number"
                                                                    min="0.01"
                                                                    step="0.01"
                                                                    className="ap-input"
                                                                    placeholder="0.00"
                                                                    value={allocation.amount}
                                                                    onChange={(event) => updateBulkAllocation(allocation.id, { amount: event.target.value })}
                                                                />
                                                            </label>
                                                        )}
                                                    </div>

                                                    <div className="bulk-target-head">
                                                        <span>Apply to {breakdown.targets.length} selected student(s)</span>
                                                        <div>
                                                            <button type="button" onClick={() => setAllocationTargets(allocation.id, selectedStudentIds)}>Select all</button>
                                                            <button type="button" onClick={() => setAllocationTargets(allocation.id, [])}>Clear</button>
                                                        </div>
                                                    </div>
                                                    <div className="bulk-target-grid">
                                                        {selectedStudents.map((student) => (
                                                            <label key={student.id} className={allocation.studentIds.includes(String(student.id)) ? "selected" : ""}>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={allocation.studentIds.includes(String(student.id))}
                                                                    onChange={() => toggleAllocationStudent(allocation.id, student.id)}
                                                                />
                                                                <span>{student.name}<small>{canonClass(student.class)}</small></span>
                                                            </label>
                                                        ))}
                                                    </div>

                                                    {allocation.mode === "custom" && targetedStudents.length > 0 && (
                                                        <div className="bulk-custom-amounts">
                                                            {targetedStudents.map((student) => (
                                                                <label className="ap-field" key={student.id}>
                                                                    <span className="ap-label">{student.name}</span>
                                                                    <input
                                                                        type="number"
                                                                        min="0.01"
                                                                        step="0.01"
                                                                        className="ap-input"
                                                                        placeholder="0.00"
                                                                        value={allocation.amounts[String(student.id)] || ""}
                                                                        onChange={(event) => updateBulkAllocation(allocation.id, {
                                                                            amounts: { ...allocation.amounts, [String(student.id)]: event.target.value },
                                                                        })}
                                                                    />
                                                                </label>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="bulk-allocation-foot">
                                                        <span>{allocation.payment || "Choose a payment title"}</span>
                                                        <strong>Allocation total: ₦ {breakdown.total.toLocaleString()}</strong>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="ap-card">
                                    <div className="ap-card-head">
                                        <span className="ic blue"><RiCheckboxCircleLine /></span>
                                        Bulk Payment Summary
                                        <span className="ap-card-sub">{bulkPreviewRows.length} student payment row(s)</span>
                                    </div>
                                    <div className="ap-card-body">
                                        <div className="bulk-summary-stats">
                                            <div><span>Students</span><strong>{selectedStudents.length}</strong></div>
                                            <div><span>Allocations</span><strong>{bulkAllocations.length}</strong></div>
                                            <div><span>Payment rows</span><strong>{bulkPreviewRows.length}</strong></div>
                                            <div><span>Total</span><strong>₦ {bulkTotal.toLocaleString()}</strong></div>
                                        </div>
                                        {bulkStudentsWithoutPayment.length > 0 && (
                                            <div className="bulk-warning">
                                                No payment allocated yet: {bulkStudentsWithoutPayment.map((student) => student.name).join(", ")}
                                            </div>
                                        )}
                                        {bulkPreviewRows.length > 0 && (
                                            <div className="bulk-preview-table">
                                                <table className="ap-table">
                                                    <thead><tr><th>Student</th><th>Class</th><th>Payment</th><th>Amount</th></tr></thead>
                                                    <tbody>
                                                        {bulkPreviewRows.map((row) => (
                                                            <tr key={paymentRowKey(row)}>
                                                                <td>{row.name}</td>
                                                                <td>{row.class}</td>
                                                                <td>{row.description}</td>
                                                                <td className="ap-money">₦ {amountNumber(row.amountpaid).toLocaleString()}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}

                        {/* Shared payment details */}
                        <div className="ap-card">
                            <div className="ap-card-head">
                                <span className="ic blue"><RiSecurePaymentLine /></span>
                                {paymentMode === "bulk" ? "Shared Batch Details" : "Payment Details"}
                            </div>
                            <div className="ap-card-body">
                                <div className="ap-form-grid">
                                    {renderFormFields(
                                        paymentMode === "bulk" ? bulkFormItems : formItems.slice(3),
                                        paymentMode === "bulk" ? "bulk" : "single-shared"
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Display uploaded receipt image */}
                        {receiptImageUrl && (
                            <div className="ap-card">
                                <div className="ap-card-head">
                                    <span className="ic amber"><RiReceiptLine /></span>
                                    Uploaded Receipt
                                </div>
                                <div className="ap-card-body">
                                    <img
                                        src={receiptImageUrl}
                                        alt="Uploaded Receipt"
                                        style={{ maxWidth: '100%', maxHeight: '300px', border: '1px solid var(--card-border, #e5e7eb)', borderRadius: '10px' }}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Upload Image */}
                        <div className="ap-card">
                            <div className="ap-card-head">
                                <span className="ic amber"><RiUploadCloud2Line /></span>
                                Upload Receipt Image
                            </div>
                            <div className="ap-card-body">
                                <input
                                    type="file"
                                    className="ap-input"
                                    accept="image/*"
                                    onChange={(e) => setImage(e.target.files[0])}
                                />
                                {image && (
                                    <button
                                        type="button"
                                        className="ap-btn soft"
                                        style={{ marginTop: 12 }}
                                        onClick={async () => {
                                            await uploadImage();
                                        }}
                                        disabled={processing}
                                    >
                                        {processing ? "Uploading..." : "Upload Receipt"}
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Submission Button */}
                        <button
                            type="button"
                            className="ap-btn primary"
                            style={{ padding: '12px 26px', fontSize: '1rem' }}
                            onClick={handleSubmit}
                            disabled={processing}
                        >
                            {processing ? "Processing..." : paymentMode === "bulk"
                                ? `Record ${bulkPreviewRows.length} Payment${bulkPreviewRows.length === 1 ? "" : "s"}`
                                : "Create Payment"}
                        </button>
                        </fieldset>
                    </form>
                </div>
            ) : (
                <div className="ap-denied">
                    <RiErrorWarningLine />
                    <h2>User not authorised</h2>
                    <p>Please login with proper credentials or check your internet connection.</p>
                    <button
                        onClick={() => router.push('/login')}
                        className="ap-btn primary"
                    >
                        Go to Login
                    </button>
                </div>
            )}
        </>
    );
};

export default NewPayment;