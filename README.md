# Angular Hello World Sample App with Electron

A basic Angular hello world application wrapped with Electron for cross-platform desktop deployment.

## Features

- Simple Angular component structure
- Bootstrap and module setup
- Basic styling with CSS
- TypeScript configuration
- **Electron wrapper** for desktop application
- Cross-platform support (Windows, macOS, Linux)

## Installation

Install dependencies:
```bash
npm install
```

## Development

### Option 1: Run in Browser
Start the development server:
```bash
npm start
```

Navigate to `http://localhost:4200/`.

### Option 2: Run with Electron
Build Angular and launch Electron:
```bash
npm run electron-dev
```

Or, if build is already done:
```bash
npm run build && npm run electron
```

## Build

### Build for Web
```bash
npm run build
```

### Build Desktop Application
```bash
npm run electron-build
```

Build artifacts will be in `dist/` directory.

## Project Structure

```
src/
├── app/
│   ├── app.component.ts       # Root component class
│   ├── app.component.html     # Root component template
│   ├── app.component.css      # Root component styles
│   └── app.module.ts          # App module configuration
├── main.ts                    # Application entry point
├── styles.css                 # Global styles
└── index.html                 # Index HTML file

electron/
├── main.js                    # Electron main process
└── preload.js                 # Electron preload script (security)
```

## Technologies Used

- Angular 17
- TypeScript
- CSS3
- **Electron 27** - Desktop framework
- Electron Builder - App packaging

## Scripts

- `npm start` - Angular dev server
- `npm run build` - Build Angular
- `npm run electron-dev` - Build & run Electron
- `npm run electron-build` - Build desktop installer
- `npm run watch` - Watch mode build
- `npm run test` - Run tests

## License

MIT
