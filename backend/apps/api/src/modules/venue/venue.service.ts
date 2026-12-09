import { Injectable } from '@nestjs/common';
import { YEMATA_CONSTANTS } from '@yemata/shared';
import { Coordinates, computeMidpoint } from '../../common/utils/geo-fuzzing.util';
import { DatabaseService } from '../../infrastructure/database/database.service';

export interface VenueRecommendation {
  id: string;
  name: string;
  address: string;
  district: string | null;
  vibeCategory: string;
  lat: number;
  lng: number;
  avgPriceVnd: number | null;
  rating: number;
  isPartner: boolean;
  partnerPerk: string | null;
  isOpenNow: boolean;
  distanceFromMidpointMeters: number;
  distanceMeters: number;
}

interface VenueQueryRow {
  id: string;
  name: string;
  address: string;
  district: string | null;
  vibe_category: string;
  lat: number;
  lng: number;
  avg_price_vnd: number | null;
  rating: string;
  open_hour: number;
  close_hour: number;
  is_partner: boolean;
  partner_perk: string | null;
  distance_meters: string;
}

@Injectable()
export class VenueService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * FR-07 BR-07.1 & BR-07.2:
   * Computes midpoint via PostGIS ST_Centroid / midpoint and returns Top 3 verified venues
   * within 1.5km matching vibe, rating >= 4.0, is_blacklisted = FALSE, prioritizing partners & open venues.
   */
  async findMidpointVenues(
    locA: Coordinates,
    locB: Coordinates,
    preferredVibe?: string,
  ): Promise<{ midpoint: Coordinates; venues: VenueRecommendation[] }> {
    const midpoint = computeMidpoint(locA, locB);

    const res = await this.db.query<VenueQueryRow>(
      `WITH mid AS (
         SELECT ST_Centroid(
           ST_Collect(
             ST_SetSRID(ST_MakePoint($1, $2), 4326),
             ST_SetSRID(ST_MakePoint($3, $4), 4326)
           )
         )::geography AS geom
       )
       SELECT
         v.id, v.name, v.address, v.district, v.vibe_category,
         ST_Y(v.location::geometry) AS lat,
         ST_X(v.location::geometry) AS lng,
         v.avg_price_vnd, v.rating::text, v.open_hour, v.close_hour,
         v.is_partner, v.partner_perk,
         ROUND(ST_Distance(v.location, mid.geom)::numeric, 0)::text AS distance_meters
       FROM venues v, mid
       WHERE v.is_blacklisted = FALSE
         AND v.rating >= $5
         AND ST_DWithin(v.location, mid.geom, $6)
       ORDER BY
         (CASE WHEN $7::text IS NOT NULL AND v.vibe_category = $7 THEN 1 ELSE 0 END) DESC,
         v.is_partner DESC,
         ST_Distance(v.location, mid.geom) ASC,
         v.rating DESC
       LIMIT 10`,
      [
        locA.lng,
        locA.lat,
        locB.lng,
        locB.lat,
        YEMATA_CONSTANTS.MIDPOINT_VENUE_MIN_RATING,
        YEMATA_CONSTANTS.MIDPOINT_VENUE_RADIUS_METERS,
        preferredVibe ?? null,
      ],
    );

    const nowVnHour = this.getVietnamCurrentHour();
    const mapped = res.rows.map((row) => ({
      id: row.id,
      name: row.name,
      address: row.address,
      district: row.district,
      vibeCategory: row.vibe_category,
      lat: Number(row.lat),
      lng: Number(row.lng),
      avgPriceVnd: row.avg_price_vnd,
      rating: Number(row.rating),
      isPartner: row.is_partner,
      partnerPerk: row.partner_perk,
      isOpenNow: this.isHourInWindow(nowVnHour, row.open_hour, row.close_hour),
      distanceFromMidpointMeters: Number(row.distance_meters),
      distanceMeters: Number(row.distance_meters),
    }));

    // Prioritize venues currently open, falling back to remaining verified venues if < 3 open
    const openVenues = mapped.filter((v) => v.isOpenNow);
    const closedVenues = mapped.filter((v) => !v.isOpenNow);
    const top3 = [...openVenues, ...closedVenues].slice(0, YEMATA_CONSTANTS.MIDPOINT_VENUE_LIMIT);

    return { midpoint, venues: top3 };
  }

  async findNearbyVenues(params: {
    lat: number;
    lng: number;
    radiusMeters?: number;
    vibeCategory?: string;
    limit?: number;
  }): Promise<VenueRecommendation[]> {
    const radius = Math.min(10_000, Math.max(500, params.radiusMeters ?? 3000));
    const limit = Math.min(30, Math.max(1, params.limit ?? 15));

    const res = await this.db.query<VenueQueryRow>(
      `SELECT
         v.id, v.name, v.address, v.district, v.vibe_category,
         ST_Y(v.location::geometry) AS lat,
         ST_X(v.location::geometry) AS lng,
         v.avg_price_vnd, v.rating::text, v.open_hour, v.close_hour,
         v.is_partner, v.partner_perk,
         ROUND(ST_Distance(v.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)::numeric, 0)::text AS distance_meters
       FROM venues v
       WHERE v.is_blacklisted = FALSE
         AND ($3::text IS NULL OR v.vibe_category = $3)
         AND ST_DWithin(v.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $4)
       ORDER BY v.is_partner DESC, ST_Distance(v.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC
       LIMIT $5`,
      [params.lng, params.lat, params.vibeCategory ?? null, radius, limit],
    );

    const nowVnHour = this.getVietnamCurrentHour();
    return res.rows.map((row) => ({
      id: row.id,
      name: row.name,
      address: row.address,
      district: row.district,
      vibeCategory: row.vibe_category,
      lat: Number(row.lat),
      lng: Number(row.lng),
      avgPriceVnd: row.avg_price_vnd,
      rating: Number(row.rating),
      isPartner: row.is_partner,
      partnerPerk: row.partner_perk,
      isOpenNow: this.isHourInWindow(nowVnHour, row.open_hour, row.close_hour),
      distanceFromMidpointMeters: Number(row.distance_meters),
      distanceMeters: Number(row.distance_meters),
    }));
  }

  async getVenueById(venueId: string) {
    const res = await this.db.query<{
      id: string;
      name: string;
      address: string;
      vibe_category: string;
      is_blacklisted: boolean;
      rating: string;
      lat: number;
      lng: number;
    }>(
      `SELECT id, name, address, vibe_category, is_blacklisted, rating::text,
              ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng
       FROM venues WHERE id = $1`,
      [venueId],
    );
    return res.rows[0] ?? null;
  }

  async blacklistVenue(venueId: string): Promise<void> {
    await this.db.query(`UPDATE venues SET is_blacklisted = TRUE WHERE id = $1`, [venueId]);
  }

  private getVietnamCurrentHour(): number {
    const vnMs = Date.now() + 7 * 60 * 60 * 1000;
    return new Date(vnMs).getUTCHours();
  }

  private isHourInWindow(hour: number, openHour: number, closeHour: number): boolean {
    if (openHour === closeHour) return true;
    if (closeHour > openHour) {
      return hour >= openHour && hour < closeHour;
    }
    // Overnight window (e.g., 16:00 -> 02:00 next morning)
    return hour >= openHour || hour < closeHour;
  }
}

