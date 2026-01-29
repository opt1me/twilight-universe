# 🌌 Twilight Universe

A modern, high-performance interface for the **Companies House API**.

Twilight Universe goes beyond simple data lookup. It aggregates complex corporate data into a unified **Risk Dashboard**, providing instant insights into company health, officer networks, and filing history.

## ✨ Features

- **🚀 Instant Search**: Real-time company and officer search with autocomplete.
- **📊 Risk Dashboard**: At-a-glance visualization of insolvency history, outstanding charges, and filing compliance.
- **busts**: **Director Profiles**: Deep dive into director history, including other appointments and cross-linked company networks.
- **📂 Smart Filing History**:
    - **Unlimited Fetching**: Automatically fetches complete histories (pagination handling).
    - **Smart Filtering**: Client-side filtering by category (Accounts, Officers, Charges) and text search.
    - **Bulk Actions**: Select and download multiple documents as a ZIP archive.
- **⚖️ Charges Analysis**: Dedicated view for mortgage and charge history, linking charges directly to their original registration documents (PDFs).
- **⚡ Performance First**: Aggressive caching strategies to minimize API hits and ensure instant page loads.

## 🛠️ Tech Stack

- **Frontend**: React, Vite, Lucide React (Icons)
- **Backend**: Node.js, Express (API Proxy)
- **Styling**: Glassmorphism UI (Custom CSS)
- **Data**: Companies House Public Data API

## 🚀 Getting Started

### Prerequisites

- Node.js (v16+)
- A valid [Companies House API Key](https://developer.company-information.service.gov.uk/)

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/yourusername/twilight-universe.git
    cd twilight-universe
    ```

2.  **Install Dependencies** (Root, Client, Server)
    ```bash
    # Install server dependencies
    npm install

    # Install client dependencies
    cd client
    npm install
    cd ..
    ```

3.  **Environment Setup**
    Create a `.env` file in the root directory:
    ```env
    COMPANIES_HOUSE_API_KEY=your_api_key_here
    PORT=3000
    ```

4.  **Run Locally**
    You need two terminals:

    **Terminal 1 (Server)**:
    ```bash
    npm start
    ```

    **Terminal 2 (Client)**:
    ```bash
    cd client
    npm run dev
    ```

    The app will run at `http://localhost:5173`.

## 🌍 Deployment

This app is production-ready for **Render.com**.

1.  Connect your repo to Render.
2.  **Build Command**: `npm install && npm run build`
3.  **Start Command**: `npm start`
4.  Add your `COMPANIES_HOUSE_API_KEY` in Environment Variables.

## 📄 License

MIT
