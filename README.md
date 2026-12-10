# QueueLess – Real-Time Digital Queue Management System

A production-grade, full-stack real-time queue management platform built with React, Node.js, Express, MongoDB, and Socket.IO. QueueLess eliminates long physical queues in hospitals, banks, government offices, salons, and customer service centres by allowing customers to book digital tokens, track live queue positions, receive turn notifications, and navigate nearby service centres.

---

## 🏗️ Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Frontend (React 18 + Vite)"]
        Customer["Customer Portal\n(Live Queue, GPS Search, Booking)"]
        Provider["Service Provider Dashboard\n(Counters, Calling, Analytics)"]
        Admin["Administrator Portal\n(Verification, Approvals, Reports)"]
        Display["Public Waiting Display\n(TV / Monitor Screen)"]
    end

    subgraph Server["Backend (Node.js + Express + Socket.IO)"]
        Auth["JWT Auth & Role Guard\n(Bcrypt + Route Protection)"]
        QueueEngine["Queue Management Engine\n(Atomic Sequence & Estimator)"]
        SocketEngine["Socket.IO Gateway\n(Real-time Position & Status)"]
        EmailService["Nodemailer Notification Gateway\n(Alerts & Verifications)"]
    end

    subgraph Database["Database (MongoDB 9.0)"]
        Mongo["MongoDB Collections\nUsers, Providers, Centres, Counters, Tokens, Notifications, Feedback"]
    end

    Customer <--> Auth & SocketEngine
    Provider <--> Auth & SocketEngine
    Admin <--> Auth
    Display <--> SocketEngine
    Auth --> QueueEngine
    QueueEngine --> Mongo
    QueueEngine --> SocketEngine
    QueueEngine --> EmailService
```

---

## 📁 Project Directory Structure

```text
QueueLess/
├── backend/
│   ├── config/             # MongoDB connection configuration
│   ├── controllers/        # Route controllers (Auth, Customer, Provider, Queue, Admin, Feedback)
│   ├── middleware/         # JWT Protect, Role Authorization, Provider Approval Check, Error Handler
│   ├── models/             # Mongoose schemas (User, ServiceProvider, ServiceCentre, Service, Counter, Token, etc.)
│   ├── routes/             # Express API routes
│   ├── scripts/            # Seed scripts (seedAdmin.js, seedData.js)
│   ├── services/           # Business logic (QueueService atomic calculations, EmailService)
│   ├── sockets/            # Socket.IO connection rooms and real-time event dispatchers
│   ├── utils/              # Multer logo upload middleware
│   ├── uploads/            # Organization logos storage
│   ├── .env                # Environment variables
│   ├── package.json        # Backend dependencies & scripts
│   └── server.js           # Server bootstrap & socket binding
│
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI components (Navbar, Sidebar, Modal, StatCard, QRModal)
│   │   ├── context/        # AuthContext, SocketContext, NotificationContext
│   │   ├── layouts/        # CustomerLayout, ProviderLayout, AdminLayout, PublicLayout
│   │   ├── pages/          # Customer, Provider, Admin, Public & Auth pages
│   │   ├── routes/         # Role-based protected routes
│   │   ├── services/       # Axios API client & endpoints
│   │   ├── styles/         # Modern design system & CSS variables
│   │   ├── App.jsx         # App router configuration
│   │   └── main.jsx        # React root entry
│   ├── package.json        # Frontend dependencies & scripts
│   └── vite.config.js      # Vite build & proxy configuration
│
├── .gitignore
├── package.json            # Root convenience scripts
└── README.md
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18+)
- MongoDB running on `mongodb://127.0.0.1:27017`

### 1. Database Seeding
To seed the initial admin account, test service providers, counters, and customers:
```bash
cd backend
npm run seed:data
```

### 2. Start the Backend Server
```bash
cd backend
npm run dev
```
Backend runs on `http://localhost:5000` (API & Socket.IO).

### 3. Start the Frontend Application
```bash
cd frontend
npm run dev
```
Frontend runs on `http://localhost:3000`.

---

## 🔑 Pre-Configured Test Accounts

| Role | Email | Password | Status | Notes |
|---|---|---|---|---|
| **Master Admin** | `admin@queueless.com` | `Admin@123456` | Active | Full admin access |
| **Provider (Hospital)** | `apollo@provider.com` | `Provider@123` | Approved | Multi-counter cardiology & OPD |
| **Provider (Bank)** | `sbc@provider.com` | `Provider@123` | Approved | Cashier and KYC counters |
| **Provider (Pending)** | `citycivic@provider.com` | `Provider@123` | **Pending** | Test Admin Approval workflow |
| **Customer 1** | `john@customer.com` | `Customer@123` | Active | Active live token in queue |
| **Customer 2** | `priya@customer.com` | `Customer@123` | Active | Waiting token in line |
