export type Gender = "male" | "female" | "other";
export type TimeSlot = "now" | "tonight" | "late_night";
export type VibeCategory =
  | "craft_beer"
  | "seafood_street"
  | "cocktail_bar"
  | "soju_bbq"
  | "hotpot_spirits";
export type BillPolicy = "campuchia" | "host_round_1" | "looking_for_treat";
export type SwipeAction = "pass" | "like" | "super_invite";
export type DrinkingCapacity =
  | "light_taster"
  | "beginner"
  | "moderate"
  | "veteran";
export type FavFood =
  | "seafood_snails"
  | "bbq"
  | "hotpot"
  | "light_snacks"
  | "cold_cuts_cheese"
  | "snails"
  | "seafood"
  | "vegetarian";
export type FavDrink =
  | "bia_hoi"
  | "craft_beer"
  | "bia_set"
  | "soju"
  | "cocktail"
  | "wine"
  | "whiskey"
  | "local_spirits";
export type StyleTag =
  | "good_listener"
  | "storyteller"
  | "no_pressure"
  | "karaoke_star"
  | "shellfish_pro"
  | "tech_startup_talk";
export type RoomType = "match" | "table";
export type MsgType =
  | "text"
  | "image"
  | "venue_proposal"
  | "bill_split"
  | "system";

export interface ApiErrorBody {
  statusCode?: number;
  code?: string;
  error?: string;
  message?: string;
  detail?: string;
  errors?: Array<{ path?: string; message?: string }>;
  requestId?: string;
  timestamp?: string;
  path?: string;
  /** Present on KYC_FACE_MISMATCH / related face check failures. */
  faceMatch?: FaceMatchResult;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  body?: ApiErrorBody;

  constructor(status: number, body?: ApiErrorBody) {
    super(body?.message || `API error ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code;
    this.body = body;
  }
}

export type KycReverifyReason =
  | "avatar_changed"
  | "new_device"
  | "inactivity_14d"
  | "low_trust_score"
  | "reported_suspicious"
  | "face_mismatch"
  | "face_enrollment_required";

export interface AuthUser {
  id: string;
  phone?: string | null;
  email?: string | null;
  displayName: string;
  isKycVerified: boolean;
  kycVerifiedAt?: string | null;
  kycFaceEnrolled?: boolean;
  kycFaceEnrolledAt?: string | null;
  kycReverifyRequired?: boolean;
  kycReverifyReason?: KycReverifyReason | null;
  /** = !isKycVerified || kycReverifyRequired */
  requiresFaceKyc?: boolean;
  /** Hồ sơ Thần Cồn complete (name + DOB + favDrinks + styleTags). */
  isProfileCompleted?: boolean;
  /** = !isProfileCompleted — force /kyc profile setup. */
  requiresProfileSetup?: boolean;
  trustScore: number;
  accountStatus: "active" | "shadowbanned" | "banned";
  subscriptionTier: "free" | "plus";
  isAdultVerified: boolean;
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  isNewUser: boolean;
  requiresAgeVerification: boolean;
  /**
   * Hybrid Face KYC: !isKycVerified || kycReverifyRequired.
   * Does NOT block browsing — only interactive actions.
   */
  requiresFaceKyc?: boolean;
  kycReverifyRequired?: boolean;
  kycReverifyReason?: KycReverifyReason | null;
  isProfileCompleted?: boolean;
  requiresProfileSetup?: boolean;
  /** Composite onboarding flag from BE when present. */
  requiresOnboarding?: boolean;
  user: AuthUser;
  legalWarning: string;
}

export interface KycLivenessStep {
  code: string;
  order: number;
  instruction: string;
}

export interface KycLivenessSessionResponse {
  sessionId: string;
  steps: KycLivenessStep[];
  gesture: string;
  instruction: string;
  minFrames: number;
  minMotionScore: number;
  expiresInSeconds: number;
  expiresAt: string;
  trustBonus: number;
}

export interface LivenessStepEvidence {
  code: string;
  durationMs: number;
  framesObserved: number;
  yawLeftMaxDeg?: number;
  yawRightMaxDeg?: number;
  blinkCount?: number;
  smileScore?: number;
  gestureScore?: number;
  waveAmplitude?: number;
  wrongActionFrames?: number;
}

export interface KycLivenessTelemetry {
  completedSteps: string[];
  capturedViaCamera: boolean;
  faceDetected: boolean;
  livenessFramesCount: number;
  motionScore: number;
  livenessEngine: string;
  scanDurationMs: number;
  multipleFacesDetected: boolean;
  stepEvidence: LivenessStepEvidence[];
}

export interface FaceMatchResult {
  status: "enrolled" | "matched" | "mismatch" | "not_enrolled";
  matched: boolean;
  similarity: number | null;
  distance: number | null;
  threshold: number;
  detectionScore: number;
  enrolledAt: string | null;
  mismatchCount: number;
}

export interface KycFaceAuditItem {
  id: string;
  purpose: "kyc_liveness" | "kyc_handoff" | "tonight_checkin" | string;
  outcome: "enrolled" | "matched" | "mismatch" | "rejected" | string;
  similarity: number | null;
  distance: number | null;
  detectionScore: number | null;
  reason: string | null;
  createdAt: string;
}

export interface KycFaceStatusResponse {
  isKycVerified: boolean;
  kycVerifiedAt: string | null;
  faceEnrolled: boolean;
  faceEnrolledAt: string | null;
  kycReverifyRequired: boolean;
  kycReverifyReason: string | null;
  mismatchCount: number;
  maxMismatchesBeforeLock: number;
  matchThresholdDistance: number;
  matchThresholdPercent: number;
  recentVerifications: KycFaceAuditItem[];
}

export interface KycLivenessVerifyResponse {
  livenessPassed: boolean;
  kycVerified: boolean;
  faceMatch?: FaceMatchResult;
  requiresAgeVerification: boolean;
  requiresFaceKyc: boolean;
  kycReverifyRequired?: boolean;
  kycReverifyReason?: KycReverifyReason | null;
  isProfileCompleted?: boolean;
  requiresProfileSetup?: boolean;
  requiresOnboarding: boolean;
  trustScoreBonusApplied: number;
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface OtpRequestResponse {
  message: string;
  expiresInSeconds: number;
  /** Cooldown before resend is allowed (60 for real SMS, 0 for console). */
  resendAfterSeconds?: number;
  deliveryChannel?: "android_gateway" | "esms" | "speedsms" | "console";
  /** Only present when deliveryChannel === "console" in development. */
  devOtp?: string;
}

export interface UserProfile {
  id: string;
  phone?: string | null;
  email?: string | null;
  displayName: string;
  age?: number | null;
  gender?: Gender | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  photos: string[];
  drinkingCapacity?: DrinkingCapacity | null;
  favDrinks: string[];
  favFoods: string[];
  styleTags: string[];
  isKycVerified: boolean;
  kycVerifiedAt?: string | null;
  kycFaceEnrolled?: boolean;
  kycFaceEnrolledAt?: string | null;
  kycReverifyRequired?: boolean;
  kycReverifyReason?: KycReverifyReason | null;
  /** = !isKycVerified || kycReverifyRequired */
  requiresFaceKyc?: boolean;
  isProfileCompleted?: boolean;
  requiresProfileSetup?: boolean;
  trustScore: number;
  accountStatus: string;
  subscriptionTier: string;
  /** Omitted by current BE profile map — FE infers from Adult18Guard success. */
  isAdultVerified?: boolean;
  birthDate?: string | null;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LiveSession {
  sessionId: string;
  isActive: boolean;
  timeSlot: TimeSlot;
  vibeCategory: VibeCategory;
  billPolicy: BillPolicy;
  statusQuote?: string | null;
  districtName?: string | null;
  searchRadiusMeters: number;
  radarLocation?: Coordinates | null;
  expiresAt?: string | null;
  createdAt?: string | null;
  remainingSeconds?: number | null;
  isVerifiedTonight?: boolean;
  tonightVerifiedAt?: string | null;
  liveBadgeLabel?: string | null;
  faceMatch?: FaceMatchResult;
}

export interface VenueRecommendation {
  id: string;
  name: string;
  address: string;
  district?: string | null;
  vibeCategory: VibeCategory;
  lat: number;
  lng: number;
  avgPriceVnd?: number | null;
  rating: number;
  isPartner: boolean;
  partnerPerk?: string | null;
  distanceMeters?: number | null;
}

export interface DiscoveryCandidate {
  sessionId: string;
  userId: string;
  displayName: string;
  age: number;
  gender?: Gender | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  photos: string[];
  drinkingCapacity?: DrinkingCapacity | null;
  favDrinks: string[];
  favFoods: string[];
  styleTags: string[];
  isKycVerified: boolean;
  trustScore: number;
  timeSlot: TimeSlot;
  vibeCategory: VibeCategory;
  billPolicy: BillPolicy;
  statusQuote?: string | null;
  districtName?: string | null;
  radarLocation: Coordinates;
  distanceMeters: number;
  isVerifiedTonight?: boolean;
  tonightVerifiedAt?: string | null;
  liveBadgeLabel?: string | null;
}

export interface RadarTablePin {
  id: string;
  title: string;
  venueName: string;
  remainingSlots: number;
  lat: number;
  lng: number;
}

export interface DiscoveryFeed {
  myRadarCenter: Coordinates;
  radiusMeters: number;
  totalCandidates: number;
  candidates: DiscoveryCandidate[];
  nearbyGroupTables: RadarTablePin[];
}

export interface SwipeResponse {
  action: SwipeAction;
  isMatch: boolean;
  matchId?: string | null;
  midpoint?: Coordinates | null;
  midpointVenues: VenueRecommendation[];
}

export interface MatchPartner {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  isKycVerified?: boolean;
  trustScore?: number;
}

export interface MatchLastMessage {
  id: string;
  msgType: MsgType;
  content: string;
  senderId: string;
  createdAt: string;
}

export interface MatchListItem {
  id: string;
  meetupStatus: string;
  scheduledTime?: string | null;
  confirmedByA: boolean;
  confirmedByB: boolean;
  myConfirmed?: boolean;
  partnerConfirmed?: boolean;
  createdAt: string;
  partner: MatchPartner;
  venue?: {
    id: string;
    name: string;
    address?: string;
    vibeCategory?: VibeCategory | string | null;
  } | null;
  unreadCount?: number;
  lastMessage?: MatchLastMessage | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string | null;
  msgType: MsgType;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface BillSplitResponse {
  totalAmountVnd: number;
  participantCount: number;
  perPersonVnd: number;
  vietQrUrl: string;
  message: ChatMessage;
}

export interface GroupTableHost {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  isKycVerified?: boolean;
  trustScore?: number;
}

export type TableRequestStatus = "pending" | "approved" | "rejected";

export interface GroupTableListItem {
  id: string;
  host: GroupTableHost;
  title: string;
  venueName: string;
  vibeCategory: VibeCategory;
  billPolicy: BillPolicy;
  currentMembers: number;
  maxSlots: number;
  filledSlots: number;
  remainingSlots: number;
  estimatedBillVnd?: number | null;
  description?: string | null;
  lat: number;
  lng: number;
  distanceMeters?: number | null;
  distanceLabel?: string | null;
  expiresAt?: string | null;
  createdAt?: string | null;
  status: string;
  meetAt?: string | null;
  districtName?: string | null;
  isHost?: boolean;
  myRequestStatus?: TableRequestStatus | null;
}

export interface GroupTableMember {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  isKycVerified?: boolean;
}

export interface GroupTableDetail extends GroupTableListItem {
  members: GroupTableMember[];
  venueAddress?: string | null;
  tableNumber?: string | null;
}

export interface TableJoinRequestItem {
  id: string;
  tableId: string;
  note?: string | null;
  status: string;
  createdAt: string;
  requester: GroupTableHost;
}

export interface SafetyShareLinkResponse {
  checkinId: string;
  shareToken: string;
  shareUrl: string;
  expiresAt: string;
  rideHailingLinks: {
    grab?: string;
    xanhsm?: string;
    be?: string;
  };
  legalWarning: string;
}

export interface RideHailingLinks {
  grab?: string;
  xanhsm?: string;
  xanhSm?: string;
  be?: string;
}

export type MediaUploadPurpose = "kyc" | "avatars" | "chat";

export interface MediaUploadResponse {
  url: string;
  path: string;
  purpose: MediaUploadPurpose;
  mimeType: string;
  sizeBytes: number;
  storageProvider?: "local" | "supabase";
}

export interface KycHandoffCreateResponse {
  handoffToken: string;
  handoffUrl: string;
  gesture: string;
  instruction: string;
  expiresInSeconds: number;
  expiresAt: string;
  livenessSteps?: KycLivenessStep[];
  minFrames?: number;
  minMotionScore?: number;
}

export interface KycHandoffPublicInfo {
  handoffToken: string;
  status: "pending" | "completed";
  gesture: string;
  instruction: string;
  expiresAt: string;
  livenessSteps?: KycLivenessStep[];
  minFrames?: number;
  minMotionScore?: number;
}

export interface KycHandoffStatusResponse {
  handoffToken?: string;
  status: "pending" | "completed";
  accessToken?: string;
  refreshToken?: string;
  user?: AuthUser;
  kycVerified?: boolean;
  faceMatch?: FaceMatchResult;
  trustScoreBonusApplied?: number;
  gesture?: string;
  instruction?: string;
  expiresAt?: string;
}

export interface UnreadRoomSummary {
  roomId: string;
  roomType: RoomType;
  unreadCount: number;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
}

export interface UnreadSummary {
  totalUnread: number;
  rooms: UnreadRoomSummary[];
}

export interface ConversationInboxItem {
  roomId: string;
  roomType: RoomType;
  title: string;
  avatarUrl?: string | null;
  vibeCategory?: VibeCategory | string | null;
  unreadCount: number;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
}

export interface ConversationInboxResponse {
  conversations: ConversationInboxItem[];
}

export interface IncomingInvite {
  swipeId: string;
  userId: string;
  displayName: string;
  age?: number | null;
  avatarUrl?: string | null;
  isKycVerified?: boolean;
  trustScore?: number;
  drinkingCapacity?: DrinkingCapacity | null;
  action: SwipeAction;
  inviteNote?: string | null;
  vibeCategory?: VibeCategory | null;
  districtName?: string | null;
  radarLat?: number | null;
  radarLng?: number | null;
  distanceKm?: number | null;
  distanceMeters?: number | null;
  distanceLabel?: string | null;
  createdAt: string;
}

export interface IncomingInvitesResponse {
  totalCount: number;
  invites: IncomingInvite[];
}

export interface PublicSafetyShareCompanion {
  type?: string;
  partnerName?: string | null;
  partnerAvatar?: string | null;
  partnerKycVerified?: boolean;
  partnerTrustScore?: number | null;
}

export interface PublicSafetyShare {
  ownerName?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  venueDistrict?: string | null;
  vibeCategory?: VibeCategory | string | null;
  scheduledTime?: string | null;
  companion?: PublicSafetyShareCompanion | null;
  companionName?: string | null;
  companionAvatarUrl?: string | null;
  companionKycVerified?: boolean;
  companionTrustScore?: number | null;
  checkedIn?: boolean;
  checkedInAt?: string | null;
  checkInAt?: string | null;
  expiresAt?: string | null;
  status?: "active" | "checked_in" | string | null;
  legalWarning?: string | null;
  [key: string]: unknown;
}
