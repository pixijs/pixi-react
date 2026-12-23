import React from 'react';

/** Whether this is React 19.2 or later. Bundlers may reject a named import of `Activity` where it's missing. */
export const supportsActivity = 'Activity' in React;
