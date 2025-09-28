export const CAMBRIDGE_CONFIG = {
    center: {
        lat: 42.3736,
        lng: -71.1097
    },
    bounds: {
        north: 42.4040,
        south: 42.3400,
        east: -71.0700,
        west: -71.1600
    },
    zoom: {
        initial: 13,
        min: 11,
        max: 17
    }
};

export const SIMULATION_CONFIG = {
    fps: 30,
    timeAcceleration: 1440,
    cyclistLimits: {
        min: 10,
        max: 100
    },
    speedLimits: {
        min: 0.5,
        max: 10
    }
};

export const WEATHER_CONDITIONS = {
    sunny: { icon: '☀️', description: 'Sunny' },
    rain: { icon: '🌧️', description: 'Rain' },
    snow: { icon: '❄️', description: 'Snow' },
    fog: { icon: '🌫️', description: 'Fog' }
} as const;

export const CRASH_ANIMATION = {
    duration: 1000,
    emoji: '🍅💥',
    scale: 2
};

export const CYCLIST_CONFIG = {
    icon: '🚴‍♂️',
    speed: 15,
    size: 20
};