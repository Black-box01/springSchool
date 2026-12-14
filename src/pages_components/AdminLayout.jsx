import React, { useState, useEffect } from "react";
import SideNav from "../components/SideNav";
import BottomNav from "../components/BottomNav";
import { supabase } from "../supabaseClient";
import UnauthorizedModal from "../components/UnauthorizedModal";
import {
  fetchAuthRoles,
  isAdmin as isAdminRole,
  isDev as isDevRole,
  isTeacher as isTeacherRole,
} from "../utils/authUtils";

const SIDEBAR_WIDTH_EXPANDED = 252; // keep in sync with SideNav.jsx
const SIDEBAR_WIDTH_COLLAPSED = 76; // keep in sync with SideNav.jsx

const AdminLayout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState(null);
  const [userAuth, setUserAuth] = useState([]);
  const [teacherAuth, setTeacherAuth] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isTeacherUser, setIsTeacherUser] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  // Detect mobile device (simple approach)
  const isMobile = window.innerWidth <= 768;

  useEffect(() => {
    const checkAuthorization = async () => {
      try {
        // Get current user
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (!currentUser) {
          setIsAuthorized(false);
          setLoading(false);
          return;
        }
        
        setUser(currentUser);

        // The canonical login email is what Supabase Auth stores on the user.
        // user_metadata.email is only a convenience copy and older accounts
        // (including admins provisioned before this fix) may not have it, so
        // never rely on metadata alone.
        const email = String(currentUser.email || currentUser.user_metadata?.email || "").trim().toLowerCase();

        // Read every role list through the shared helpers so admin, developer,
        // teacher and suspended-account rules match the login page exactly.
        const roles = await fetchAuthRoles(supabase);
        const disabled = roles.disabledEmails || [];

        const isAdminUserRole = isAdminRole(email, roles.adminEmails, disabled);
        const isDeveloper = isDevRole(email, roles.devEmails, disabled);
        const isTeacher = isTeacherRole(email, roles.teacherEmails, disabled);
        const isAdminAccount = isAdminUserRole || isDeveloper;

        setUserAuth((roles.adminEmails || []).map((e) => ({ email: e })));
        setTeacherAuth((roles.teacherEmails || []).map((e) => ({ email: e })));

        setIsTeacherUser(isTeacher);
        setIsAdminUser(isAdminAccount);

        // Admins, developers and teachers can enter the dashboard; suspended
        // accounts resolve to no role and land on the unauthorized modal.
        setIsAuthorized(isAdminAccount || isTeacher);
      } catch (error) {
        console.error('Error checking authorization:', error);
        setIsAuthorized(false);
      } finally {
        setLoading(false);
      }
    };
    
    checkAuthorization();
  }, []);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '1.2rem',
        flexDirection: 'column'
      }}>
        <div className="spinner-border" role="status" style={{ width: '3rem', height: '3rem', marginBottom: '1rem' }}>
          <span className="visually-hidden">Loading...</span>
        </div>
        <div>Verifying credentials...</div>
      </div>
    );
  }

  // If user is not authorized (not a teacher and not in userauth), show the unauthorized modal
  if (!isAuthorized) {
    return <UnauthorizedModal />;
  }

  return (
    <>
      <div style={{ display: "flex", minHeight: "100vh" }}>
        {!isMobile && (
          <aside
            style={{
              width: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED,
              transition: "width 0.2s",
            }}
          >
            <SideNav collapsed={collapsed} setCollapsed={setCollapsed} />
          </aside>
        )}
        <main
          style={{
            flex: 1,
            padding: 24,
            transition: "margin-left 0.2s",
            minHeight: "100vh",
            marginBottom: isMobile ? 70 : 0, // space for bottom nav,
          }}
        >
          {children}
        </main>
        {isMobile && <BottomNav isTeacher={isTeacherUser} isAdmin={isAdminUser} />}
      </div>
    </>
  );
};

export default AdminLayout;