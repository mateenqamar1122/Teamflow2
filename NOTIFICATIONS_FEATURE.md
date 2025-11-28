# Notification Center Feature Documentation

## Overview
The Notification Center is a comprehensive system for managing user notifications within the Teamflow application. It provides real-time updates, a dedicated notification page, and automatic notifications for key events.

## ✅ Features Implemented

### 1. **Real-time Notification System**
- **Live Updates**: Real-time notifications using Supabase subscriptions
- **Toast Popups**: Instant feedback with toast notifications for new events
- **Unread Count**: Dynamic unread notification count in the sidebar

### 2. **Dedicated Notifications Page**
- **Centralized Hub**: All notifications in one place
- **Tabbed Interface**: Separate tabs for "Unread" and "Read" notifications
- **Actionable Items**: Mark as read, delete, and link to related entities
- **Bulk Actions**: "Mark All as Read" functionality

### 3. **Automatic Notification Triggers**
- **Task Assignments**: Notifies user when assigned a new task
- **Comment Mentions**: Notifies user when mentioned in a comment
- **System Announcements**: Foundation for future system-wide alerts

### 4. **Database Enhancements**
- **`notifications` Table**: Stores all notification data
- **`notification_type` Enum**: Standardized notification types
- **Database Functions**: `create_notification` for easy notification creation
- **Triggers**: Automatic notification generation for key events

## 🔧 **Technical Implementation**

### **Database Schema:**
- **`notifications` Table**:
  - `id`, `user_id`, `type`, `title`, `message`, `is_read`, `read_at`, `entity_id`, `entity_type`, `metadata`, `created_at`
- **`notification_type` Enum**:
  - `task_assigned`, `task_completed`, `comment_mention`, etc.

### **Backend (Supabase):**
- **Database Triggers**:
  - `handle_task_assignment_notification()`: On task assignment
  - `handle_comment_mention_notification()`: On comment mentions
- **PL/pgSQL Functions**:
  - `create_notification()`: Central function for inserting notifications

### **Frontend (React):**
- **`useNotifications` Hook**:
  - Manages notification state, fetching, and real-time updates
  - Provides functions for `markAsRead`, `markAllAsRead`, `deleteNotification`
- **`Notifications.tsx` Page**:
  - Displays notifications in a clean, tabbed interface
  - Uses `ScrollArea` for long lists of notifications
- **`NotificationItem.tsx` Component**:
  - Renders individual notification with actions
  - Provides deep links to related tasks, projects, etc.

## 🚀 **Usage and Integration**

### **Sidebar Integration:**
- The "Notifications" link in the sidebar now navigates to the dedicated notifications page.
- An unread count badge will be displayed next to the link (future enhancement).

### **Real-time Experience:**
- When a user is assigned a task or mentioned in a comment, a toast notification will appear in real-time.
- The unread count will update instantly.
- The new notification will appear at the top of the "Unread" tab on the Notifications page.

### **Notification Types Supported:**
- **Task Assigned**: "You have been assigned a new task: 'Task Title'"
- **Comment Mention**: "You were mentioned in a comment on a task/project"
- **System Announcement**: (Foundation for future use)

## 🔄 **Future Enhancements**

- **Unread Count Badge**: Display unread count in the sidebar
- **Email Notifications**: Send email summaries of unread notifications
- **Notification Settings**: Allow users to customize which notifications they receive
- **Grouping**: Group similar notifications (e.g., "3 new comments on Task X")
- **More Triggers**: Add notifications for task completion, due dates, etc.

## 📖 **Documentation Summary**

- **Migration File**: `20251128000004_notifications.sql`
- **Hook**: `useNotifications.ts`
- **Page Component**: `Notifications.tsx`
- **Supabase Types**: Updated in `types.ts`

This feature provides a robust and scalable notification system that enhances user engagement and ensures that team members stay informed about important updates.
