# Campus Nexus — Alumni & Student Networking Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-campus--nexus--ten.vercel.app-141413?style=flat-square&logo=vercel&logoColor=white)](https://campus-nexus-ten.vercel.app)
[![Stack](https://img.shields.io/badge/Stack-MERN_%7C_Socket.io_%7C_JWT-D94826?style=flat-square)](https://github.com/ijharul/Campus-Nexus)

A full-stack institutional platform connecting **Students**, **Alumni**, **College Admins**, and **Super Admins** for mentorship, job/internship referrals, real-time messaging, events, and donation campaigns.

**Live Application:** [campus-nexus-ten.vercel.app](https://campus-nexus-ten.vercel.app)

---

## Core Capabilities

- **Student Portal:** Discover and connect with alumni, send mentorship and referral requests, use resume analysis & career roadmap tools, and chat in real time.
- **Alumni Portal:** Accept or manage mentorship and referral requests, message students directly, and contribute to college donation campaigns.
- **College Admin:** Manage student and alumni accounts, publish donation campaigns, monitor activity reports, and highlight top contributors.
- **Super Admin:** Manage institutions, assign college administrators, monitor platform-wide users, and track analytics.
- **Real-Time Communication:** 1-to-1 messaging (Student ↔ Alumni), group discussions, and live online status powered by `Socket.io`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React.js (Vite), Tailwind CSS |
| **Backend** | Node.js, Express.js, REST APIs |
| **Database** | MongoDB (Mongoose) |
| **Auth & Real-Time** | JWT, Role-Based Access Control (RBAC), Socket.io |
| **Integrations** | OpenAI API, Razorpay |
| **Hosting** | Vercel (Frontend), Render (Backend) |

---

## Project Structure

```text
Campus-Nexus/
├── client/   # React + Vite frontend
└── server/   # Node.js + Express REST & Socket.io backend
```

---

## Local Setup

```bash
git clone https://github.com/ijharul/Campus-Nexus.git
cd Campus-Nexus

# 1. Install backend dependencies
cd server && npm install

# 2. Install frontend dependencies
cd ../client && npm install
```

Create `server/.env` and `client/.env` from the provided templates:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Run tests, lint, build, or start both services locally:

```bash
# Run automated backend integration & security test suite (all 4 roles)
cd server && npm test

# Terminal 1 — Backend (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Frontend (http://localhost:3000)
cd client && npm run dev
```

---

## Screenshots

### Authentication
<img width="1919" height="986" alt="Campus Nexus Login" src="https://github.com/user-attachments/assets/1a70bac6-824c-4fe4-acbe-80e626abe581" />
<img width="1919" height="984" alt="Campus Nexus Signup" src="https://github.com/user-attachments/assets/5a67ee41-26a6-4d8a-a30b-f5c3a58a5a60" />

<details>
<summary><strong>Student Dashboard (10 Screenshots)</strong></summary>
<br />
<img width="1915" height="986" alt="Student Dashboard 1" src="https://github.com/user-attachments/assets/ef804ae8-5fc0-4ab7-a5d8-36ebf8a07fb2" />
<img width="1919" height="991" alt="Student Dashboard 2" src="https://github.com/user-attachments/assets/c8272154-aa25-4d50-a500-5b7b3ce527ac" />
<img width="1919" height="970" alt="Student Dashboard 3" src="https://github.com/user-attachments/assets/ff19fa0e-38ac-419b-9921-ce0c6ef0cbed" />
<img width="1918" height="990" alt="Student Dashboard 4" src="https://github.com/user-attachments/assets/c1c4170a-dcac-47e6-8db4-c38b2d29cd63" />
<img width="1919" height="983" alt="Student Dashboard 5" src="https://github.com/user-attachments/assets/c696c7a3-3a4c-4e18-a785-603730514bb5" />
<img width="1919" height="984" alt="Student Dashboard 6" src="https://github.com/user-attachments/assets/430fe61a-c543-47f0-afc1-4bddcc9b105e" />
<img width="1919" height="979" alt="Student Dashboard 7" src="https://github.com/user-attachments/assets/59547fe2-ae3d-4698-bd6d-52bb6c7ac7ad" />
<img width="1915" height="987" alt="Student Dashboard 8" src="https://github.com/user-attachments/assets/8d7ccefb-495a-41f1-bd14-039546fd845a" />
<img width="1919" height="983" alt="Student Dashboard 9" src="https://github.com/user-attachments/assets/b5a37df6-be02-4f62-be1d-f67dd563b2b9" />
<img width="1919" height="985" alt="Student Dashboard 10" src="https://github.com/user-attachments/assets/27daed84-0783-4e17-ad5f-49c0fdefac82" />
</details>

<details>
<summary><strong>Alumni Dashboard (2 Screenshots)</strong></summary>
<br />
<img width="1919" height="991" alt="Alumni Dashboard 1" src="https://github.com/user-attachments/assets/bc2ff232-dff0-419e-a9f5-cec6e1d6ba51" />
<img width="1919" height="982" alt="Alumni Dashboard 2" src="https://github.com/user-attachments/assets/f1524000-1734-4e8d-9824-31e21ebf805a" />
</details>

<details>
<summary><strong>College Admin Dashboard (3 Screenshots)</strong></summary>
<br />
<img width="1917" height="987" alt="College Admin 1" src="https://github.com/user-attachments/assets/9b9e5782-db9e-49f5-b3b2-faf9406a5ac5" />
<img width="1919" height="991" alt="College Admin 2" src="https://github.com/user-attachments/assets/4cbb90bb-ba4a-465a-a514-0381013b9a13" />
<img width="1919" height="983" alt="College Admin 3" src="https://github.com/user-attachments/assets/7ee38d15-d984-482e-b05c-984fe605463c" />
</details>

<details>
<summary><strong>Super Admin Dashboard (4 Screenshots)</strong></summary>
<br />
<img width="1919" height="983" alt="Super Admin 1" src="https://github.com/user-attachments/assets/564389ee-c3b0-4713-b03e-d96ce9b5768a" />
<img width="1919" height="980" alt="Super Admin 2" src="https://github.com/user-attachments/assets/2cea0c7b-ab3e-44ee-9274-a7096496d041" />
<img width="1918" height="983" alt="Super Admin 3" src="https://github.com/user-attachments/assets/9eedaa2e-382b-4e53-aae8-b596d7cf1c1f" />
<img width="1918" height="989" alt="Super Admin 4" src="https://github.com/user-attachments/assets/dbc74aa2-fe80-4131-b0fd-d786e4980c51" />
</details>

---

## Author

**Ijharul Haque** — [Portfolio](https://ijharul-haque.vercel.app) · [GitHub](https://github.com/ijharul) · [LinkedIn](https://www.linkedin.com/in/ijharul-haque-896394300/)
