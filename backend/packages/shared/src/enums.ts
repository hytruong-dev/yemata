export const GENDERS = ['male', 'female', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

export const DRINKING_CAPACITIES = [
  'light_taster',
  'beginner',
  'moderate',
  'veteran',
] as const;
export type DrinkingCapacity = (typeof DRINKING_CAPACITIES)[number];

export const FAV_DRINKS = [
  'bia_hoi',
  'craft_beer',
  'bia_set',
  'soju',
  'cocktail',
  'wine',
  'whiskey',
  'local_spirits',
] as const;
export type FavDrink = (typeof FAV_DRINKS)[number];

export const FAV_FOODS = [
  'seafood_snails',
  'bbq',
  'hotpot',
  'light_snacks',
  'cold_cuts_cheese',
  'snails',
  'seafood',
  'vegetarian',
] as const;
export type FavFood = (typeof FAV_FOODS)[number];

export const STYLE_TAGS = [
  'good_listener',
  'storyteller',
  'no_pressure',
  'karaoke_star',
  'shellfish_pro',
  'tech_startup_talk',
] as const;
export type StyleTag = (typeof STYLE_TAGS)[number];

export const POSITIVE_BADGES = [
  'punctual',
  'fair_split',
  'no_pressure',
  'fun_vibe',
] as const;
export type PositiveBadge = (typeof POSITIVE_BADGES)[number];

export const NEGATIVE_FLAGS = [
  'no_show',
  'forced_drinking',
  'booking_bar_scam',
  'harassment',
] as const;
export type NegativeFlag = (typeof NEGATIVE_FLAGS)[number];

export const REPORT_REASONS = [
  'no_show',
  'forced_drinking',
  'booking_bar_scam',
  'harassment',
  'fake_profile',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const TIME_SLOTS = ['now', 'tonight', 'late_night'] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export const VIBE_CATEGORIES = [
  'craft_beer',
  'seafood_street',
  'cocktail_bar',
  'soju_bbq',
  'hotpot_spirits',
] as const;
export type VibeCategory = (typeof VIBE_CATEGORIES)[number];

export const BILL_POLICIES = [
  'campuchia',
  'host_round_1',
  'looking_for_treat',
] as const;
export type BillPolicy = (typeof BILL_POLICIES)[number];

export const SWIPE_ACTIONS = ['pass', 'like', 'super_invite'] as const;
export type SwipeAction = (typeof SWIPE_ACTIONS)[number];

export const MEETUP_STATUSES = [
  'proposed',
  'confirmed',
  'checked_in',
  'completed',
  'reviewed',
  'cancelled',
  'no_show',
  'penalized',
  'expired',
] as const;
export type MeetupStatus = (typeof MEETUP_STATUSES)[number];

export const GROUP_TABLE_STATUSES = ['open', 'full', 'closed'] as const;
export type GroupTableStatus = (typeof GROUP_TABLE_STATUSES)[number];

export const TABLE_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
] as const;
export type TableRequestStatus = (typeof TABLE_REQUEST_STATUSES)[number];

export const MESSAGE_TYPES = [
  'text',
  'image',
  'venue_proposal',
  'bill_split',
  'system',
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export const ACCOUNT_STATUSES = ['active', 'shadowbanned', 'banned'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const SUBSCRIPTION_TIERS = ['free', 'plus'] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const NOTIFICATION_EVENTS = [
  'EVT_MATCH',
  'EVT_SUPER_INVITE',
  'EVT_TABLE_REQ',
  'EVT_LENDEN_EXP',
  'EVT_MEETUP_REMIND',
  'EVT_REVIEW_PROMPT',
] as const;
export type NotificationEventCode = (typeof NOTIFICATION_EVENTS)[number];

