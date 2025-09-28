# Product Requirements Document: Bicycle Crash Simulation Game

## 1. Introduction/Overview

This web-based simulation game visualizes bicycle routes through Cambridge, MA intersections to demonstrate crash risk predictions. The application runs time-accelerated simulations showing multiple cyclists navigating city streets, with crashes determined by a predictive model based on intersection characteristics, time of day, weather conditions, and traffic density. The primary goal is to create an engaging visual representation of bicycle safety risks in urban environments.

## 2. Goals

- Visualize the impact of various conditions on bicycle crash probability in Cambridge, MA
- Provide an interactive simulation that demonstrates crash risks across different intersections
- Display real-time statistics on cyclist safety outcomes
- Create an engaging, cartoon-style visualization that runs smoothly at 30 FPS
- Support configurable simulation parameters (weather, cyclist count, speed)

## 3. User Stories

1. As a user, I want to select weather conditions before starting a simulation so that I can see how weather affects crash probability
2. As a user, I want to adjust the number of cyclists (10-100) so that I can simulate different traffic densities
3. As a user, I want to control simulation playback (start/pause/reset) so that I can analyze specific moments
4. As a user, I want to adjust simulation speed so that I can observe details or accelerate to see results quickly
5. As a user, I want to see real-time statistics so that I can track crash outcomes as they happen
6. As a user, I want routes to be automatically generated but reusable so that I can compare different conditions on the same routes

## 4. Functional Requirements

1. **Route Generation System**
   - FR1.1: The system must generate realistic bicycle routes through Cambridge, MA using a public mapping API
   - FR1.2: Routes must connect random start and end points using actual road networks
   - FR1.3: Generated routes must be saved and reused across simulation runs
   - FR1.4: The system must support regenerating routes on user request
   - FR1.5: Routes must pass through multiple intersections for crash prediction points

2. **Map Visualization**
   - FR2.1: The system must display a cartoon-style map of Cambridge, MA
   - FR2.2: The map must show roads, intersections, and basic geographic features
   - FR2.3: The system must use a public mapping service (e.g., Mapbox, OpenStreetMap)
   - FR2.4: The map must clearly highlight intersections where crash predictions occur

3. **Cyclist Simulation**
   - FR3.1: The system must support 10-100 simultaneous cyclists
   - FR3.2: Cyclists must be represented as cartoon-style icons
   - FR3.3: Cyclists must move along generated routes at consistent speeds
   - FR3.4: Cyclist departures must be staggered to simulate natural traffic patterns
   - FR3.5: Cyclists must move smoothly at 30 FPS minimum

4. **Time Acceleration**
   - FR4.1: The system must simulate one day (24 hours) of traffic
   - FR4.2: Default time acceleration must compress 24 hours into 1 minute (1440x speed)
   - FR4.3: Users must be able to adjust simulation speed with a slider control
   - FR4.4: Time of day must be displayed and update during simulation

5. **Weather System**
   - FR5.1: The system must support four weather conditions: sunny, rain, snow, fog
   - FR5.2: Users must select weather before starting simulation
   - FR5.3: Weather condition must remain constant during a simulation run
   - FR5.4: Weather must be passed as input to the crash prediction model

6. **Crash Prediction Integration**
   - FR6.1: The system must query the crash prediction model at each intersection
   - FR6.2: Model inputs must include: intersection ID, time of day, weather, traffic density
   - FR6.3: The system must use probability output to determine if a crash occurs
   - FR6.4: Crash determination must be probabilistic (e.g., 30% chance = crash occurs 30% of the time)

7. **Crash Visualization**
   - FR7.1: When a crash occurs, the system must play a "tomato pop with juice splash" animation
   - FR7.2: Crash animations must be clearly visible and cartoon-style
   - FR7.3: All crashes must be treated as fatal
   - FR7.4: Crashed cyclists must be removed from the simulation

8. **Statistics Display**
   - FR8.1: The system must display real-time statistics during simulation
   - FR8.2: Statistics must include: total cyclists, crashes, survivors, crash rate percentage
   - FR8.3: Statistics must update immediately when events occur
   - FR8.4: Final statistics must be prominently displayed at simulation end

9. **User Controls**
   - FR9.1: The system must provide Start, Pause, and Reset buttons
   - FR9.2: The system must provide a speed control slider (0.5x to 10x speed)
   - FR9.3: The system must provide a weather selection dropdown
   - FR9.4: The system must provide a cyclist count input (10-100)
   - FR9.5: The system must provide a "Regenerate Routes" button

## 5. Non-Goals (Out of Scope)

- Mobile device support (desktop only for v1)
- Educational content or safety tips
- Historical crash data comparison
- Result sharing or social features
- Multi-browser support beyond Chrome
- Real-time weather data integration
- Actual traffic data integration
- Non-fatal crash outcomes
- Multiplayer functionality
- Route customization by users
- 3D visualization

## 6. Design Considerations

### Visual Style
- **Overall aesthetic**: Cartoon-like, friendly, non-realistic
- **Color palette**: Bright, distinguishable colors for different elements
- **Map style**: Simplified/stylized map tiles (e.g., Mapbox cartoon styles)
- **Cyclist representation**: Simple icon sprites (e.g., bicycle emoji or simple SVG)
- **Crash animation**: Exaggerated cartoon effect (tomato splat)
- **UI components**: Clean, modern web interface with clear controls

### Layout
- **Main view**: Full-screen map with overlay controls
- **Control panel**: Semi-transparent overlay on top or side
- **Statistics**: Real-time counter overlay in corner
- **Time display**: Digital clock showing simulated time

## 7. Technical Considerations

### Technology Stack
- **Language**: TypeScript (as specified)
- **Framework**: Consider React or Vue.js for component management
- **Map Library**: Mapbox GL JS or Leaflet with appropriate tile provider
- **Animation**: Canvas or WebGL for smooth 30 FPS performance
- **Routing Service**: OpenRouteService, Mapbox Directions API, or GraphHopper

### Performance Requirements
- Maintain 30 FPS with 100 cyclists
- Efficient route caching system
- Optimized animation rendering
- Debounced model queries at intersections

### Integration Points
- External crash prediction model API
- Mapping/routing service API
- Weather as static parameter (not external service)

### Data Storage
- Local storage or IndexedDB for route caching
- Session storage for simulation state

## 8. Success Metrics

- Simulation runs smoothly at 30 FPS with 100 cyclists
- All cyclists complete routes or crash (no stuck/broken cyclists)
- Crash predictions integrate successfully with model
- Statistics accurately reflect simulation events
- User can complete a full day simulation in ~1 minute
- Routes generate successfully for Cambridge, MA area

## 9. Open Questions

1. **Routing Service Selection**: Which specific routing API offers the best balance of cost, features, and Cambridge coverage?
   - Options: Mapbox (good but potentially expensive), OpenRouteService (free tier available), GraphHopper (open source option)

2. **Intersection Detection**: How do we identify and catalog all intersections in Cambridge for the model?
   - Could use OpenStreetMap data or derive from routing service

3. **Traffic Density Calculation**: How should we calculate traffic density for the model?
   - Options: Count cyclists at intersection, use time-based patterns, or simplified approximation

4. **Route Diversity**: How do we ensure generated routes are diverse and realistic?
   - Consider popular destinations, residential/commercial areas, bike lane preferences

5. **Performance Optimization**: What's the best rendering approach for smooth animation?
   - Canvas 2D, WebGL, or CSS animations for cyclists

6. **Model Integration**: What's the exact API specification for the crash prediction model?
   - Need endpoint, authentication, response format, rate limits