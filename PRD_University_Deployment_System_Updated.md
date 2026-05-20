## **Product Requirements Document (PRD) Professional University Deployment & Module Tracking System** 

## **1. Core Features** 

- Login: Secure access control utilizing Role-Based Access Control (RBAC). 

- Dashboard: Central hub displaying global analytics, KPI cards, and active platform alerts. 

- Module Tracking: Progress tracking of academic courses based on session type distributions. 

- Delay Management: Tracking, classification, and severity escalation of academic backlogs. 

- Meetings Management: Scheduling and participant coordination for university committees. 

- Meeting Reports (Comptes Rendus): Creation, structure formatting, and historical archival of official meeting minutes. 

- Alerts System: System-wide event-driven notifications for critical delays, deadlines, and meetings. 

- Data Export: Desktop utilities supporting local backups and cloud spreadsheet syncs. 

## **2.1 Login** 

## **UI Description:** 

A clean, centered desktop authentication screen containing an input field for the user identity/email, a masked password input field, and a Login action button. 

## **Feature Logic:** 

The frontend sends credentials to the Rust backend which verifies hashed credentials stored in SQLite. RBAC permissions are then applied for Admin, Coordinator, Teacher, and Viewer roles. 

## **2.2 Dashboard** 

## **UI Description:** 

A comprehensive dashboard containing KPI cards, alerts feeds, and meetings widgets. 

## **Feature Logic:** 

The dashboard dynamically displays: • Global Completion % 

- Modules At Risk 

- Active Alerts 

- Upcoming Meetings 

- Delayed Modules 

- Completed Modules 

- Average Teacher Progress 

- Critical Delays 

## **2.3 Module Tracking** 

## **UI Description:** 

A searchable module matrix with filters and expandable progression sections. 

## **Feature Logic:** 

Weighted progression formula: 

Progress = (Cours × 0.50) + (TD × 0.30) + (TP × 0.20) 

Decimal progression values are supported and saved instantly into SQLite. 

## **2.4 Delay Management** 

## **UI Description:** 

Color-coded delay badges attached to delayed modules. 

## **Feature Logic:** 

Severity levels: 

- Low: < 3 days 

- Medium: 3–7 days 

- High: > 7 days 

- Critical: > 14 days 

## **2.5 Meetings Management** 

## **UI Description:** 

A calendar scheduling interface with participant selection and agenda management. 

## **Feature Logic:** 

Admins and Coordinators manage meetings while Teachers have read-only access. Automated reminders are sent 24 hours before meetings. 

## **2.6 Meeting Reports (Comptes Rendus)** 

## **UI Description:** 

A structured form for drafting and archiving official meeting reports. 

## **Feature Logic:** 

Mandatory sections include: • Meeting information 

- Participants 

- Agenda 

- Discussed modules 

- Decisions 

- Action items 

- Deadlines 

- Notes 

## **2.7 Alerts System** 

## **UI Description:** 

A notification panel with urgency-based color coding. 

## **Feature Logic:** 

Triggers include: • Meeting reminders 

- Critical delay alerts 

- Deadline reminders 

## **2.8 Data Export** 

## **UI Description:** 

Export utilities supporting CSV generation and Google Sheets synchronization. 

## **Feature Logic:** 

SQLite data is exported through the Rust backend while preserving offline-first behavior with local caching support. 

This PRD defines a professional offline-first university deployment management platform integrating analytics, alerts, RBAC security, reporting systems, and academic progression management. 

