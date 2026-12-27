-- Demo data: 3 farmers, 4 plots, a handful of tickets across two days and two buyers.
-- IDs are fixed literals so screens/tests can link to them deterministically.

INSERT INTO farmers (id, farmer_code, name, phone, village) VALUES
  ('f1111111-1111-1111-1111-111111111111', 'FARM-001', 'Siti Aminah', '+60123456781', 'Kampung Jaya'),
  ('f2222222-2222-2222-2222-222222222222', 'FARM-002', 'Rahman bin Yusof', '+60123456782', 'Kampung Baru'),
  ('f3333333-3333-3333-3333-333333333333', 'FARM-003', 'Linda Wati', '+60123456783', 'Desa Makmur');

INSERT INTO plots (id, farmer_id, plot_code, geom) VALUES
  (
    'a1111111-1111-1111-1111-111111111111',
    'f1111111-1111-1111-1111-111111111111',
    'PLOT-001',
    ST_GeomFromText('POLYGON((101.5000 2.9000, 101.5005 2.9000, 101.5005 2.9005, 101.5000 2.9005, 101.5000 2.9000))', 4326)
  ),
  (
    'a2222222-2222-2222-2222-222222222222',
    'f2222222-2222-2222-2222-222222222222',
    'PLOT-002',
    ST_GeomFromText('POLYGON((101.5100 2.9100, 101.5106 2.9100, 101.5106 2.9106, 101.5100 2.9106, 101.5100 2.9100))', 4326)
  ),
  (
    'a3333333-3333-3333-3333-333333333333',
    'f3333333-3333-3333-3333-333333333333',
    'PLOT-003',
    ST_GeomFromText('POLYGON((101.5200 2.9200, 101.5204 2.9200, 101.5204 2.9204, 101.5200 2.9204, 101.5200 2.9200))', 4326)
  ),
  (
    'a4444444-4444-4444-4444-444444444444',
    'f3333333-3333-3333-3333-333333333333',
    'PLOT-004',
    ST_GeomFromText('POLYGON((101.5300 2.9300, 101.5306 2.9300, 101.5306 2.9306, 101.5300 2.9306, 101.5300 2.9300))', 4326)
  );

INSERT INTO tickets (ticket_code, farmer_id, plot_id, weight_kg, buyer_name, moisture_pct, weighed_at) VALUES
  ('TCK-000001', 'f1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 182.50, 'EuroLatex Sdn Bhd', 38.2, now() - interval '1 day' + interval '8 hours'),
  ('TCK-000002', 'f2222222-2222-2222-2222-222222222222', 'a2222222-2222-2222-2222-222222222222', 210.00, 'EuroLatex Sdn Bhd', 36.5, now() - interval '1 day' + interval '9 hours'),
  ('TCK-000003', 'f3333333-3333-3333-3333-333333333333', 'a3333333-3333-3333-3333-333333333333', 95.75, 'Tropic Rubber Co', 41.0, now() - interval '1 day' + interval '10 hours'),
  ('TCK-000004', 'f3333333-3333-3333-3333-333333333333', 'a4444444-4444-4444-4444-444444444444', 130.00, 'Tropic Rubber Co', 39.8, now() + interval '7 hours'),
  ('TCK-000005', 'f1111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', 176.25, 'EuroLatex Sdn Bhd', 37.1, now() + interval '8 hours');

SELECT setval('ticket_code_seq', 5, true);
