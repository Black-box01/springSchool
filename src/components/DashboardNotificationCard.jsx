import React, { useState, useEffect } from "react";
import {
  RiBellLine,
  RiCalendarCheckLine,
  RiMoneyDollarCircleLine,
  RiComputerLine,
  RiBarChart2Line,
  RiDraftLine,
  RiBookOpenLine,
  RiArchiveStackLine,
  RiCloseLine
} from "react-icons/ri";
import { supabase } from "../supabaseClient";

/**
 * DashboardNotificationCard - A unique notification card for the dashboard page.
 * Shows notification count, bell icon, and list of notifications.
 * Clicking a notification navigates to the section and removes it from the list.
 */
const DashboardNotificationCard = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [counts, setCounts] = useState({
    enquiries: 0,
    attendance: 0,
    payments: 0,
    cbt: 0,
    results: 0,
    lessons: 0,
    notes: 0,
    submissions: 0
  });

  // Fetch all notification sources
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const results = await Promise.allSettled([
        // Enquiries & Admissions
        supabase.from('spring_enquiries').select('id, name, email, phone, message, created_at').in('status', ['new', 'in_progress']).limit(20),
        // Attendance
        supabase.from('spring_staff_attendance').select('id, staff_name, date, created_at').order('created_at', { ascending: false }).limit(20),
        // Payments (using spring_paymentsinfo)
        supabase.from('spring_paymentsinfo').select('id, student_name, amount, status, created_at').eq('status', 'pending').limit(20),
        // CBT Questions (using spring_cbt_completion and spring_cbt_essay)
        supabase.from('spring_cbt_completion').select('id, subject, class, purpose, created_at').limit(20),
        supabase.from('spring_cbt_essay').select('id, subject, class, purpose, created_at').limit(20),
        // Results
        supabase.from('spring_result_history').select('id, student_name, class, subject, score, created_at').order('created_at', { ascending: false }).limit(20),
        // Lesson Plans
        supabase.from('spring_lesson_plans').select('id, class, subject, week, created_at').order('created_at', { ascending: false }).limit(20),
        // Notes
        supabase.from('spring_notes').select('id, class, subject, title, created_at').order('created_at', { ascending: false }).limit(20),
        // Assignment Submissions
        supabase.from('spring_assignment_submissions').select('id, assignment_id, student_name, status, created_at').eq('status', 'submitted').limit(20)
      ]);

      const processed = [];
      const newCounts = {
        enquiries: 0,
        attendance: 0,
        payments: 0,
        cbt: 0,
        results: 0,
        lessons: 0,
        notes: 0,
        submissions: 0
      };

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

      // Attendance
      if (results[1].status === 'fulfilled' && results[1].value.data) {
        newCounts.attendance = results[1].value.data.length;
        results[1].value.data.forEach(item => processed.push({
          type: 'attendance',
          title: `${item.staff_name} checked in`,
          subtitle: `Class: ${item.class || 'N/A'} - ${new Date(item.created_at).toLocaleDateString()}`,
          path: '/attendance',
          id: item.id,
          icon: 'attendance'
        }));
      }

      // Payments
      if (results[2].status === 'fulfilled' && results[2].value.data) {
        newCounts.payments = results[2].value.data.length;
        results[2].value.data.forEach(item => processed.push({
          type: 'payments',
          title: `Payment pending: ${item.student_name}`,
          subtitle: `Amount: $${item.amount} - ${item.status}`,
          path: '/payments',
          id: item.id,
          icon: 'payments'
        }));
      }

      // CBT Completion
      if (results[3].status === 'fulfilled' && results[3].value.data) {
        newCounts.cbt += results[3].value.data.length;
        results[3].value.data.forEach(item => processed.push({
          type: 'cbt',
          title: `New CBT set: ${item.subject} (${item.class})`,
          subtitle: `Purpose: ${item.purpose}`,
          path: '/CBTQuestions',
          id: item.id,
          icon: 'cbt'
        }));
      }

      // CBT Essay
      if (results[4].status === 'fulfilled' && results[4].value.data) {
        newCounts.cbt += results[4].value.data.length;
        results[4].value.data.forEach(item => processed.push({
          type: 'cbt',
          title: `New Essay CBT: ${item.subject} (${item.class})`,
          subtitle: `Purpose: ${item.purpose}`,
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

      // Submissions (index 8 now, was 9)
      if (results[8].status === 'fulfilled' && results[8].value.data) {
        newCounts.submissions = results[8].value.data.length;
        results[8].value.data.forEach(item => processed.push({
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

  const getIcon = (type) => {
    const icons = {
      enquiries: RiCalendarCheckLine,
      attendance: RiCalendarCheckLine,
      payments: RiMoneyDollarCircleLine,
      cbt: RiComputerLine,
      results: RiBarChart2Line,
      lessons: RiDraftLine,
      notes: RiBookOpenLine,
      submissions: RiArchiveStackLine
    };
    return icons[type] || RiBellLine;
  };

  // Update database when dismissing a notification
  const updateNotificationInDb = async (type, id) => {
    try {
      switch (type) {
                case 'enquiries':
          await supabase.from('spring_enquiries').update({ status: 'resolved' }).eq('id', id);
          break;
        case 'payments':
          await supabase.from('spring_paymentsinfo').update({ status: 'viewed' }).eq('id', id);
          break;
        case 'cbt':
          // CBT sets don't have a viewed status, but we could add a viewed field or skip
          // For now, we'll skip DB update for CBT as it's informational
          break;
                case 'submissions':
          await supabase.from('spring_assignment_submissions').update({ status: 'reviewed' }).eq('id', id);
          break;
        // attendance, results, lessons, notes - informational, no status to update
        default:
          break;
      }
    } catch (error) {
      console.error('Error updating notification in database:', error);
    }
  };

  const handleNotificationClick = (path, index, item) => {
    // Update database first
    if (item && item.id && item.type) {
      updateNotificationInDb(item.type, item.id);
    }
    // Remove the notification from local state
    setNotifications(prev => prev.filter((_, i) => i !== index));
    // Navigate to the relevant page
    if (typeof window !== 'undefined') {
      window.location.href = path;
    }
  };

  const totalCount = Object.values(counts).reduce((sum, val) => sum + val, 0);

  // Return null if there are no notifications
  if (totalCount === 0 && !loading) {
    return null;
  }

  return (
    <div className="dashboard-notification-card" style={styles.card}>
      <div style={styles.header}>
        <div style={styles.iconWrapper}>
          <RiBellLine style={styles.bellIcon} />
          {totalCount > 0 && (
            <span style={styles.countBadge}>
              {totalCount > 99 ? '99+' : totalCount}
            </span>
          )}
        </div>
        <div style={styles.titleSection}>
          <div style={styles.title}>Notifications</div>
          <div style={styles.subtitle}>
            {totalCount > 0 ? `${totalCount} new item${totalCount !== 1 ? 's' : ''}` : 'All caught up'}
          </div>
        </div>
      </div>

      {loading ? (
        <div style={styles.loading}>
          <div style={styles.spinner} />
          <p>Loading...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div style={styles.empty}>
          <RiBellLine style={styles.emptyIcon} />
          <p>No new notifications</p>
        </div>
      ) : (
        <div style={styles.inlineList}>
          {notifications.map((item, index) => (
            <div
              key={index}
              onClick={() => handleNotificationClick(item.path, index, item)}
              style={styles.inlineItem}
            >
              <div style={{
                ...styles.itemIcon,
                background: 'rgba(255, 255, 255, 0.15)',
                color: 'white'
              }}>
                {React.createElement(getIcon(item.type), { style: { fontSize: '1rem' } })}
              </div>
              <div style={styles.itemContent}>
                <div style={styles.inlineItemTitle}>{item.title}</div>
                <div style={styles.inlineItemSubtitle}>{item.subtitle}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleNotificationClick(item.path, index, item);
                }}
                style={styles.dismissButton}
                aria-label="Dismiss notification"
              >
                <RiCloseLine style={{ fontSize: '1rem' }} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const styles = {
  card: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderRadius: '16px',
    padding: '20px',
    color: 'white',
    position: 'relative',
    boxShadow: '0 8px 32px rgba(102, 126, 234, 0.3)',
    border: 'none',
    minHeight: '140px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    transition: 'transform 0.2s, box-shadow 0.2s',
    zIndex: 10,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '16px',
  },
  iconWrapper: {
    position: 'relative',
    width: '56px',
    height: '56px',
    borderRadius: '14px',
    background: 'rgba(255, 255, 255, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bellIcon: {
    fontSize: '1.8rem',
    color: 'white',
  },
  countBadge: {
    position: 'absolute',
    top: '-6px',
    right: '-6px',
    background: '#e74a3b',
    color: 'white',
    borderRadius: '50%',
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.7rem',
    fontWeight: '700',
    border: '2px solid white',
    boxShadow: '0 2px 8px rgba(231, 74, 59, 0.4)',
    animation: 'pulse 2s infinite',
  },
  titleSection: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  title: {
    fontSize: '1.1rem',
    fontWeight: '700',
    marginBottom: '4px',
    color: 'white',
  },
  subtitle: {
    fontSize: '0.85rem',
    opacity: 0.9,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  inlineList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginTop: '12px',
    maxHeight: '300px',
    overflowY: 'auto',
    paddingRight: '4px',
  },
  inlineItem: {
    background: 'rgba(255, 255, 255, 0.1)',
    padding: '10px 12px',
    borderRadius: '8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    transition: 'background 0.15s',
  },
  itemIcon: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  itemContent: {
    flex: 1,
    minWidth: 0,
  },
  inlineItemTitle: {
    color: 'white',
    fontWeight: '600',
    fontSize: '0.85rem',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    marginBottom: '2px',
  },
  inlineItemSubtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: '0.75rem',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  dismissButton: {
    background: 'rgba(255, 255, 255, 0.2)',
    border: 'none',
    borderRadius: '6px',
    padding: '4px 8px',
    color: 'white',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
    transition: 'opacity 0.15s, background 0.15s',
    flexShrink: 0,
  },
  loading: {
    padding: '40px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  spinner: {
    margin: '0 auto 12px',
    width: '24px',
    height: '24px',
    border: '3px solid rgba(255, 255, 255, 0.2)',
    borderTop: '3px solid white',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  empty: {
    padding: '40px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.8)',
  },
  emptyIcon: {
    fontSize: '2.5rem',
    marginBottom: '12px',
    opacity: 0.4,
  },
};

export default DashboardNotificationCard;