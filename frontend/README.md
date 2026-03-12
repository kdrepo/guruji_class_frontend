# Lecture AI Frontend

This is the frontend for the Lecture AI platform, built with React, Vite, and TypeScript.

## Features

- Modern, clean, and elegant UI
- Light/Dark mode with system preference detection
- Centralized theming system
- Modular and reusable components
- Authentication (Login, Register, Google Login)
- Lecture browsing and viewing
- Semantic search
- Bookmarking with notes
- Lecture reporting

## Tech Stack

- **Framework:** React
- **Build Tool:** Vite
- **Language:** TypeScript
- **Routing:** React Router
- **State Management:** Zustand
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **API Communication:** Axios

## Project Structure

```
frontend/
│
├── src/
│
├── components/
│   ├── layout/
│   ├── lecture/
│   ├── search/
│   ├── auth/
│   └── common/
│
├── pages/
│   ├── HomePage
│   ├── LecturePage
│   ├── SearchPage
│   ├── LoginPage
│   ├── RegisterPage
│   └── DashboardPage
│
├── services/
│   ├── api.ts
│   ├── authService.ts
│   ├── lectureService.ts
│
├── store/
│   ├── authStore.ts
│   ├── themeStore.ts
│
├── theme/
│   ├── theme.ts
│   └── colors.ts
│
├── hooks/
│
├── utils/
│
├── App.tsx
├── main.tsx
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1.  Clone the repository.
2.  Navigate to the `frontend` directory:
    ```bash
    cd frontend
    ```
3.  Install the dependencies:
    ```bash
    npm install
    ```

### Running the Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

## Backend API

This frontend is designed to work with a Django backend. The backend is expected to provide the following API endpoints:

-   `POST /api/auth/register`
-   `POST /api/auth/login`
-   `POST /api/auth/google`
-   `GET /api/lectures`
-   `GET /api/lectures/{id}`
-   `POST /api/lectures/{id}/report`
-   `GET /api/search?q={query}`
-   `GET /api/bookmarks`
-   `POST /api/bookmarks`
-   `DELETE /api/bookmarks/{id}`

The base URL for the API is configured in `src/services/api.ts`.

### Virtual Environment for Backend

It is recommended to run the Django backend in a virtual environment.

```bash
# Create a virtual environment
python -m venv venv

# Activate the virtual environment
# On Windows
venv\\Scripts\\activate
# On macOS/Linux
source venv/bin/activate

# Install backend dependencies
pip install -r requirements.txt

# Run the backend server
python manage.py runserver
```
