import React from "react";
import NotificationDropdown from "./NotificationDropdown";

/**
 * FixedNotificationBell - Renders the notification bell at a fixed top-right position
 * on every page, independent of layout (Navbar or AdminLayout).
 *
 * Uses position: fixed with high z-index to stay visible above all content.
 */
const FixedNotificationBell = () => {
  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 2147483647, // Maximum z-index (2^31 - 1) to ensure it's always on top
        pointerEvents: 'none', // Allow clicks to pass through to dropdown
      }}
    >
      <div style={{ pointerEvents: 'auto' }}>
        <NotificationDropdown />
      </div>
    </div>
  );
};

export default FixedNotificationBell;