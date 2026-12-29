# AI Natural-Language Data Explorer 2.0

An AI-powered full-stack analytics platform that transforms uploaded datasets into meaningful insights using natural-language questions.

Users can upload CSV and Excel files, explore data, generate statistical analysis, visualize trends, and export professional reports.

## Key Features

- **OTP Authentication:** Email verification during registration and OTP-based password recovery.
- **Dataset Management:** Upload, view, and manage CSV, XLS, and XLSX datasets.
- **AI Data Analyst:** Ask questions in plain English and receive data-driven answers.
- **Deterministic Analytics:** Python Pandas and NumPy power statistical calculations and data processing.
- **AI Provider Failover:** Google Gemini as the primary provider with Groq backup.
- **Interactive Visualizations:** Charts powered by Recharts.
- **Reports & Exports:** Download PDF reports, Markdown reports, original CSV, cleaned CSV, and cleaned Excel files.
- **Persistent Storage:** MongoDB Atlas database integration.
- **Analysis History:** Access previous analyses and saved reports.

## Technology Stack

### Frontend
- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- Recharts

### Backend
- Node.js
- Express.js
- TypeScript
- MongoDB with Mongoose
- PDFKit
- ExcelJS
- Nodemailer

### AI & Analytics
- Google Gemini
- Groq
- Python FastAPI
- Pandas
- NumPy
- OpenPyXL

## Architecture

The application consists of three main services:

1. **Frontend:** React application responsible for the user interface and interactive visualizations.
2. **Backend API:** Express application responsible for authentication, database operations, AI orchestration, dataset management, and report generation.
3. **Python Analytics Service:** FastAPI microservice responsible for deterministic data processing, statistical calculations, correlations, trends, and outlier detection.

MongoDB Atlas provides persistent database storage.

## Local Development

### Prerequisites

- Node.js
- npm
- Python 3.12
- MongoDB Atlas account

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd AI-Natural-Language-Data-Explorer-2.0
```

### 2. Install Node dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file using `.env.example` as a template.

Configure the required credentials and service URLs. Never commit `.env` or expose API keys.

### 4. Set up Python analytics

Create and activate a Python virtual environment, then install dependencies:

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r python_service/requirements.txt
```

Start the Python service from the project root:

```bash
uvicorn main:app --app-dir python_service --host 127.0.0.1 --port 8001 --reload
```

Configure `PYTHON_SERVICE_URL=http://127.0.0.1:8001` in `.env`.

### 5. Start the application

In another terminal:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Python service health check:

```text
http://127.0.0.1:8001/health
```

## Deployment Architecture

The planned production deployment uses two Vercel projects connected to the same GitHub repository.

### Project 1: Frontend + Express Backend

- React/Vite frontend.
- Express API deployed through Vercel Functions.
- Configured using the project's `vercel.json`.

### Project 2: Python Analytics Service

- FastAPI application.
- Python runtime deployment.
- Independent service URL.

### Database

MongoDB Atlas provides persistent cloud storage.

### Production Environment Variables

Configure the required variables in the appropriate Vercel project settings:

- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `MONGODB_URI`
- `JWT_SECRET`
- `PYTHON_SERVICE_URL`
- `PYTHON_SERVICE_SECRET`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`

Use `RESEND_API_KEY` only if choosing Resend as the email provider.

The Python service and Node backend must use the same non-empty `PYTHON_SERVICE_SECRET`.

Set production URLs and other required configuration separately for each project.

## Security

- Environment secrets remain server-side.
- Passwords are securely hashed.
- Authentication uses signed tokens.
- OTP verification and password recovery use expiring tokens.
- Dataset access is protected by ownership checks.
- API requests include appropriate authentication and rate limiting.

## Build and Quality Checks

Run TypeScript checks:

```bash
npm run lint
```

Build the application:

```bash
npm run build
```

Start the production Express server locally:

```bash
npm start
```

## License

All rights reserved unless a license is added to this repository.