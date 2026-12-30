# Job Portal (MERN Stack)

A full-stack MERN job portal featuring JWT authentication, a recruiter dashboard, and password reset functionality. Built with a React + Vite frontend and a Node.js + Express + MongoDB backend, deployed on Vercel and Render.

## Live Demo

- **Frontend (Vercel):** https://job-portal-taupe-six.vercel.app
- **Backend API (Render):** https://job-portal-4ynw.onrender.com

> **Note:** The backend runs on Render's free tier, so the first request after inactivity may take 50 seconds or more to wake up.

## Features

- Job browsing and application interface
- User authentication with JSON Web Tokens (JWT)
- Recruiter dashboard for managing job listings
- Password reset workflow *(requires email/SMTP configuration in production)*
- Separate client and server deployment with CORS configured via environment variables

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Atlas)
- **Authentication:** JWT (`JWT_SECRET`)
- **Deployment:** Vercel (Frontend), Render (Backend)

## Project Structure

```text
Job-Portal/
├── client/               # React + Vite frontend
├── server/               # Node.js + Express backend (entry: server.js)
├── package.json
├── package-lock.json
├── tailwind.config.js
└── .gitignore
```

## Environment Variables

Create `.env` files inside `server/` and `client/` for local development (do not commit `.env` files to GitHub).

### Backend (`server/.env`)

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

### Frontend (`client/.env`)

```env
VITE_API_URL=http://localhost:5000
```

In production:
- **Render** uses `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, and `CLIENT_URL=https://job-portal-taupe-six.vercel.app`.
- **Vercel** uses `VITE_API_URL=https://job-portal-4ynw.onrender.com`.

## Run Locally

1. **Clone the repository**

   ```bash
   git clone [https://github.com/gaurav26-pixel/Job-Portal.git](https://github.com/gaurav26-pixel/Job-Portal.git)
   cd Job-Portal
   ```

2. **Start the backend server**

   ```bash
   cd server
   npm install
   node server.js
   ```

3. **Start the frontend (in a new terminal)**

   ```bash
   cd client
   npm install
   npm run dev
   ```

## Author

- **Gaurav Agarwal** — [GitHub](https://github.com/gaurav26-pixel)
