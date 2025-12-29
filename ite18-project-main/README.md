# ite18-project

## 3D Human Anatomy Explorer

A web-based 3D anatomy explorer built with A-Frame that allows you to explore different parts of the human body in 3D.

## Features

- Interactive 3D models of human anatomy
- Quick select buttons for organs (Heart, Brain, Lungs, Liver, etc.)
- Layer controls to show/hide different systems (Organs, Muscles, Blood Vessels, Nerves)
- Click on parts to see detailed information
- Rotate and zoom the 3D model

## How to Run

This project requires a local web server to run (it cannot be opened directly as a file due to CORS restrictions when loading 3D models and JSON data).

### Using npm (Recommended)

1. Ensure you have Node.js and npm installed
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm start
   ```
4. Open your browser and go to: `http://localhost:8000`

For development with auto-open in browser:

```bash
npm run dev
```

### Alternative Methods

#### Option 1: Using Python (if Python is installed)

1. Open a terminal/command prompt in the project root directory
2. Navigate to the `public` folder:
   ```bash
   cd public
   ```
3. Start a simple HTTP server:

   ```bash
   # Python 3
   python -m http.server 8000

   # Or Python 2
   python -m SimpleHTTPServer 8000
   ```

4. Open your browser and go to: `http://localhost:8000`

#### Option 2: Using VS Code Live Server Extension

1. Install the "Live Server" extension in VS Code
2. Right-click on `public/index.html`
3. Select "Open with Live Server"

#### Option 3: Using PHP (if PHP is installed)

1. Navigate to the `public` folder:
   ```bash
   cd public
   ```
2. Start PHP's built-in server:
   ```bash
   php -S localhost:8000
   ```
3. Open your browser and go to: `http://localhost:8000`

## Project Structure

```
ite18-project/
├── public/
│   ├── index.html          # Main HTML file
│   ├── script.js           # JavaScript logic
│   ├── style.css           # Styling
│   ├── data/
│   │   └── anatomy.json    # Anatomy data
│   └── models/
│       ├── splanchnology.glb  # Organs model
│       ├── myology.glb        # Muscles model
│       ├── angiology.glb      # Blood vessels model
│       └── neurology.glb      # Nervous system model
└── README.md
```

## Usage

- **Click and drag** to rotate the 3D model
- **Click on highlighted parts** to see information
- Use **Quick Select** buttons to jump to specific organs
- Toggle **Anatomy Layers** to show/hide different systems
- Press **Escape** to clear selection
- Press **1-4** keys to toggle layers
- Press **R** to reset the view
