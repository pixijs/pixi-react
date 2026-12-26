import React from 'react';

/**
 * Whether this Pixi React host can use Activity with the installed React version.
 * Activity hides the scene and disconnects its effects without unmounting the application.
 */
export const supportsActivity = 'Activity' in React;
