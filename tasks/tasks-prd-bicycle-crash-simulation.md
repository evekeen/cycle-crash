# Task List: Bicycle Crash Simulation Game

Based on the PRD requirements, this document outlines the implementation tasks for the bicycle crash simulation game.

## Relevant Files

- `src/main.ts` - Application entry point and initialization.
- `src/App.ts` - Main application class coordinating all systems.
- `src/components/MapComponent.ts` - Map rendering and management using Mapbox/Leaflet.
- `src/components/CyclistRenderer.ts` - Cyclist visualization and animation system.
- `src/components/CrashAnimation.ts` - Crash animation effects (tomato splash).
- `src/components/UIControls.ts` - User interface controls and event handling.
- `src/components/StatisticsPanel.ts` - Real-time statistics display.
- `src/services/RouteGenerator.ts` - Route generation and caching system.
- `src/services/CrashPredictor.ts` - Integration with crash prediction model API.
- `src/services/WeatherService.ts` - Weather condition management.
- `src/services/TimeManager.ts` - Time acceleration and simulation timing.
- `src/models/Cyclist.ts` - Cyclist entity model and behavior with position tracking and movement.
- `src/models/Route.ts` - Route data structure and utilities.
- `src/components/CyclistRenderer.ts` - Cyclist visualization and animation system.
- `src/services/SimulationService.ts` - 30 FPS animation loop and cyclist lifecycle management.
- `src/models/Intersection.ts` - Intersection data and crash point logic.
- `src/utils/MapUtils.ts` - Map-related utility functions.
- `src/utils/AnimationUtils.ts` - Animation and rendering utilities.
- `src/types/index.ts` - TypeScript type definitions.
- `src/config/constants.ts` - Configuration constants and settings.
- `public/index.html` - Main HTML template.
- `public/styles.css` - Global styles and animations.

### Notes

- Tests will be added using Vitest (compatible with Vite) if testing is required
- Use `npm run dev` to run development server
- Use `npm run build` to create production build
- Use `npm run typecheck` to verify TypeScript compilation

## Tasks

- [x] 1.0 Project Setup and Core Dependencies
  - [x] 1.1 Install map rendering library (Mapbox GL JS or Leaflet)
  - [x] 1.2 Install routing service client library
  - [x] 1.3 Set up HTML structure with map container and UI overlay
  - [x] 1.4 Configure TypeScript types for external libraries
  - [x] 1.5 Create basic CSS framework for cartoon-style UI

- [x] 2.0 Map Integration and Visualization
  - [x] 2.1 Initialize map centered on Cambridge, MA
  - [x] 2.2 Configure cartoon-style map tiles/styling
  - [x] 2.3 Implement map zoom and pan controls
  - [x] 2.4 Add intersection highlighting overlay
  - [x] 2.5 Create map utility functions for coordinate conversion

- [x] 3.0 Route Generation System
  - [x] 3.1 Integrate with routing service API (OpenRouteService/Mapbox)
  - [x] 3.2 Implement random start/end point generation within Cambridge bounds
  - [x] 3.3 Create route caching system using localStorage/IndexedDB
  - [x] 3.4 Add route validation and error handling
  - [x] 3.5 Implement "Regenerate Routes" functionality

- [x] 4.0 Cyclist Simulation Engine
  - [x] 4.1 Create Cyclist entity class with position, route, and state
  - [x] 4.2 Implement smooth movement along route paths
  - [x] 4.3 Add staggered departure timing system
  - [x] 4.4 Create 30 FPS animation loop using requestAnimationFrame
  - [x] 4.5 Implement cyclist count management (10-100 cyclists)

- [ ] 5.0 Weather System Implementation
  - [ ] 5.1 Create weather selection dropdown (sunny, rain, snow, fog)
  - [ ] 5.2 Add weather state management
  - [ ] 5.3 Implement weather persistence during simulation
  - [ ] 5.4 Add weather visual indicators on UI

- [ ] 6.0 Crash Prediction Model Integration
  - [ ] 6.1 Create API client for crash prediction model
  - [ ] 6.2 Implement intersection detection for cyclists
  - [ ] 6.3 Add traffic density calculation logic
  - [ ] 6.4 Implement probabilistic crash determination
  - [ ] 6.5 Add error handling and fallback for model unavailability

- [ ] 7.0 User Interface and Controls
  - [ ] 7.1 Create Start, Pause, and Reset buttons
  - [ ] 7.2 Implement speed control slider (0.5x to 10x)
  - [ ] 7.3 Add cyclist count input field with validation
  - [ ] 7.4 Create time display showing simulated time of day
  - [ ] 7.5 Add semi-transparent control panel overlay

- [ ] 8.0 Statistics and Analytics System
  - [ ] 8.1 Create real-time statistics tracking
  - [ ] 8.2 Implement statistics display panel (crashes, survivors, total)
  - [ ] 8.3 Add crash rate percentage calculation
  - [ ] 8.4 Create final simulation results screen
  - [ ] 8.5 Add statistics reset functionality

- [ ] 9.0 Performance Optimization and Testing
  - [ ] 9.1 Optimize rendering for 100 simultaneous cyclists
  - [ ] 9.2 Implement efficient collision detection at intersections
  - [ ] 9.3 Add memory management for completed routes
  - [ ] 9.4 Test simulation performance at maximum load
  - [ ] 9.5 Add error boundaries and crash recovery