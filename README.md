# FoodBridge – Smart Food Rescue and Donation Management System

> **Save Food. Share Hope. Feed Lives.**

FoodBridge is a full-stack surplus food rescue and donation management platform connecting hotels, restaurants, hostels, colleges, banquet halls, and individual donors with verified NGOs, volunteers, and administrators to track every donation from publication to final meal distribution.

---

## Core Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, React Router v7, Lucide React, Recharts, and OpenStreetMap (Leaflet + OSRM turn-by-turn routing links).
- **Backend & Persistence**: Firebase Authentication (Email/Password + Google OAuth 2.0) and Cloud Firestore (`firebase-applet-config.json`), protected by strict multi-role Firestore Security Rules (`firestore.rules`) with isolated PII subcollections (`users/{uid}/private/profile` and `donations/{id}/pickupDetails/contact`).
- **Role-Based Access Control (5 Roles)**:
  1. **Administrator** (`ADMIN`) — Platform oversight, NGO approval/rejection, user suspension, complaint resolution, live analytics & CSV export, audit logs, and one-click sample demonstration dataset management.
  2. **Hotel / Restaurant / Hostel Donor** (`ORG_DONOR`) — Publish 19-field FSSAI food safety donations, manage incoming full/partial NGO requests, approve pickups with 6-character verification codes, and track handover history.
  3. **Individual Food Donor** (`INDIVIDUAL_DONOR`) — Dedicated streamlined workflow for publishing home/event surplus food, packed meals, and groceries.
  4. **NGO / Food Recovery Organization** (`NGO`) — Admin-verified accounts that browse live donations, submit full or partial quantity requests (protected by atomic transactions against overbooking and duplicate active claims), assign volunteers and vehicles, and log partial or complete community food distributions with beneficiary counts.
  5. **Volunteer** (`VOLUNTEER`) — View assigned pickups, inspect interactive maps and turn-by-turn directions, verify 6-character donor pickup codes, update live transit milestones (`READY_FOR_PICKUP` → `PICKED_UP` → `IN_TRANSIT` → `DELIVERED_TO_NGO` → `COMPLETED`), and record proof notes.

---

## Setup & Authentication Notes

1. **Google Sign-In**: Ready out of the box using Firebase Authentication popup sign-in. First-time Google users are routed to `/onboarding` to choose their role and complete their profile.
2. **Email & Password Authentication**: Fully wired in the application (Sign Up, Email Verification gate, Login, Remember Me persistence, and Forgot Password reset emails). Ensure **Email/Password** is enabled under **Firebase Console → Authentication → Sign-in method** for your provisioned project (`graphite-duality-clhpf`) if you wish to register with email and password in addition to Google Sign-In.
3. **Administrator Bootstrap & Demonstration Data**:
   - The primary administrator account is bootstrapped automatically upon verified sign-in.
   - All live statistics on the public home page and dashboards are computed directly from Firestore records.
   - From the **Admin Dashboard → Data & Audit** tab, an administrator can load the clearly labeled **Demonstration Sample Dataset** (5 hotels/restaurants, 3 hostels/colleges, 5 individual donors, 5 verified NGOs, 5 volunteers, and 15 active/completed food donations across multiple Indian cities) marked with `isSampleData: true` and guarded against duplicate seeding via `appMeta/seedSentinel`.

---

## Security & Data Protection Highlights

- **Strict PII Separation**: Public user directory profiles and public food donation listings contain zero personal phone numbers, email addresses, or private street addresses. Sensitive user fields live in `users/{uid}/private/profile` (owner/admin only), and exact pickup contact details live in `donations/{id}/pickupDetails/contact` (donor, verified active NGO/volunteer, and admin only).
- **Atomic Anti-Overbooking Transactions**: Partial and full NGO requests and donor approvals execute inside Firestore transactions to prevent duplicate active claims and over-allocation of remaining quantities.
- **Role & Status Enforcement**: Users cannot self-assign `ADMIN` privileges, bypass NGO `PENDING_APPROVAL` review, or mutate terminal donation/request/collection states. All rules are validated with `@firebase/eslint-plugin-security-rules`.
