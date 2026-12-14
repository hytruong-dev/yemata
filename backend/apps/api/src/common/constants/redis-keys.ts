export const REDIS_KEYS = {
  // Active "Lên Đèn" live sessions geospatial index (Redis GEO)
  LIVE_SESSIONS_GEO: 'zomate:live:geo',
  // Active live session metadata hash per user
  liveSessionMeta: (userId: string) => `zomate:live:meta:${userId}`,

  // Swipe Hot Path O(1) Sets (TTL 24h)
  userSwipedSet: (swiperId: string) => `zomate:swipes:seen:${swiperId}`,
  userLikedSet: (swiperId: string) => `zomate:swipes:liked:${swiperId}`,
  userSuperInvitesReceived: (targetId: string) => `zomate:swipes:super:${targetId}`,
  userLastPass: (swiperId: string) => `zomate:swipes:last_pass:${swiperId}`,

  // Rate limits & Freemium quotas
  swipeHourlyCount: (userId: string, hourBucket: string) =>
    `zomate:rl:swipe:h:${userId}:${hourBucket}`,
  swipeDailyCount: (userId: string, dayBucket: string) =>
    `zomate:rl:swipe:d:${userId}:${dayBucket}`,
  superInviteQuota: (userId: string, bucket: string) =>
    `zomate:rl:super:${userId}:${bucket}`,

  // OTP & KYC Handoff / Face Liveness storage
  otpCode: (phone: string) => `zomate:auth:otp:${phone}`,
  otpCooldown: (phone: string) => `zomate:auth:otp_cooldown:${phone}`,
  otpAttempts: (phone: string) => `zomate:auth:otp_attempts:${phone}`,
  underageBlockedSession: (identifier: string) => `zomate:auth:underage:${identifier}`,
  bannedUserFlag: (userId: string) => `zomate:auth:banned:${userId}`,
  kycHandoff: (token: string) => `zomate:auth:kyc_handoff:${token}`,
  kycLivenessSession: (sessionId: string) => `zomate:auth:kyc_liveness:${sessionId}`,

  // Distributed Lock for Group Table seat approval (prevent race condition on last slot)
  groupTableLock: (tableId: string) => `zomate:lock:table:${tableId}`,

  // Pub/Sub channel for real-time cross-instance notifications
  REALTIME_EVENTS_CHANNEL: 'zomate:realtime:events',
} as const;

