import { Pool } from 'pg';
import { loadMonorepoEnv } from './load-env';

loadMonorepoEnv();

interface SeedVenue {
  name: string;
  address: string;
  district: string;
  vibeCategory: 'craft_beer' | 'seafood_street' | 'cocktail_bar' | 'soju_bbq' | 'hotpot_spirits';
  lat: number;
  lng: number;
  avgPriceVnd: number;
  rating: number;
  openHour: number;
  closeHour: number;
  isPartner: boolean;
  partnerPerk: string | null;
  isBlacklisted?: boolean;
}

const HCMC_VENUES: SeedVenue[] = [
  // Craft Beer / Chill (Q.1, Q.3, Bình Thạnh, Phú Nhuận)
  {
    name: 'Pasteur Street Brewing Co. — Original Taproom',
    address: '144 Pasteur, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'craft_beer',
    lat: 10.7779,
    lng: 106.6987,
    avgPriceVnd: 280000,
    rating: 4.7,
    openHour: 11,
    closeHour: 0,
    isPartner: true,
    partnerPerk: 'Tặng 2 ly Passion Fruit Wheat IPA nhỏ cho cặp đôi YÊMATA',
  },
  {
    name: 'Heart of Darkness Craft Brewery',
    address: '31D Lý Tự Trọng, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'craft_beer',
    lat: 10.7798,
    lng: 106.7019,
    avgPriceVnd: 300000,
    rating: 4.6,
    openHour: 11,
    closeHour: 0,
    isPartner: true,
    partnerPerk: 'Giảm 10% tổng hóa đơn khi check-in YÊMATA',
  },
  {
    name: 'East West Brewing Co.',
    address: '181 Lý Tự Trọng, Bến Thành, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'craft_beer',
    lat: 10.7727,
    lng: 106.6952,
    avgPriceVnd: 320000,
    rating: 4.6,
    openHour: 11,
    closeHour: 1,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'BiaCraft Artisan Ales — Lê Ngô Cát',
    address: '1 Lê Ngô Cát, Võ Thị Sáu, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'craft_beer',
    lat: 10.7791,
    lng: 106.6878,
    avgPriceVnd: 260000,
    rating: 4.5,
    openHour: 15,
    closeHour: 0,
    isPartner: true,
    partnerPerk: 'Miễn phí 1 phần khoai tây chiên cho bàn ghép ≥ 4 người',
  },
  {
    name: 'Steersman Brewery Taproom',
    address: '18 Phan Kế Bính, Đa Kao, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'craft_beer',
    lat: 10.7886,
    lng: 106.6989,
    avgPriceVnd: 240000,
    rating: 4.6,
    openHour: 16,
    closeHour: 0,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Rooster Beers Taproom Bình Thạnh',
    address: '40/24 Phạm Viết Chánh, Phường 19, Bình Thạnh, TP.HCM',
    district: 'Bình Thạnh',
    vibeCategory: 'craft_beer',
    lat: 10.7907,
    lng: 106.7124,
    avgPriceVnd: 210000,
    rating: 4.5,
    openHour: 16,
    closeHour: 1,
    isPartner: true,
    partnerPerk: 'Tặng 1 ly Pale Ale đầu tiên cho khách check-in',
  },

  // Ốc & Vỉa hè (Seafood Street)
  {
    name: 'Ốc Khánh — Nguyễn Bỉnh Khiêm',
    address: '25/5 Nguyễn Bỉnh Khiêm, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'seafood_street',
    lat: 10.7867,
    lng: 106.7042,
    avgPriceVnd: 180000,
    rating: 4.4,
    openHour: 11,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Ốc Đào — Nguyễn Trãi',
    address: '212B/D48 Nguyễn Trãi, Nguyễn Cư Trinh, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'seafood_street',
    lat: 10.7662,
    lng: 106.6873,
    avgPriceVnd: 200000,
    rating: 4.3,
    openHour: 10,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Ốc Nho Bờ Kè Trường Sa',
    address: '190 Trường Sa, Phường 1, Bình Thạnh, TP.HCM',
    district: 'Bình Thạnh',
    vibeCategory: 'seafood_street',
    lat: 10.7945,
    lng: 106.6975,
    avgPriceVnd: 160000,
    rating: 4.4,
    openHour: 16,
    closeHour: 1,
    isPartner: true,
    partnerPerk: 'Tặng 1 đĩa nghêu hấp sả cho bàn YÊMATA từ 3 người',
  },
  {
    name: 'Ốc Vũ — Phan Xích Long',
    address: '37 Hoa Sứ, Phường 7, Phú Nhuận, TP.HCM',
    district: 'Phú Nhuận',
    vibeCategory: 'seafood_street',
    lat: 10.7995,
    lng: 106.6881,
    avgPriceVnd: 170000,
    rating: 4.4,
    openHour: 15,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Bia Sệt 123 — Hoàng Sa',
    address: '456 Hoàng Sa, Tân Định, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'seafood_street',
    lat: 10.7921,
    lng: 106.6897,
    avgPriceVnd: 150000,
    rating: 4.3,
    openHour: 16,
    closeHour: 2,
    isPartner: true,
    partnerPerk: 'Giảm 10% bia sệt cho bàn ghép YÊMATA',
  },
  {
    name: 'Ốc Oanh Bờ Kè Quận 3',
    address: '712 Trường Sa, Phường 14, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'seafood_street',
    lat: 10.7859,
    lng: 106.6789,
    avgPriceVnd: 175000,
    rating: 4.5,
    openHour: 16,
    closeHour: 0,
    isPartner: false,
    partnerPerk: null,
  },

  // Cocktail Bar (Yên tĩnh, văn minh)
  {
    name: 'Stir — Modern Classic Cocktail',
    address: '136 Lê Thánh Tôn, Bến Thành, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7734,
    lng: 106.6979,
    avgPriceVnd: 350000,
    rating: 4.8,
    openHour: 17,
    closeHour: 1,
    isPartner: true,
    partnerPerk: 'Tặng 2 welcome mocktail/cocktail nhẹ cho cặp đôi YÊMATA',
  },
  {
    name: 'The Alley Cocktail Bar & Kitchen',
    address: '63/1 Pasteur, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7745,
    lng: 106.7003,
    avgPriceVnd: 320000,
    rating: 4.7,
    openHour: 18,
    closeHour: 2,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Summer Experiment',
    address: '77 Lý Tự Trọng, Bến Thành, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7742,
    lng: 106.6968,
    avgPriceVnd: 360000,
    rating: 4.7,
    openHour: 18,
    closeHour: 1,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Layla — Eatery & Bar',
    address: '63 Đông Du, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7764,
    lng: 106.7047,
    avgPriceVnd: 340000,
    rating: 4.6,
    openHour: 16,
    closeHour: 1,
    isPartner: true,
    partnerPerk: 'Happy Hour kéo dài tới 21h cho user YÊMATA',
  },
  {
    name: 'PK Maltroom',
    address: '8A Đặng Tất, Tân Định, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7918,
    lng: 106.6914,
    avgPriceVnd: 380000,
    rating: 4.8,
    openHour: 18,
    closeHour: 1,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Bar Sông — Phạm Viết Chánh',
    address: '86 Phạm Viết Chánh, Phường 19, Bình Thạnh, TP.HCM',
    district: 'Bình Thạnh',
    vibeCategory: 'cocktail_bar',
    lat: 10.7911,
    lng: 106.7136,
    avgPriceVnd: 290000,
    rating: 4.6,
    openHour: 18,
    closeHour: 2,
    isPartner: true,
    partnerPerk: 'Giảm 15% menu signature cocktail',
  },

  // Soju & Nướng BBQ
  {
    name: 'Quán Nướng Ngói Gia Bảo — Phan Xích Long',
    address: '120 Hoa Lan, Phường 2, Phú Nhuận, TP.HCM',
    district: 'Phú Nhuận',
    vibeCategory: 'soju_bbq',
    lat: 10.7978,
    lng: 106.6902,
    avgPriceVnd: 220000,
    rating: 4.4,
    openHour: 16,
    closeHour: 0,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Bros BBQ — Nguyễn Thị Minh Khai',
    address: '47 Nguyễn Thị Minh Khai, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'soju_bbq',
    lat: 10.7834,
    lng: 106.6991,
    avgPriceVnd: 300000,
    rating: 4.6,
    openHour: 11,
    closeHour: 23,
    isPartner: true,
    partnerPerk: 'Tặng 1 chai Soju khi đặt bàn nhóm YÊMATA ≥ 4 người',
  },
  {
    name: 'Matchandeul Korean BBQ',
    address: '49 Cao Thắng, Phường 3, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'soju_bbq',
    lat: 10.7705,
    lng: 106.6836,
    avgPriceVnd: 290000,
    rating: 4.5,
    openHour: 11,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Pocha Saigon — Soju & Street Food',
    address: '215 Điện Biên Phủ, Võ Thị Sáu, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'soju_bbq',
    lat: 10.7848,
    lng: 106.6915,
    avgPriceVnd: 230000,
    rating: 4.4,
    openHour: 17,
    closeHour: 2,
    isPartner: true,
    partnerPerk: 'Giảm 10% combo Tokbokki + Soju',
  },
  {
    name: 'Yakiniku Yazawa Izakaya Corner',
    address: '219 Điện Biên Phủ, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'soju_bbq',
    lat: 10.7852,
    lng: 106.6921,
    avgPriceVnd: 350000,
    rating: 4.7,
    openHour: 17,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },

  // Lẩu & Rượu (Hotpot & Spirits)
  {
    name: 'Lẩu Bò Tí Chuột — Cống Quỳnh',
    address: '21 Cống Quỳnh, Nguyễn Cư Trinh, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'hotpot_spirits',
    lat: 10.7669,
    lng: 106.6894,
    avgPriceVnd: 200000,
    rating: 4.4,
    openHour: 16,
    closeHour: 2,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Lẩu Cá Kèo Bà Huyện Thanh Quan',
    address: '87 Bà Huyện Thanh Quan, Võ Thị Sáu, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'hotpot_spirits',
    lat: 10.7796,
    lng: 106.6854,
    avgPriceVnd: 190000,
    rating: 4.5,
    openHour: 10,
    closeHour: 22,
    isPartner: true,
    partnerPerk: 'Tặng 1 bình rượu mơ mát lạnh cho bàn ghép YÊMATA',
  },
  {
    name: 'Lẩu Dê Trương Định',
    address: '105 Trương Định, Võ Thị Sáu, Quận 3, TP.HCM',
    district: 'Quận 3',
    vibeCategory: 'hotpot_spirits',
    lat: 10.7782,
    lng: 106.6889,
    avgPriceVnd: 210000,
    rating: 4.3,
    openHour: 15,
    closeHour: 23,
    isPartner: false,
    partnerPerk: null,
  },
  {
    name: 'Tiệm Rượu Mơ & Lẩu Bò Bình Thạnh',
    address: '112 Xô Viết Nghệ Tĩnh, Phường 21, Bình Thạnh, TP.HCM',
    district: 'Bình Thạnh',
    vibeCategory: 'hotpot_spirits',
    lat: 10.7988,
    lng: 106.7112,
    avgPriceVnd: 195000,
    rating: 4.5,
    openHour: 16,
    closeHour: 1,
    isPartner: true,
    partnerPerk: 'Giảm 10% tổng bill cho bàn ghép ≥ 3 người',
  },
  {
    name: 'Izakaya Ten — Rượu Sake & Lẩu Nabe',
    address: '8A/8D2 Thái Văn Lung, Bến Nghé, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'hotpot_spirits',
    lat: 10.7812,
    lng: 106.7051,
    avgPriceVnd: 320000,
    rating: 4.6,
    openHour: 17,
    closeHour: 1,
    isPartner: false,
    partnerPerk: null,
  },

  // Blacklisted Booking Bar (MUST NEVER be recommended — tests Anti-Scam filter!)
  {
    name: 'Shady Booking Lounge (BLACKLISTED)',
    address: '999 Bùi Viện, Quận 1, TP.HCM',
    district: 'Quận 1',
    vibeCategory: 'cocktail_bar',
    lat: 10.7674,
    lng: 106.6939,
    avgPriceVnd: 2500000,
    rating: 2.1,
    openHour: 19,
    closeHour: 4,
    isPartner: false,
    partnerPerk: null,
    isBlacklisted: true,
  },
];

async function seedVenues() {
  const databaseUrl =
    process.env.DIRECT_URL ||
    process.env.DATABASE_URL ||
    'postgresql://zomate:zomate_secret@localhost:5432/zomate';
  const useSsl =
    databaseUrl.includes('supabase.co') ||
    databaseUrl.includes('supabase.com') ||
    databaseUrl.includes('sslmode=require') ||
    process.env.DATABASE_SSL === 'true';

  const pool = new Pool({
    connectionString: databaseUrl,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  try {
    let inserted = 0;
    for (const v of HCMC_VENUES) {
      const existing = await pool.query('SELECT id FROM venues WHERE name = $1 LIMIT 1', [
        v.name,
      ]);
      if (existing.rows.length > 0) continue;

      await pool.query(
        `INSERT INTO venues (
          name, address, district, vibe_category, location,
          avg_price_vnd, rating, open_hour, close_hour,
          is_partner, partner_perk, is_blacklisted
        ) VALUES (
          $1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography,
          $7, $8, $9, $10, $11, $12, $13
        )`,
        [
          v.name,
          v.address,
          v.district,
          v.vibeCategory,
          v.lng,
          v.lat,
          v.avgPriceVnd,
          v.rating,
          v.openHour,
          v.closeHour,
          v.isPartner,
          v.partnerPerk,
          v.isBlacklisted ?? false,
        ],
      );
      inserted += 1;
    }
    console.log(
      `[YÊMATA Seed] Done! Inserted ${inserted} new HCMC venues (total catalog: ${HCMC_VENUES.length}).`,
    );
  } finally {
    await pool.end();
  }
}

seedVenues().catch((err) => {
  console.error('[YÊMATA Seed] Failed:', err);
  process.exit(1);
});

