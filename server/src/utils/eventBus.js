import { EventEmitter } from 'events';

// Decoupled in-process event bus:
// Phase 5 simulator emits 'ball' and 'match:reset' events here.
// Phases 6 (Socket.IO), 8 (Predictions), and 10 (Async AI Commentary) subscribe without tight coupling.
export const matchEvents = new EventEmitter();
matchEvents.setMaxListeners(25);
