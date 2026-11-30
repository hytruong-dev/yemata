export const QUEUE_NAMES = {
  LIVE_SESSION: 'live-session-queue',
  SWIPE_PERSIST: 'swipe-persist-queue',
  GROUP_TABLE: 'group-table-queue',
  MEETUP_LIFECYCLE: 'meetup-lifecycle-queue',
} as const;

export const JOB_NAMES = {
  // Live session ("Lên Đèn")
  EXPIRE_LIVE_SESSION: 'expire-live-session',
  REMIND_LIVE_SESSION_EXPIRY: 'remind-live-session-expiry',
  PURGE_SESSION_GPS: 'purge-session-gps',

  // Swipe cold-path persistence
  PERSIST_SWIPE: 'persist-swipe',

  // Group table auto-close after 4h
  AUTO_CLOSE_TABLE: 'auto-close-table',

  // Meetup lifecycle
  EXPIRE_UNCONFIRMED_MEETUP: 'expire-unconfirmed-meetup',
  REMIND_MEETUP_SOON: 'remind-meetup-soon',
  PROMPT_MEETUP_REVIEW: 'prompt-meetup-review',
} as const;

