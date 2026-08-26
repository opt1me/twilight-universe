# Deployment Guide

This application is ready to be deployed as a full-stack Node.js application.

The easiest and lowest-cost way to deploy this (potentially for free) is using **Render.com**.

## Option 1: Render.com (Recommended for ease of use)

Render offers a free tier for Web Services which is perfect for demos.

### Steps:

1.  **Push to GitHub**: Ensure your code is pushed to a GitHub repository.
2.  **Sign up for Render**: Go to [render.com](https://render.com/) and sign up with your GitHub account.
3.  **New Web Service**: Click "New +" and select "Web Service".
4.  **Connect Repo**: Select your repository from the list.
5.  **Configure**:
    - **Name**: `ch-checker` — this is the existing live service; renaming it in Render changes the public URL and breaks any link already shared
    - **Region**: Closest to you (e.g., London, Frankfurt)
    - **Branch**: `main`
    - **Root Directory**: `.` (leave empty)
    - **Runtime**: `Node`
    - **Build Command**: `npm install && npm run build` (This installs server deps and builds the React client)
    - **Start Command**: `npm start`
    - **Instance Type**: `Free`
6.  **Environment Variables**: Scroll down to "Advanced" -> "Environment Variables" and add:
    - Key: `COMPANIES_HOUSE_API_KEY`
    - Value: `YOUR_ACTUAL_API_KEY`
7.  **Click "Create Web Service"**.

Render will now build your app and deploy it. It usually takes 2-3 minutes. Once done, you'll get a URL (e.g., `https://compendium.onrender.com`) that you can share with friends.

> **Note on Free Tier**: Render's free services "spin down" after inactivity. The first request after a while might take 30-50 seconds to load.

---

## Option 2: Vercel (Requires Code Changes)

Vercel is great but works best with "Serverless Functions". Since our `server.js` keeps a running process, it requires refactoring `server.js` into separate API routes (e.g., `/api/[route].js`).

If you PREFER Vercel (which doesn't sleep/spin down), let me know and I can refactor the backend code for you. But for a quick "show and tell" with zero code changes, Render is the way to go.
