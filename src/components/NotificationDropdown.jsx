import React, { useState, useEffect } from "react";
import {
  RiBellLine,
  RiCloseLine,
  RiArrowRightLine,
  RiCalendarCheckLine,
  RiMessage2Line,
  RiMoneyDollarCircleLine,
  RiComputerLine,
  RiBarChart2Line,
  RiDraftLine,
  RiBookOpenLine,
  RiFileTextLine,
  RiArchiveStackLine
} from "react-icons/ri";
import { supabase } from "../supabaseClient";

const NotificationDropdown = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [counts, setCounts] = useState({
    enquiries: 0,
    admissions: 0,
    messages: 0,
    attendance: 0,
    payments: 0,
    cbt: 0,
    results: 0,
    lessons: 0,
    notes: 0,
    assignments: 0,
    submissions: 0
  });

  // Fetch all notification sources
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const results = await Promise.allSettled([
        // Enquiries & Admissions
        supabase.from('spring_enquiries').select('id, name, email, phone, message, created_at').eq('status', 'pending').limit(20),
        // Messages
        supabase.from('spring_messages').select('id, sender, content, created_at').eq('read', false).limit(20),
        // Attendance
        supabase.from('spring_staff_attendance').select('id, staff_name, date, created_at').order('created_at', { ascending: false }).limit(20),
        // Payments
        supabase.from('spring_payments').select('id, student_name, amount, status, created_at').eq('status', 'pending').limit(20),
        // CBT Questions
        supabase.from('spring_cbt_questions').select('id, title, status, created_at').eq('status', 'pending').limit(20),
        // Results
        supabase.from('spring_result_history').select('id, student_name, class, subject, score, created_at').order('created_at', { ascending: false }).limit(20),
        // Lesson Plans
        supabase.from('spring_lesson_plans').select('id, class, subject, week, created_at').order('created_at', { ascending: false }).limit(20),
        // Notes
        supabase.from('spring_notes').select('id, class, subject, title, created_at').order('created_at', { ascending: false }).limit(20),
        // Assignments
        supabase.from('spring_staff_assignments').select('id, class, subject, assignment_type, created_at').order('created_at', { ascending: false }).limit(20),
        // Assignment Submissions
        supabase.from('spring_assignment_submissions').select('id, assignment_id, student_name, status, created_at').eq('status', 'pending').limit(20)
      ]);

      const processed = [];
      const newCounts = { ...counts };

      // Enquiries/Admissions
      if (results[0].status === 'fulfilled' && results[0].value.data) {
        newCounts.enquiries = results[0].value.data.length;
        results[0].value.data.forEach(item => processed.push({
          type: 'enquiries',
          title: `New enquiry from ${item.name}`,
          subtitle: `${item.email} - ${new Date(item.created_at).toLocaleDateString()}`,
          path: '/enquiries',
          id: item.id,
          icon: 'enquiries'
        }));
      }

      // Messages
      if (results[1].status === 'fulfilled' && results[1].value.data) {
        newCounts.messages = results[1].value.data.length;
        results[1].value.data.forEach(item => processed.push({
          type: 'messages',
          title: `New message from ${item.sender}`,
          subtitle: item.content.substring(0, 50) + (item.content.length > 50 ? '...' : ''),
          path: '/messages',
          id: item.id,
          icon: 'messages'
        }));
      }

      // Attendance
      if (results[2].status === 'fulfilled' && results[2].value.data) {
        newCounts.attendance = results[2].value.data.length;
        results[2].value.data.forEach(item => processed.push({
          type: 'attendance',
          title: `${item.staff_name} checked in`,
          subtitle: `Class: ${item.class || 'N/A'} - ${new Date(item.created_at).toLocaleDateString()}`,
          path: '/attendance',
          id: item.id,
          icon: 'attendance'
        }));
      }

      // Payments
      if (results[3].status === 'fulfilled' && results[3].value.data) {
        newCounts.payments = results[3].value.data.length;
        results[3].value.data.forEach(item => processed.push({
          type: 'payments',
          title: `Payment pending: ${item.student_name}`,
          subtitle: `Amount: $${item.amount} - ${item.status}`,
          path: '/payments',
          id: item.id,
          icon: 'payments'
        }));
      }

      // CBT
      if (results[4].status === 'fulfilled' && results[4].value.data) {
        newCounts.cbt = results[4].value.data.length;
        results[4].value.data.forEach(item => processed.push({
          type: 'cbt',
          title: `New CBT question: ${item.title}`,
          subtitle: `Status: ${item.status}`,
          path: '/CBTQuestions',
          id: item.id,
          icon: 'cbt'
        }));
      }

      // Results
      if (results[5].status === 'fulfilled' && results[5].value.data) {
        newCounts.results = results[5].value.data.length;
        results[5].value.data.forEach(item => processed.push({
          type: 'results',
          title: `${item.student_name} - ${item.subject} result`,
          subtitle: `Class: ${item.class} - Score: ${item.score}%`,
          path: '/result',
          id: item.id,
          icon: 'results'
        }));
      }

      // Lesson Plans
      if (results[6].status === 'fulfilled' && results[6].value.data) {
        newCounts.lessons = results[6].value.data.length;
        results[6].value.data.forEach(item => processed.push({
          type: 'lessons',
          title: `New lesson plan: ${item.subject} - ${item.class}`,
          subtitle: `Week ${item.week}`,
          path: '/lesson_plans',
          id: item.id,
          icon: 'lessons'
        }));
      }

      // Notes
      if (results[7].status === 'fulfilled' && results[7].value.data) {
        newCounts.notes = results[7].value.data.length;
        results[7].value.data.forEach(item => processed.push({
          type: 'notes',
          title: `New note: ${item.title}`,
          subtitle: `Class: ${item.class} - Subject: ${item.subject}`,
          path: '/notes',
          id: item.id,
          icon: 'notes'
        }));
      }

      // Assignments
      if (results[8].status === 'fulfilled' && results[8].value.data) {
        newCounts.assignments = results[8].value.data.length;
        results[8].value.data.forEach(item => processed.push({
          type: 'assignments',
          title: `New assignment: ${item.class} ${item.subject || ''}`,
          subtitle: `Type: ${item.assignment_type}`,
          path: '/assignments',
          id: item.id,
          icon: 'assignments'
        }));
      }

      // Submissions
      if (results[9].status === 'fulfilled' && results[9].value.data) {
        newCounts.submissions = results[9].value.data.length;
        results[9].value.data.forEach(item => processed.push({
          type: 'submissions',
          title: `Submission pending: ${item.student_name}`,
          subtitle: `Assignment: ${item.assignment_id}`,
          path: '/assignment_submissions',
          id: item.id,
          icon: 'submissions'
        }));
      }

      setNotifications(processed);
      setCounts(newCounts);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Refresh every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const totalCount = Object.values(counts).reduce((sum, val) => sum + val, 0);

  const getIcon = (type) => {
    const icons = {
      enquiries: RiCalendarCheckLine,
      messages: RiMessage2Line,
      attendance: RiCalendarCheckLine,
      payments: RiMoneyDollarCircleLine,
      cbt: RiComputerLine,
      results: RiBarChart2Line,
      lessons: RiDraftLine,
      notes: RiBookOpenLine,
      assignments: RiFileTextLine,
      submissions: RiArchiveStackLine
    };
    return icons[type] || RiBellLine;
  };

  const handleNavigation = (path) => {
    if (typeof window !== 'undefined') {
      window.location.href = path;
    }
  };

  return (
    <div className="notification-container" style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="notification-btn"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: '8px',
          position: 'relative',
          color: '#333', // Explicit color instead of CSS variable
        }}
      >
        <RiBellLine style={{ fontSize: '1.6rem', color: '#333' }} />
        {totalCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-2px',
              right: '-2px',
              background: 'var(--primary-color)',
              color: 'white',
              borderRadius: '50%',
              width: '20px',
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.75rem',
              fontWeight: 'bold'
            }}
          >
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="notification-dropdown"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            background: 'var(--card-bg)',
            border: '1px solid var(--card-border)',
            borderRadius: '12px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            width: '320px',
            maxHeight: '400px',
            overflowY: 'auto',
            zIndex: 1000,
            animation: 'fadeIn 0.2s ease'
          }}
        >
          <div style={{ padding: '16px', borderBottom: '1px solid var(--card-border)' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '600' }}>Notifications</h4>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {totalCount} new items across all sections
            </p>
          </div>

          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              <div className="spinner" style={{ margin: '0 auto 12px', width: '24px', height: '24px', border: '3px solid #f3f3f3', borderTop: '3px solid var(--primary-color)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              <p>Loading...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              <p>No new notifications</p>
            </div>
          ) : (
            <div>
              {notifications.map((item, index) => (
                <div
                  key={index}
                  onClick={() => {
                    handleNavigation(item.path);
                    setIsOpen(false);
                  }}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--card-border)',
                    cursor: 'pointer',
                    transition: 'background 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      background: 'var(--primary-light)',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary-color)'
                    }}
                  >
                    {React.createElement(getIcon(item.type), { style: { fontSize: '1.2rem' } })}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '4px' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.subtitle}
                    </div>
                  </div>
                  <RiArrowRightLine style={{ fontSize: '1.2rem', color: 'var(--text-tertiary)' }} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;