const INDIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** The calendar date in India as YYYY-MM-DD, whatever the computer's own time zone. */
export const day = (at = Date.now()) => INDIA.format(at);
