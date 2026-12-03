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

export interface AuthUser {
  id: string;
  phone?: string | null;
  email?: string | null;
  displayName: string;
  isKycVerified: boolean;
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
  user: AuthUser;
  legalWarning: string;
}

export interface OtpRequestResponse {
  message: string;
  expiresInSeconds: number;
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
  remainingSeconds?: number | null;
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

export interface MatchListItem {
  id: string;
  meetupStatus: string;
  scheduledTime?: string | null;
  confirmedByA: boolean;
  confirmedByB: boolean;
  createdAt: string;
  partner: MatchPartner;
  venue?: { id: string; name: string; address?: string } | null;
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
  status: string;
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
  be?: string;
}
