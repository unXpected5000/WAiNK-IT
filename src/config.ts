import app from '../app.json' with { type: 'json' };

/** Rename the app in one place: `expo.name` in app.json. Needed before any public launch (CLAUDE.md, decision 5). */
export const APP_NAME = app.expo.name;
