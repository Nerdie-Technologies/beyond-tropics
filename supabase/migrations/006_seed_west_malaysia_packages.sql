-- Seed 36 active demo packages across 12 West Malaysian regions.
-- Run this migration through Supabase migrations/CLI, not a restricted SQL Editor role.

DO $$
declare
  guide_ids uuid[];
begin
  select array_agg(id order by created_at, id)
  into guide_ids
  from public.tour_guides;

  if guide_ids is null or cardinality(guide_ids) = 0 then
    raise exception 'Create a real tour guide account through onboarding before running this seed.';
  end if;

  insert into public.tour_packages (tg_id, title, description, location, base_price_rmy, duration_hours, max_group_size, itinerary_summary, is_active)
  values
  (guide_ids[((((1-1) % cardinality(guide_ids)) + 1))], 'Johor Heritage & Street Eats', 'Walk historic streets, try local favourites, and meet makers in Johor Bahru.', 'Johor', 145, 4, 8, '[{"name":"Johor Bahru Old Town"},{"name":"Local market tasting"},{"name":"Waterfront promenade"}]', true),
  (guide_ids[((((1-1) % cardinality(guide_ids)) + 1))], 'Desaru Coast Adventure', 'A relaxed day of coastal scenery, mangrove views, and seaside stops.', 'Johor', 320, 7, 10, '[{"name":"Coastal cycling"},{"name":"Mangrove lookout"},{"name":"Desaru beach"}]', true),
  (guide_ids[((((1-1) % cardinality(guide_ids)) + 1))], 'Endau-Rompin Nature Trail', 'A guided forest walk focused on waterfalls, wildlife, and rainforest ecology.', 'Johor', 260, 8, 8, '[{"name":"Forest trail"},{"name":"Waterfall stop"},{"name":"Nature briefing"}]', true),

  (guide_ids[((((2-1) % cardinality(guide_ids)) + 1))], 'Langkawi Island Highlights', 'Island-hopping stops, scenic viewpoints, and a sunset-ready itinerary.', 'Kedah', 280, 8, 12, '[{"name":"Island hopping"},{"name":"Langkawi viewpoints"},{"name":"Beach stop"}]', true),
  (guide_ids[((((2-1) % cardinality(guide_ids)) + 1))], 'Alor Setar Food Walk', 'Explore Kedah cuisine through markets, kopitiams, and family-run stalls.', 'Kedah', 115, 4, 8, '[{"name":"Central market"},{"name":"Traditional lunch"},{"name":"Local dessert stop"}]', true),
  (guide_ids[((((2-1) % cardinality(guide_ids)) + 1))], 'Paddy Fields & Village Life', 'Cycle past rice fields and discover traditional crafts in a village community.', 'Kedah', 175, 5, 10, '[{"name":"Village welcome"},{"name":"Paddy field cycle"},{"name":"Craft workshop"}]', true),

  (guide_ids[((((3-1) % cardinality(guide_ids)) + 1))], 'Kota Bharu Culture Trail', 'Discover kelantanese crafts, markets, and the stories behind local traditions.', 'Kelantan', 130, 5, 8, '[{"name":"Central market"},{"name":"Craft village"},{"name":"Heritage museum"}]', true),
  (guide_ids[((((3-1) % cardinality(guide_ids)) + 1))], 'Kelantan River & Kampung Day', 'A gentle village day with river scenery, cooking, and community life.', 'Kelantan', 210, 7, 10, '[{"name":"River transfer"},{"name":"Village cooking"},{"name":"Batik workshop"}]', true),
  (guide_ids[((((3-1) % cardinality(guide_ids)) + 1))], 'Pantai Cahaya Bulan Sunset', 'Enjoy beach time, local snacks, and a relaxed sunset session.', 'Kelantan', 155, 4, 12, '[{"name":"Beach walk"},{"name":"Local snack stop"},{"name":"Sunset viewpoint"}]', true),

  (guide_ids[((((4-1) % cardinality(guide_ids)) + 1))], 'KL Architecture & Food Crawl', 'A compact route through landmark architecture, heritage lanes, and hawker favourites.', 'Kuala Lumpur', 180, 5, 10, '[{"name":"Merdeka Square"},{"name":"Chinatown"},{"name":"Hawker tasting"}]', true),
  (guide_ids[((((4-1) % cardinality(guide_ids)) + 1))], 'KL Night Lights & Rooftops', 'See the city after dark through viewpoints, night markets, and skyline stops.', 'Kuala Lumpur', 220, 4, 10, '[{"name":"Petaling Street"},{"name":"Skyline viewpoint"},{"name":"Night market"}]', true),
  (guide_ids[((((4-1) % cardinality(guide_ids)) + 1))], 'Batu Caves & Forest Reserve', 'Combine a sacred landmark, nature, and a guided local lunch.', 'Kuala Lumpur', 195, 6, 12, '[{"name":"Batu Caves"},{"name":"Forest reserve"},{"name":"Local lunch"}]', true),

  (guide_ids[((((5-1) % cardinality(guide_ids)) + 1))], 'Malacca Heritage Walk', 'Explore the Straits heritage district through landmarks, stories, and food.', 'Malacca', 125, 4, 10, '[{"name":"Jonker Street"},{"name":"Heritage museum"},{"name":"River walk"}]', true),
  (guide_ids[((((5-1) % cardinality(guide_ids)) + 1))], 'Melaka River Evening Cruise', 'A scenic river route paired with street food and riverside art.', 'Malacca', 160, 4, 12, '[{"name":"River cruise"},{"name":"Street art walk"},{"name":"Local supper"}]', true),
  (guide_ids[((((5-1) % cardinality(guide_ids)) + 1))], 'Baba-Nyonya Culture Experience', 'Learn about Peranakan homes, textiles, cooking, and family traditions.', 'Malacca', 210, 5, 8, '[{"name":"Peranakan house"},{"name":"Textile gallery"},{"name":"Cooking session"}]', true),

  (guide_ids[((((6-1) % cardinality(guide_ids)) + 1))], 'Port Dickson Coastal Escape', 'A low-key beach day with viewpoints, seafood, and coastal walks.', 'Negeri Sembilan', 185, 6, 10, '[{"name":"Cape viewpoint"},{"name":"Beach walk"},{"name":"Seafood lunch"}]', true),
  (guide_ids[((((6-1) % cardinality(guide_ids)) + 1))], 'Negeri Sembilan Minangkabau Trail', 'Discover distinctive architecture, adat heritage, and village hospitality.', 'Negeri Sembilan', 150, 5, 8, '[{"name":"Minangkabau house"},{"name":"Heritage village"},{"name":"Traditional lunch"}]', true),
  (guide_ids[((((6-1) % cardinality(guide_ids)) + 1))], 'Seremban Foodie Round-Up', 'Taste regional classics across markets and family-run eateries.', 'Negeri Sembilan', 110, 4, 8, '[{"name":"Market breakfast"},{"name":"Seremban favourites"},{"name":"Dessert tasting"}]', true),

  (guide_ids[((((7-1) % cardinality(guide_ids)) + 1))], 'Taman Negara Explorer', 'Journey into rainforest country for canopy walks, river views, and wildlife spotting.', 'Pahang', 360, 9, 10, '[{"name":"Park briefing"},{"name":"Canopy walkway"},{"name":"River safari"}]', true),
  (guide_ids[((((7-1) % cardinality(guide_ids)) + 1))], 'Cameron Highlands Day Trip', 'Visit tea terraces, farms, and cool-climate highland villages.', 'Pahang', 240, 7, 10, '[{"name":"Tea estate"},{"name":"Market and farms"},{"name":"Highland viewpoint"}]', true),
  (guide_ids[((((7-1) % cardinality(guide_ids)) + 1))], 'Cherating Beach & River Safari', 'A relaxed coastal and river itinerary with mangrove wildlife and beach time.', 'Pahang', 230, 6, 10, '[{"name":"River safari"},{"name":"Mangrove stop"},{"name":"Cherating beach"}]', true),

  (guide_ids[((((8-1) % cardinality(guide_ids)) + 1))], 'George Town Street Art Walk', 'Explore Penang heritage lanes, murals, clan houses, and local stories.', 'Penang', 135, 4, 10, '[{"name":"Clan jetties"},{"name":"Street art"},{"name":"Heritage lane tasting"}]', true),
  (guide_ids[((((8-1) % cardinality(guide_ids)) + 1))], 'Penang Hill & Botanic Escape', 'A green getaway with hillside views, gardens, and cooling trails.', 'Penang', 195, 6, 10, '[{"name":"Botanic gardens"},{"name":"Penang Hill"},{"name":"Hawker lunch"}]', true),
  (guide_ids[((((8-1) % cardinality(guide_ids)) + 1))], 'Penang Hawker Feast', 'Taste iconic island dishes through a guided crawl of beloved stalls.', 'Penang', 120, 4, 8, '[{"name":"Breakfast classics"},{"name":"Market lunch"},{"name":"Dessert stop"}]', true),

  (guide_ids[((((9-1) % cardinality(guide_ids)) + 1))], 'Ipoh Cave Temples & Coffee', 'A day of limestone caves, old-town coffee, and local heritage.', 'Perak', 170, 6, 10, '[{"name":"Cave temple"},{"name":"Old town coffee"},{"name":"Kek Lok Tong"}]', true),
  (guide_ids[((((9-1) % cardinality(guide_ids)) + 1))], 'Royal Belum Rainforest', 'Explore ancient forest landscapes and Orang Asli communities by boat.', 'Perak', 390, 9, 8, '[{"name":"Lake transfer"},{"name":"Rainforest trail"},{"name":"Community visit"}]', true),
  (guide_ids[((((9-1) % cardinality(guide_ids)) + 1))], 'Taiping Heritage & Lake Gardens', 'Cycle through history and unwind among tranquil gardens and hills.', 'Perak', 145, 5, 10, '[{"name":"Lake gardens"},{"name":"Heritage museum"},{"name":"Local market"}]', true),

  (guide_ids[((((10-1) % cardinality(guide_ids)) + 1))], 'Perlis Paddy Field Cycle', 'Ride scenic flat roads between fields, villages, and small-town cafes.', 'Perlis', 165, 5, 8, '[{"name":"Paddy field ride"},{"name":"Village cafe"},{"name":"Kangar market"}]', true),
  (guide_ids[((((10-1) % cardinality(guide_ids)) + 1))], 'Gua Kelam & Borderland Day', 'Visit limestone caves, village communities, and the northern borderland.', 'Perlis', 200, 6, 10, '[{"name":"Gua Kelam"},{"name":"Community lunch"},{"name":"Border viewpoint"}]', true),
  (guide_ids[((((10-1) % cardinality(guide_ids)) + 1))], 'Perlis Nature & Wildlife', 'A wildlife-focused half-day across wetlands and forest-fringe habitats.', 'Perlis', 180, 5, 8, '[{"name":"Wetland watch"},{"name":"Forest walk"},{"name":"Nature centre"}]', true),

  (guide_ids[((((11-1) % cardinality(guide_ids)) + 1))], 'Kuala Lumpur Gateway & Batu Caves', 'Combine a city gateway, culture stop, and modern Selangor sights.', 'Selangor', 175, 5, 10, '[{"name":"Gateway stop"},{"name":"Cultural landmark"},{"name":"City viewpoint"}]', true),
  (guide_ids[((((11-1) % cardinality(guide_ids)) + 1))], 'Selangor Fireflies Night', 'A quiet evening river cruise to see fireflies and nocturnal wildlife.', 'Selangor', 220, 4, 10, '[{"name":"River briefing"},{"name":"Firefly cruise"},{"name":"Village supper"}]', true),
  (guide_ids[((((11-1) % cardinality(guide_ids)) + 1))], 'Sekinchan Rice & Fishing Village', 'See rice harvest scenery, stilt houses, and a working fishing community.', 'Selangor', 190, 6, 10, '[{"name":"Rice fields"},{"name":"Fishing village"},{"name":"Local seafood lunch"}]', true),

  (guide_ids[((((12-1) % cardinality(guide_ids)) + 1))], 'Kuala Terengganu Heritage', 'Explore a riverfront city through markets, mosques, and craft traditions.', 'Terengganu', 140, 5, 10, '[{"name":"Central market"},{"name":"Riverfront heritage"},{"name":"Craft centre"}]', true),
  (guide_ids[((((12-1) % cardinality(guide_ids)) + 1))], 'Redang Island Escape', 'Snorkel clear shallows, relax on sand, and explore an island reef.', 'Terengganu', 420, 8, 12, '[{"name":"Island transfer"},{"name":"Snorkeling stop"},{"name":"Beach picnic"}]', true),
  (guide_ids[((((12-1) % cardinality(guide_ids)) + 1))], 'Terengganu Craft & Coastal Trail', 'Pair artisan workshops with coastal scenery and traditional cuisine.', 'Terengganu', 230, 6, 8, '[{"name":"Batik workshop"},{"name":"Coastal drive"},{"name":"Traditional lunch"}]', true);
end;
$$;
