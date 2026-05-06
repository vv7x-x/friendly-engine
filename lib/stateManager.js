const states = new Map();
const STATE_TIMEOUT = 10 * 60 * 1000; // 10 minutes

/**
 * User state manager to handle interactive flows.
 */
module.exports = {
    /**
     * Set state for a user.
     * @param {string} jid - User's WhatsApp ID.
     * @param {object} state - State object.
     */
    setState: (jid, state) => {
        const currentState = states.get(jid) || {};
        states.set(jid, {
            ...currentState,
            ...state,
            lastUpdate: Date.now()
        });
    },

    /**
     * Get state for a user.
     * @param {string} jid - User's WhatsApp ID.
     * @returns {object|null}
     */
    getState: (jid) => {
        const state = states.get(jid);
        if (!state) return null;

        // Clear state if it's older than the timeout
        if (Date.now() - state.lastUpdate > STATE_TIMEOUT) {
            states.delete(jid);
            return null;
        }
        return state;
    },

    /**
     * Check if a user has a specific step active.
     * @param {string} jid 
     * @param {string} step 
     * @returns {boolean}
     */
    isStep: (jid, step) => {
        const state = states.get(jid);
        if (!state) return false;
        if (Date.now() - state.lastUpdate > STATE_TIMEOUT) {
            states.delete(jid);
            return false;
        }
        return state.step === step;
    },

    /**
     * Clear state for a user.
     * @param {string} jid - User's WhatsApp ID.
     */
    clearState: (jid) => {
        states.delete(jid);
    }
};
